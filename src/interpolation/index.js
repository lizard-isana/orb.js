import { DAY, finite, metadata } from './metadata.js';
import { elementRows, stateRows } from './series.js';
import { propagateTwoBody } from '../kepler/index.js';

function hermite(a, b, u, dt) {
  const r = new Float64Array(3),
    v = new Float64Array(3);
  for (let i = 0; i < 3; i++) {
    const delta = b.r[i] - a.r[i];
    const left = dt * a.v[i],
      right = dt * b.v[i];
    const c = 3 * delta - 2 * left - right,
      d = left + right - 2 * delta;
    r[i] = a.r[i] + u * (left + u * (c + u * d));
    v[i] = (left + u * (2 * c + 3 * u * d)) / dt;
  }
  return { r, v };
}

function blend(a, b, u, dt, jd) {
  const left = propagateTwoBody(a.r, a.v, (jd - a.jd) * DAY, a.mu);
  const right = propagateTwoBody(b.r, b.v, (jd - b.jd) * DAY, b.mu);
  const w = (1 - Math.cos(Math.PI * u)) / 2;
  const dw = (Math.PI * Math.sin(Math.PI * u)) / (2 * dt);
  const r = left.r.map((x, i) => x + w * (right.r[i] - x));
  // The blend itself moves. Differentiating only the two conics loses this term.
  const v = left.v.map((x, i) => x + w * (right.v[i] - x) + dw * (right.r[i] - left.r[i]));
  return { r, v };
}

function interpolator(rows, options, evaluate) {
  const meta = metadata(options);
  return (jd) => {
    finite(jd, 'jd');
    let lo = 0,
      hi = rows.length - 1;
    if (jd < rows[lo].jd || jd > rows[hi].jd) throw new RangeError('jd outside sample interval');
    while (hi - lo > 1) {
      const mid = Math.floor((hi + lo) / 2);
      if (rows[mid].jd <= jd) lo = mid;
      else hi = mid;
    }
    const a = rows[lo],
      b = rows[hi];
    const exact = jd === a.jd ? a : jd === b.jd ? b : null;
    if (exact) return { ...meta, jd, r: exact.r.slice(), v: exact.v.slice() };
    if (b.blocked) throw new RangeError('jd inside declared gap');
    const days = b.jd - a.jd;
    return { ...meta, jd, ...evaluate(a, b, (jd - a.jd) / days, days * DAY, jd) };
  };
}

export function createStateInterpolator(samples, options) {
  return interpolator(stateRows(samples, options), options, hermite);
}

export function createElementInterpolator(samples, options) {
  return interpolator(elementRows(samples, options), options, blend);
}
