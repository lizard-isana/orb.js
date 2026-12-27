export const DAY = 86400;

export function finite(value, key) {
  if (!Number.isFinite(value)) throw new TypeError(`${key} must be finite`);
  return value;
}

export function positive(value, key) {
  if (finite(value, key) <= 0) throw new RangeError(`${key} must be positive`);
  return value;
}

export function metadata(options) {
  for (const key of ['center', 'frame']) {
    if (typeof options?.[key] !== 'string' || !options[key].trim()) throw new TypeError(`Missing ${key}`);
  }
  const { center, frame, timeScale, units } = options;
  if (!['ecliptic-j2000', 'equatorial-j2000'].includes(frame)) {
    throw new RangeError('Expected ecliptic-j2000 or equatorial-j2000 frame');
  }
  if (!['tt', 'tdb'].includes(timeScale)) throw new RangeError('timeScale must be tt or tdb');
  if (!['KM-S', 'AU-D'].includes(units)) throw new RangeError('units must be KM-S or AU-D');
  if (options.angles !== undefined && options.angles !== 'rad') throw new RangeError('angles must be rad');
  return { center, frame, timeScale, units: 'KM-S' };
}
