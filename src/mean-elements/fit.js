import { DAY, metadata, positive } from '../interpolation/metadata.js';
import { elementRows } from '../interpolation/series.js';
import { cross, dot, normalize, scale } from '../frames/vector.js';
import { TWO_PI, normalizeAngle, normalizeSignedAngle } from '../frames/angles.js';
import { axes, basis, eccentricAnomaly, point } from './geometry.js';
import { leastSquares, smallestDirection } from './solver.js';

const average = (values) => values.reduce((sum, x) => sum + x, 0) / values.length;

function estimatePole(normals, warnings) {
  const center = [0, 1, 2].map((i) => average(normals.map((n) => n[i])));
  const deviations = normals.map((n) => n.map((v, i) => v - center[i]));
  const covariance = center.map((_, i) =>
    center.map((_, j) => average(deviations.map((v) => v[i] * v[j])))
  );
  const { direction, spread, curvature, noise } = smallestDirection(covariance);
  if (spread < 1e-14 || curvature < 1e-16 || curvature <= 2 * noise) {
    throw new RangeError('Undetermined pole: supply a reference pole');
  }
  if (curvature < 0.02 * spread || curvature < 20 * noise) warnings.push('weak-pole');
  return dot(direction, center) < 0 ? scale(direction, -1) : direction;
}

function unwrap(values, t, prior = 0) {
  const out = [values[0]];
  for (let i = 1; i < values.length; i++) {
    const advance = (t[i] - t[i - 1]) * prior;
    const delta = normalizeSignedAngle(values[i] - values[i - 1] - advance);
    if (prior && Math.abs(delta) > Math.PI * 0.9) throw new RangeError('ambiguous revolution count');
    out.push(out[i - 1] + advance + delta);
  }
  return out;
}

function line(t, y) {
  const mid = average(t),
    mean = average(y);
  let num = 0,
    den = 0;
  for (let k = 0; k < t.length; k++) {
    num += (t[k] - mid) * (y[k] - mean);
    den += (t[k] - mid) ** 2;
  }
  const slope = num / den;
  return [mean - mid * slope, slope];
}

function polar(t, angles, magnitudes, fixed) {
  const rate = fixed ? 0 : line(t, unwrap(angles, t))[1];
  const x = average(angles.map((a, k) => magnitudes[k] * Math.cos(a - rate * t[k])));
  const y = average(angles.map((a, k) => magnitudes[k] * Math.sin(a - rate * t[k])));
  return [Math.hypot(x, y), Math.atan2(y, x), rate];
}

function orientation(row, normal, frame, sense) {
  const h = frame.map((axis) => dot(normal, axis));
  const node = Math.atan2(h[0], -h[1]);
  const inclination = Math.atan2(Math.hypot(h[0], h[1]), h[2]);
  const { p, q } = axes(frame, inclination, node, 0);
  const f = row.trueAnomaly,
    e = row.eccentricity;
  const peri = Math.atan2(dot(row.r, q), dot(row.r, p)) - f + sense * node;
  const E = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(f), e + Math.cos(f));
  return { node, inclination, peri, longitude: peri + E - e * Math.sin(E) };
}

export function fitMeanElements(samples, options) {
  const rows = elementRows(samples, options);
  const count = rows.length,
    warnings = [];
  if (count < 8) throw new RangeError('Expected at least eight samples');
  if (rows.some((r) => r.blocked)) throw new RangeError('Cannot fit across a gap');
  if (rows.some((r) => r.eccentricity >= 1 || !(r.semiMajorAxis > 0)))
    throw new RangeError('Expected bound elements with semiMajorAxis');
  const limit = options.maxIterations ?? 120;
  if (!Number.isInteger(limit) || limit < 1 || limit > 400)
    throw new RangeError('maxIterations must be 1..400');
  const fixed = options.fixed === true;
  const estimate = options.pole === undefined;
  if (fixed && estimate) throw new RangeError('Supply a pole for a fixed ellipse');
  const startJD = rows[0].jd,
    endJD = rows[count - 1].jd;
  const span = (endJD - startJD) * DAY;
  const t = rows.map((row) => (row.jd - startJD) / (endJD - startJD));
  const prior =
    options.meanMotionPrior !== undefined
      ? positive(options.meanMotionPrior, 'meanMotionPrior') / (options.units === 'AU-D' ? DAY : 1)
      : rows.map((row) => positive(row.meanMotion, 'meanMotion')).sort((a, b) => a - b)[
          Math.floor(count / 2)
        ];
  if (span * prior < TWO_PI) throw new RangeError('Fit requires at least one revolution');
  // A wrong turn count can fit the original dates while missing every
  // intermediate revolution. Cross-check the phase prior against the conics.
  for (let k = 1; k < count; k++) {
    const row = rows[k];
    const nominal = Math.sqrt(row.mu / row.semiMajorAxis ** 3);
    const seconds = (row.jd - rows[k - 1].jd) * DAY;
    if (Math.abs(nominal - prior) * seconds >= Math.PI) {
      throw new RangeError('ambiguous revolution count: check mean motion and spacing');
    }
  }
  const normals = rows.map((row) => normalize(cross(row.r, row.v)));
  const pole = estimate ? estimatePole(normals, warnings) : normalize(options.pole);
  const referenceAxis = Math.abs(pole[2]) < 0.9 ? 2 : 1;
  const initialFrame = basis(pole, referenceAxis);
  const sense = dot(normals[0], pole) < 0 ? -1 : 1;
  const angles = rows.map((r, k) => orientation(r, normals[k], initialFrame, sense));
  const [e, peri, dPeri] = polar(
    t,
    angles.map((r) => r.peri),
    rows.map((r) => r.eccentricity),
    fixed
  );
  const [inc, node, dNode] = polar(
    t,
    angles.map((r) => r.node),
    angles.map((r) => (sense > 0 ? r.inclination : Math.PI - r.inclination)),
    fixed
  );
  const [longitude, dLongitude] = line(
    t,
    unwrap(
      angles.map((r) => r.longitude),
      t,
      prior * span
    )
  );
  const a = average(rows.map((r) => r.semiMajorAxis));
  // Fit mean longitude, periapsis longitude and node separately to reduce
  // correlation at low eccentricity or inclination. Rates span the full arc.
  const initial = [a, e, inc, node, peri, longitude, dLongitude, dNode, dPeri, 0, 0];
  const active = [0, 5, 6];
  if (e > 1e-9) active.push(1, 4, ...(fixed ? [] : [8]));
  else warnings.push('circular');
  if (inc > 1e-9) active.push(2, 3, ...(fixed ? [] : [7]));
  else warnings.push('equatorial');
  if (estimate) active.push(9, 10);

  function localFrame(x) {
    if (!estimate) return initialFrame;
    const z = pole.map((v, i) => v + x[9] * initialFrame[0][i] + x[10] * initialFrame[1][i]);
    return basis(z, referenceAxis);
  }

  function residual(x) {
    const frame = localFrame(x);
    const errors = new Float64Array(3 * count);
    for (let k = 0; k < count; k++) {
      const o = x[3] + t[k] * x[7],
        p = x[4] + t[k] * x[8];
      // Reduce the many-turn contribution before applying small phase changes.
      const phase = (t[k] * x[6]) % TWO_PI;
      const E = eccentricAnomaly(x[5] + phase - p, x[1]);
      const plane = axes(frame, sense > 0 ? x[2] : Math.PI - x[2], o, p - sense * o);
      const predicted = point(x[0], x[1], plane, E);
      for (let j = 0; j < 3; j++) errors[3 * k + j] = predicted[j] - rows[k].r[j];
    }
    return errors;
  }

  const { x, r, iterations } = leastSquares(initial, residual, active, limit);
  if (estimate && Math.abs(x[7]) < 0.4) warnings.push('short-node-arc');
  if (Math.abs(x[1]) < 1e-3 && !warnings.includes('circular')) warnings.push('weak-periapsis');
  const meanMotion = positive((x[6] - x[8]) / span, 'meanMotion');
  // Negative amplitudes represent an equivalent orientation shifted by pi.
  const raan = x[3] + (x[2] < 0 ? Math.PI : 0);
  const pi = x[4] + (x[1] < 0 ? Math.PI : 0);
  const inclination = sense > 0 ? Math.abs(x[2]) : Math.PI - Math.abs(x[2]);
  if (inclination < 0 || inclination > Math.PI) throw new RangeError('Unphysical inclination');
  let sum = 0,
    maxKm = 0;
  for (let k = 0; k < r.length; k += 3) {
    const distance = Math.hypot(r[k], r[k + 1], r[k + 2]);
    sum += distance * distance;
    maxKm = Math.max(maxKm, distance);
  }
  return {
    version: 1,
    ...metadata(options),
    rateUnits: 'rad/s',
    epochJD: startJD,
    pole: Array.from(localFrame(x)[2]),
    referenceAxis,
    semiMajorAxis: x[0],
    eccentricity: Math.abs(x[1]),
    inclination,
    raan: normalizeAngle(raan),
    argumentOfPeriapsis: normalizeAngle(pi - sense * raan),
    meanAnomaly: normalizeAngle(x[5] - pi),
    meanMotion,
    raanRate: x[7] / span,
    periapsisRate: (x[8] - sense * x[7]) / span,
    fit: {
      startJD,
      endJD,
      count,
      estimatedPole: estimate,
      converged: true,
      iterations,
      rmsKm: Math.sqrt(sum / count),
      maxKm,
      warnings
    }
  };
}
