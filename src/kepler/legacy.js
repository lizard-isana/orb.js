import { elementsToState, propagateKepler, stateToElements, stumpffS } from './index.js';

const AU_KM = 149597870.7;
const SECONDS_PER_DAY = 86400;
const DEG = Math.PI / 180;

function finite(value) {
  return value != null && (typeof value !== 'string' || value.trim() !== '') && Number.isFinite(Number(value));
}

// Stable versions of E - e sin(E) and e sinh(H) - H near e=1.
function conicMean(anomaly, e) {
  const z = (e < 1 ? 1 : -1) * anomaly ** 2;
  return Math.abs(1 - e) * anomaly + e * anomaly ** 3 * stumpffS(z);
}

function trueAnomalyAtEpoch(elements, e, motion) {
  let degrees = Number(elements.mean_anomaly) % 360;
  if (degrees > 180) degrees -= 360;
  if (degrees < -180) degrees += 360;
  let mean = degrees * DEG;
  // Cartesian also supplies the periapsis time. Near a parabola a tiny
  // negative M can round to 360°. Recover lost bits only if both phases
  // agree to the rounding precision of a full turn.
  if (finite(elements.time_of_periapsis)) {
    const fromTime = (elements.epoch - elements.time_of_periapsis) * motion;
    if (Math.abs(fromTime - mean) <= 2 * Number.EPSILON * Math.PI) mean = fromTime;
  }
  if (mean === 0) return 0;
  let E = e < 0.8 ? mean : Math.sign(mean) * Math.PI;
  for (let iteration = 0; iteration < 64; iteration++) {
    const derivative = 1 - e + 2 * e * Math.sin(E / 2) ** 2;
    const delta = (conicMean(E, e) - mean) / derivative;
    E -= delta;
    if (Math.abs(delta) <= 1e-14 * Math.abs(E)) {
      return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2),
        Math.sqrt(1 - e) * Math.cos(E / 2));
    }
  }
  throw new RangeError('Orb.Kepler: mean-anomaly conversion did not converge');
}

export function legacyOrbitalPlane(elements, targetJd, gmAuDay) {
  const e = Number(elements.eccentricity);
  if (!Number.isFinite(e) || e < 0) {
    throw new RangeError('Orb.Kepler: eccentricity must be a finite non-negative number');
  }
  const periapsisDistance = finite(elements.periapsis_distance)
    ? Number(elements.periapsis_distance)
    : finite(elements.perihelion_distance)
      ? Number(elements.perihelion_distance)
      : null;
  const a = finite(elements.semi_major_axis) ? Number(elements.semi_major_axis) : null;
  let q = periapsisDistance;
  if (e < 1 && a !== null) q = a * (1 - e);
  if (e > 1 && a !== null && q === null) q = Math.abs(a) * (e - 1);
  if (!(q > 0) || !Number.isFinite(q)) {
    throw new RangeError('Orb.Kepler: a positive periapsis distance or valid semi-major axis is required');
  }
  const semiLatusRectumAu = q * (1 + e);
  let trueAnomaly = 0;
  let elapsedDays;
  // Preserve the precedence of explicit periapsis times for open orbits.
  const hasPeriapsis = finite(elements.time_of_periapsis);
  if ((e < 1 || !hasPeriapsis) && finite(elements.epoch) && finite(elements.mean_anomaly)) {
    elapsedDays = targetJd - Number(elements.epoch);
    if (e < 1) {
      trueAnomaly = trueAnomalyAtEpoch(elements, e, meanMotion(e, q, gmAuDay));
    } else {
      // Open conics have no period. Convert signed M to elapsed days
      // since periapsis and propagate from there with the universal solver.
      elapsedDays += Number(elements.mean_anomaly) * DEG / meanMotion(e, q, gmAuDay);
    }
  } else if (hasPeriapsis) {
    elapsedDays = targetJd - Number(elements.time_of_periapsis);
  } else {
    throw new RangeError('Orb.Kepler: specify time_of_periapsis or both epoch and mean_anomaly');
  }
  const mu = Number(gmAuDay) * AU_KM ** 3 / SECONDS_PER_DAY ** 2;
  if (!Number.isFinite(mu) || mu <= 0) throw new RangeError('Orb.Kepler: gm must be positive and finite');
  const initial = elementsToState({
    eccentricity: e,
    semiLatusRectum: semiLatusRectumAu * AU_KM,
    inclination: 0,
    raan: 0,
    argumentOfPeriapsis: 0,
    trueAnomaly
  }, mu);
  const propagated = propagateKepler(
    initial.r,
    initial.v,
    elapsedDays * SECONDS_PER_DAY,
    mu
  );
  return {
    r: Math.hypot(...propagated.r) / AU_KM,
    x: propagated.r[0] / AU_KM,
    y: propagated.r[1] / AU_KM,
    xdot: propagated.v[0] / AU_KM * SECONDS_PER_DAY,
    ydot: propagated.v[1] / AU_KM * SECONDS_PER_DAY
  };
}

// Radians per day, using Barker's M = D + D³/3 for a parabola.
function meanMotion(e, q, gm) {
  if (e === 1) return Math.sqrt(gm / (2 * q ** 3));
  return Math.sqrt(gm * (Math.abs(1 - e) / q) ** 3);
}

export function legacyElements(cartesian, epoch, gm) {
  // stateToElements is unit homogeneous. Keep au, days and au³/day² together.
  const r = [cartesian.x, cartesian.y, cartesian.z].map(Number);
  const v = [cartesian.xdot, cartesian.ydot, cartesian.zdot].map(Number);
  const elements = stateToElements({ r, v }, gm);
  const { semiLatusRectum: p, trueAnomaly: nu } = elements;
  // Do not recover q as a*(1-e) at zero orbital energy.
  const e = elements.semiMajorAxis === Infinity ? 1 : elements.eccentricity;
  const q = p / (1 + e);
  const n = meanMotion(e, q, gm);
  const radialDot = r[0] * v[0] + r[1] * v[1] + r[2] * v[2];
  let mean;
  if (e === 1) {
    const D = radialDot / Math.sqrt(gm * p);
    mean = D + D ** 3 / 3;
  } else if (e > 1) {
    const H = Math.asinh(radialDot / (e * Math.sqrt(gm * q / (e - 1))));
    mean = conicMean(H, e);
  } else {
    const signedNu = nu > Math.PI ? nu - 2 * Math.PI : nu;
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(signedNu / 2),
      Math.sqrt(1 + e) * Math.cos(signedNu / 2));
    mean = conicMean(E, e);
  }
  return {
    epoch,
    semi_major_axis: q / (1 - e),
    eccentricity: e,
    inclination: elements.inclination / DEG,
    longitude_of_ascending_node: elements.raan / DEG,
    true_anomaly: nu / DEG,
    mean_anomaly: (e < 1 && mean < 0 ? mean + 2 * Math.PI : mean) / DEG,
    mean_motion: n / DEG,
    time_of_periapsis: epoch - mean / n,
    argument_of_periapsis: elements.argumentOfPeriapsis / DEG,
    periapsis_distance: q
  };
}
