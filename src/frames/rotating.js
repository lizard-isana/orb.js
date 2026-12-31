import { makeState, transform } from './state.js';
import {
  add, cross, matrixVector, norm, normalize, scale, subtract, transposeMatrixVector
} from './vector.js';

const BASE = 'equatorial-j2000';

function checkTime(t, expected = t) {
  if (!t || typeof t.jd2parts !== 'function' || typeof t.addSeconds !== 'function') {
    throw new TypeError('rotating frame: expected an AstroInstant');
  }
  if (t !== expected && t.differenceTtSeconds(expected) !== 0) {
    throw new RangeError('rotating frame: state and frame times differ');
  }
}

function inBase(state, t) {
  checkTime(state?.t, t);
  return state.frame === BASE ? makeState(state) : transform(state, { frame: BASE });
}

// The orientation is evaluated at one epoch. The X axis follows the
// reference, Z follows relative angular momentum, and Y completes the triad.
function basis(r, v) {
  const x = normalize(r);
  if (!(norm(v) > 0)) throw new RangeError('rotating frame: zero relative velocity');
  const normal = cross(x, normalize(v));
  if (norm(normal) <= 32 * Number.EPSILON) {
    throw new RangeError('rotating frame: radial motion does not define an orbital plane');
  }
  const z = normalize(normal);
  return Float64Array.of(...x, ...cross(z, x), ...z);
}

/**
 * A time-dependent, origin-centered frame for positions. The reference
 * defines +X and the relative orbital plane. Reuse at(t) for a batch.
 */
export function createRotatingFrame({
  origin, reference, normalizeDistance = false, differenceSeconds = 30
} = {}) {
  const center = typeof origin === 'string' ? origin : origin?.name;
  if (typeof center !== 'string' || !center.trim() ||
      (typeof origin !== 'string' && typeof origin.state !== 'function')) {
    throw new TypeError('createRotatingFrame: origin must be a center name or a named body with state(instant)');
  }
  if (typeof reference?.state !== 'function') {
    throw new TypeError('createRotatingFrame: reference must provide state(instant)');
  }
  if (origin === reference) throw new RangeError('createRotatingFrame: identical bodies');
  if (typeof normalizeDistance !== 'boolean') throw new TypeError('normalizeDistance must be boolean');
  if (!Number.isFinite(differenceSeconds) || differenceSeconds <= 0) {
    throw new RangeError('differenceSeconds must be positive and finite');
  }
  const referenceName = reference.name;
  const unit = normalizeDistance ? 'dimensionless' : 'kilometer';

  function geometry(t, baselineOnly = false) {
    const ref = inBase(reference.state(t), t);
    if (baselineOnly && ref.center === center) return ref;
    const primary = typeof origin === 'string' ? null : inBase(origin.state(t), t);
    if (ref.center === center) return { primary, r: ref.r, v: ref.v };
    if (ref.center !== primary?.center) {
      throw new RangeError('rotating frame: incompatible origin and reference centers');
    }
    return {
      primary,
      r: subtract(ref.r, primary.r),
      v: ref.v && primary.v ? subtract(ref.v, primary.v) : null
    };
  }

  function at(t) {
    checkTime(t);
    const { primary, r, v } = geometry(t);
    const distanceKm = norm(r);
    if (!(distanceKm > 0 && Number.isFinite(distanceKm))) {
      throw new RangeError('rotating frame: invalid or zero separation');
    }
    // Only the direction of the derivative is needed. Take differences
    // after converting each sample into the same inertial axes.
    const matrix = basis(r, v ?? subtract(
      geometry(t.addSeconds(differenceSeconds), true).r,
      geometry(t.addSeconds(-differenceSeconds), true).r
    ));

    // Subtract the origin's position in the input center. For a child
    // of the reference this is simply the negative baseline.
    function offset(from) {
      if (from === center) return null;
      if (primary && from === primary.center) return primary.r;
      if (from === referenceName) return scale(r, -1);
      throw new RangeError('rotating frame: incompatible target center');
    }

    function project(state) {
      const input = inBase(state, t);
      const translation = offset(input.center);
      const p = matrixVector(matrix, translation ? subtract(input.r, translation) : input.r);
      // A position in this frame is distinct from an inertial state. A
      // rotated velocity alone would omit motion of the basis and scale.
      return {
        t, frame: 'rotating', rotatingFrame: frame, center, unit, v: null,
        r: normalizeDistance ? scale(p, 1 / distanceKm) : p,
        sourceCenter: input.center, sourceFrame: state.frame
      };
    }

    function restore(position) {
      if (position?.t !== undefined) checkTime(position.t, t);
      if ((position?.frame !== undefined && position.frame !== 'rotating') ||
          (position?.rotatingFrame !== undefined && position.rotatingFrame !== frame) ||
          (position?.center !== undefined && position.center !== center) ||
          (position?.unit !== undefined && position.unit !== unit)) {
        throw new RangeError('rotating frame: incompatible position or unit');
      }
      const sourceCenter = position?.sourceCenter ?? center;
      const translation = offset(sourceCenter);
      const p = transposeMatrixVector(matrix, position?.r);
      const local = normalizeDistance ? scale(p, distanceKm) : p;
      const state = { t, center: sourceCenter, frame: BASE, r: translation ? add(local, translation) : local };
      return transform(state, { frame: position.sourceFrame ?? BASE });
    }

    return Object.freeze({
      t, center, unit, distanceKm,
      get matrix() { return matrix.slice(); },
      transform: project, inverseTransform: restore
    });
  }

  const frame = Object.freeze({
    origin, reference, normalizeDistance, at,
    transform(state, instant = state?.t) {
      return at(instant).transform(state);
    },
    inverseTransform(position, instant = position?.t) {
      return at(instant).inverseTransform(position);
    }
  });
  return frame;
}
