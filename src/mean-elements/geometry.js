import { cross, normalize } from '../frames/vector.js';
import { normalizeSignedAngle } from '../frames/angles.js';

// The reference axis is stored, so refinement never switches meridians.
export function basis(pole, axis) {
  const z = normalize(pole);
  const reference = [0, 0, 0];
  reference[axis] = 1;
  const x = normalize(cross(reference, z));
  return [x, cross(z, x), z];
}

export function axes(frame, inclination, node, periapsis) {
  const c = Math.cos(node),
    s = Math.sin(node);
  const ci = Math.cos(inclination),
    si = Math.sin(inclination);
  const cw = Math.cos(periapsis),
    sw = Math.sin(periapsis);
  const p = [],
    q = [];
  for (let k = 0; k < 3; k++) {
    const u = c * frame[0][k] + s * frame[1][k];
    const v = ci * (-s * frame[0][k] + c * frame[1][k]) + si * frame[2][k];
    p.push(u * cw + v * sw);
    q.push(-u * sw + v * cw);
  }
  return { p, q };
}

export function eccentricAnomaly(mean, e) {
  const m = normalizeSignedAngle(mean);
  let lo = -Math.PI,
    hi = Math.PI,
    E = m;
  for (let k = 0; k < 64; k++) {
    const residual = E - e * Math.sin(E) - m;
    if (residual === 0 || hi - lo < 1e-14) return E;
    if (residual > 0) hi = E;
    else lo = E;
    const next = E - residual / (1 - e * Math.cos(E));
    if (Math.abs(next - E) < 1e-14) return next;
    E = next > lo && next < hi ? next : (lo + hi) / 2;
  }
  throw new RangeError('eccentric anomaly did not converge');
}

export function point(a, e, { p, q }, E) {
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  return [p[0] * x + q[0] * y, p[1] * x + q[1] * y, p[2] * x + q[2] * y];
}
