import { Time } from './orb-time.js';
import { Const } from './orb-core.js';

export const MILLENNIUM_SECONDS = 365250 * 86400;

export function vsopTime(date) {
  return (new Time(date).jd_tt() - 2451545) / 365250;
}

// Both bundled precisions use groups. Also accept legacy and user-supplied flat rows.
export function evaluateVSOP87A(table, t, velocity) {
  const position = [0, 0, 0];
  for (let i = 0; i < table.length; i++) {
    const row = table[i];
    const axis = row[0];
    const order = Number(row[1]);
    const factor = order === 0 ? 1 : order === 1 ? t : Math.pow(t, order);
    if (Array.isArray(row[2])) {
      const terms = row[2];
      for (let j = 0; j < terms.length; j += 3) {
        const amplitude = Number(terms[j]);
        const frequency = Number(terms[j + 2]);
        const phase = Number(terms[j + 1]) + frequency * t;
        const cosine = Math.cos(phase);
        position[axis] += factor * amplitude * cosine;
        if (velocity) velocity[axis] += rate(t, order, factor, amplitude, frequency, phase, cosine);
      }
    } else {
      const amplitude = Number(row[2]);
      const frequency = Number(row[4]);
      const phase = Number(row[3]) + frequency * t;
      const cosine = Math.cos(phase);
      position[axis] += factor * amplitude * cosine;
      if (velocity) velocity[axis] += rate(t, order, factor, amplitude, frequency, phase, cosine);
    }
  }
  if (velocity) {
    for (let i = 0; i < 3; i++) velocity[i] *= Const.AU / MILLENNIUM_SECONDS;
  }
  return position;
}

// Differentiate A t^n cos(B + Ct) without dividing by t at J2000.
function rate(t, order, factor, amplitude, frequency, phase, cosine) {
  const derivative = order === 0 ? 0 : order * Math.pow(t, order - 1);
  return amplitude * (derivative * cosine - factor * frequency * Math.sin(phase));
}

export function heliocentricXYZ(table, date) {
  const [x, y, z] = evaluateVSOP87A(table, vsopTime(date));
  return { x, y, z, date, coordinate_keywords: 'ecliptic rectangular j2000', unit_keywords: 'au' };
}
