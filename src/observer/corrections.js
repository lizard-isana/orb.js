// Shared by both observer surfaces. Positions are in km, velocities in km/s.
// The callback evaluates the target at emission with Earth held at reception.
import { norm, scale } from '../frames/vector.js';

export const C_KM_PER_SECOND = 299792.458;
const LIGHT_TIME_TOLERANCE_SECONDS = 1e-9;
const MAX_LIGHT_TIME_ITERATIONS = 8;

export function solveLightTime(initialPosition, positionAtDelay) {
  let position = initialPosition;
  let previousDelay = -1;
  for (let iteration = 0; iteration < MAX_LIGHT_TIME_ITERATIONS; iteration++) {
    const delay = norm(position) / C_KM_PER_SECOND;
    if (Math.abs(delay - previousDelay) <= LIGHT_TIME_TOLERANCE_SECONDS) return position;
    previousDelay = delay;
    position = positionAtDelay(delay);
  }
  throw new RangeError('observer: light-time iteration did not converge');
}

export function applyAnnualAberration(position, earthVelocity) {
  const distance = norm(position);
  if (distance === 0) throw new RangeError('observer: target is at the observer center');
  const tilted = Float64Array.of(
    position[0] + distance * earthVelocity[0] / C_KM_PER_SECOND,
    position[1] + distance * earthVelocity[1] / C_KM_PER_SECOND,
    position[2] + distance * earthVelocity[2] / C_KM_PER_SECOND
  );
  return scale(tilted, distance / norm(tilted));
}
