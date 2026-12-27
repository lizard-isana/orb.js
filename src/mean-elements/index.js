import { DAY, finite, positive, metadata } from '../interpolation/metadata.js';
import { normalizeAngle } from '../frames/angles.js';
import { dot } from '../frames/vector.js';
import { axes, basis, eccentricAnomaly, point } from './geometry.js';

function validateEllipse(a, e) {
  positive(a, 'semiMajorAxis');
  if (finite(e, 'eccentricity') < 0 || e >= 1) throw new RangeError('Expected a bound ellipse');
}

export function positionOnEllipse(ellipse, anomaly) {
  const { semiMajorAxis: a, eccentricity: e, p, q } = ellipse;
  validateEllipse(a, e);
  if (Math.abs(dot(p, q)) > 1e-9 || Math.abs(dot(p, p) - 1) > 1e-9 || Math.abs(dot(q, q) - 1) > 1e-9) {
    throw new RangeError('Expected orthonormal ellipse axes');
  }
  return point(a, e, ellipse, finite(anomaly, 'eccentric anomaly'));
}

export function propagateMeanElements(model, jd, options = {}) {
  const meta = metadata(model);
  if (model.version !== 1 || model.units !== 'KM-S' || model.rateUnits !== 'rad/s') {
    throw new RangeError('Unsupported mean elements format');
  }
  finite(jd, 'jd');
  const { semiMajorAxis: a, eccentricity: e, inclination: i, epochJD, referenceAxis } = model;
  validateEllipse(a, e);
  if (finite(i, 'inclination') < 0 || i > Math.PI || ![0, 1, 2].includes(referenceAxis)) {
    throw new RangeError('Invalid orientation');
  }
  const start = finite(model.fit?.startJD, 'startJD'),
    end = finite(model.fit?.endJD, 'endJD');
  if (start >= end || finite(epochJD, 'epochJD') < start || epochJD > end)
    throw new RangeError('Invalid fit interval');
  const extrapolated = jd < start || jd > end;
  if (extrapolated && options.extrapolate !== true) throw new RangeError('jd outside fit interval');
  const dt = (jd - epochJD) * DAY;
  const advance = (key, rate) => normalizeAngle(finite(model[key], key) + dt * finite(model[rate], rate));
  const node = advance('raan', 'raanRate');
  const peri = advance('argumentOfPeriapsis', 'periapsisRate');
  positive(model.meanMotion, 'meanMotion');
  const meanAnomaly = advance('meanAnomaly', 'meanMotion');
  const ellipse = {
    semiMajorAxis: a,
    eccentricity: e,
    ...axes(basis(model.pole, referenceAxis), i, node, peri)
  };
  const E = eccentricAnomaly(meanAnomaly, e);
  return {
    ...meta,
    jd,
    extrapolated,
    ellipse,
    meanAnomaly,
    eccentricAnomaly: E,
    r: point(a, e, ellipse, E)
  };
}
