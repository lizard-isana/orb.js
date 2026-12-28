import { Const } from './orb-core.js';
import { bindSeries, normalizeVSOP87ABody, resolveSeries, seriesTable } from './orb-vsop87a-registry.js';
import { evaluateVSOP87A, heliocentricXYZ, MILLENNIUM_SECONDS, vsopTime } from './orb-vsop87a-evaluate.js';
import { EclipticToEquatorial, EclipticToEquatorialOfDate, XYZtoRadec } from './orb-coordinates.js';
import { applyAnnualAberration, solveLightTime } from './observer/corrections.js';

function apparentEcliptic(planet, date) {
  const { lightTime, aberration, earthVsop87a } = planet.vsop_options;
  const t = vsopTime(date);
  const earthTable = resolveSeries('Earth', { vsop87a: earthVsop87a }).table;
  const velocity = aberration ? [0, 0, 0] : undefined;
  const earth = evaluateVSOP87A(earthTable, t, velocity);

  function positionAtDelay(seconds) {
    // Advance only the target backwards in TT. The receiving Earth and the
    // rotation to the equinox of date both stay at the observation epoch.
    const target = evaluateVSOP87A(seriesTable(planet), t - seconds / MILLENNIUM_SECONDS);
    return target.map((x, i) => (x - earth[i]) * Const.AU);
  }

  let r = positionAtDelay(0);
  if (lightTime) r = solveLightTime(r, positionAtDelay);
  if (aberration) r = applyAnnualAberration(r, velocity);
  return {
    x: r[0] / Const.AU, y: r[1] / Const.AU, z: r[2] / Const.AU, date,
    center_keywords: 'earth',
    coordinate_keywords: 'ecliptic rectangular j2000',
    unit_keywords: 'au'
  };
}

function planetRadec(planet, date, convert) {
  const options = planet.vsop_options;
  const ecliptic = options?.lightTime || options?.aberration
    ? apparentEcliptic(planet, date)
    : planet.exec_vsop(date);
  return XYZtoRadec(convert({ date, ecliptic, earthVsop87a: options?.earthVsop87a }));
}

export class VSOP {
  constructor(target, options = {}) {
    // Read each setting once so validation and later calculations agree.
    const { lightTime, aberration, vsop87a, earthVsop87a } = options ?? {};
    const settings = { lightTime, aberration, vsop87a, earthVsop87a };
    for (const key of ['lightTime', 'aberration']) {
      if (settings[key] !== undefined && typeof settings[key] !== 'boolean') {
        throw new TypeError(`VSOP: ${key} must be boolean`);
      }
    }
    if ((lightTime || aberration) && normalizeVSOP87ABody(target) === 'Earth') {
      throw new RangeError('VSOP: a geocentric direction requires a target other than Earth');
    }
    this.target = target;
    this.vsop_options = settings;
    bindSeries(this, target, settings);
  }

  exec_vsop = (date) => heliocentricXYZ(seriesTable(this), date);
  xyz = (date) => this.exec_vsop(date);
  radec = (date) => planetRadec(this, date, EclipticToEquatorial);
  radecOfDate = (date) => planetRadec(this, date, EclipticToEquatorialOfDate);
}

//Orb.Earth is defined in earth.js
export class Mercury{
  constructor(options = {}){
    return new VSOP("Mercury", options)
  }
};
export class Venus{
  constructor(options = {}){
    return new VSOP("Venus", options)
  }
};

export class Mars{
  constructor(options = {}){
    return new VSOP("Mars", options)
  }
};

export class Jupiter{
  constructor(options = {}){
    return new VSOP("Jupiter", options)
  }
};

export class Saturn{
  constructor(options = {}){
    return new VSOP("Saturn", options)
  }
};

export class Uranus{
  constructor(options = {}){
    return new VSOP("Uranus", options)
  }
};

export class Neptune{
  constructor(options = {}){
    return new VSOP("Neptune", options)
  }
};
export const Planet = VSOP;
