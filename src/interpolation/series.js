import { elementsToState } from '../kepler/index.js';
import { DAY, finite, positive, metadata } from './metadata.js';

const AU = 149597870.7;

function vector(v, factor, key) {
  if (v?.length !== 3) throw new TypeError(`${key} must be a 3-vector`);
  return Float64Array.from(v, (x) => finite(finite(x, key) * factor, key));
}

function rows(samples, options, elements) {
  metadata(options);
  if (!Array.isArray(samples) || samples.length < 2) throw new RangeError('Expected at least two samples');
  const length = options.units === 'AU-D' ? AU : 1;
  const seconds = options.units === 'AU-D' ? DAY : 1;
  const mu = elements
    ? positive((positive(options.mu, 'mu') * length ** 3) / seconds ** 2, 'mu')
    : undefined;
  const gap =
    options.maxGapSeconds === undefined ? Infinity : positive(options.maxGapSeconds, 'maxGapSeconds');
  let previous;
  return Array.from(samples, (sample) => {
    const jd = finite(sample?.jd, 'jd');
    if (previous !== undefined && jd <= previous) throw new RangeError('Expected strictly increasing jd');
    for (const key of ['center', 'frame', 'timeScale', 'units', 'mu', 'angles']) {
      const expected = key === 'angles' ? 'rad' : options[key];
      if (sample[key] !== undefined && sample[key] !== expected)
        throw new RangeError(`inconsistent ${key}`);
    }
    if (sample.breakBefore !== undefined && typeof sample.breakBefore !== 'boolean') {
      throw new TypeError('breakBefore must be a boolean');
    }
    // Absolute JD rounding can move an hourly boundary by tens of microseconds.
    const rounding = Number.EPSILON * Math.abs(jd) * DAY;
    const blocked =
      previous !== undefined && (sample.breakBefore || (jd - previous) * DAY > gap + rounding);
    previous = jd;
    if (!elements)
      return { jd, blocked, r: vector(sample.r, length, 'r'), v: vector(sample.v, length / seconds, 'v') };
    const row = { jd, blocked, mu };
    for (const key of ['inclination', 'raan', 'argumentOfPeriapsis', 'trueAnomaly', 'eccentricity']) {
      row[key] = finite(sample[key], key);
    }
    for (const key of ['semiMajorAxis', 'semiLatusRectum']) {
      if (sample[key] !== undefined) row[key] = finite(finite(sample[key], key) * length, key);
    }
    if (row.semiLatusRectum !== undefined && row.semiMajorAxis !== undefined) {
      const p = row.semiMajorAxis * (1 - row.eccentricity ** 2);
      if (Math.abs(p - row.semiLatusRectum) > 1e-9 * row.semiLatusRectum)
        throw new RangeError('inconsistent conic');
    }
    if (sample.meanMotion !== undefined)
      row.meanMotion = positive(sample.meanMotion, 'meanMotion') / seconds;
    if (sample.periapsisJD !== undefined) row.periapsisJD = finite(sample.periapsisJD, 'periapsisJD');
    return { ...row, ...elementsToState(row, mu) };
  });
}

export const stateRows = (samples, options) => rows(samples, options, false);
export const elementRows = (samples, options) => rows(samples, options, true);
