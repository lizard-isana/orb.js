//kepler.js
//require core.js, time.js, coordinates.js, earth.js

import {Constant} from './orb-core.js'
import {Time} from './orb-time.js'
import {EclipticToEquatorial, XYZtoRadec} from './orb-coordinates.js'
import {legacyOrbitalPlane, legacyElements} from './kepler/legacy.js'

const hasFiniteOrbitalValue = (value) => {
  return value !== null && value !== undefined && Number.isFinite(Number(value));
}

export class Kepler{
  constructor(orbital_elements){
    this.orbital_elements = orbital_elements;
    if (orbital_elements.gm) {
      var gm = Number(orbital_elements.gm);
    } else {
      var gm = Constant.GM;
    }
    this.gm = gm;
    if (hasFiniteOrbitalValue(orbital_elements.time_of_periapsis)) {
      var epoch = orbital_elements.time_of_periapsis;
    } else {
      var epoch = orbital_elements.epoch;
    }
    this.epoch = epoch;
  }

  EllipticalOrbit = (time) => {
    return legacyOrbitalPlane(this.orbital_elements, time.jd_tt(), this.gm);
  }

  HyperbolicOrbit = (time) => {
    return legacyOrbitalPlane(this.orbital_elements, time.jd_tt(), this.gm);
  }

  ParabolicOrbit = (time) => {
    return legacyOrbitalPlane(this.orbital_elements, time.jd_tt(), this.gm);
  }

  EclipticRectangular = (orbital_plane, date) => {
    var rad = Constant.RAD;
    var orbital_elements = this.orbital_elements;
    var lan = Number(orbital_elements.longitude_of_ascending_node) * rad;
    var ap = Number(orbital_elements.argument_of_periapsis) * rad;
    var inc = Number(orbital_elements.inclination) * rad;
    var op2xyz = function (opx, opy, lan, ap, inc) {
      return {
        x: opx * (Math.cos(lan) * Math.cos(ap) - Math.sin(lan) * Math.cos(inc) * Math.sin(ap)) - opy * (Math.cos(lan) * Math.sin(ap) + Math.sin(lan) * Math.cos(inc) * Math.cos(ap)),
        y: opx * (Math.sin(lan) * Math.cos(ap) + Math.cos(lan) * Math.cos(inc) * Math.sin(ap)) - opy * (Math.sin(lan) * Math.sin(ap) - Math.cos(lan) * Math.cos(inc) * Math.cos(ap)),
        z: opx * Math.sin(inc) * Math.sin(ap) + opy * Math.sin(inc) * Math.cos(ap)
      }
    }
    var vec = op2xyz(orbital_plane.x, orbital_plane.y, lan, ap, inc)
    var dotvec = op2xyz(orbital_plane.xdot, orbital_plane.ydot, lan, ap, inc)
    return {
      x: vec.x,
      y: vec.y,
      z: vec.z,
      xdot: dotvec.x,
      ydot: dotvec.y,
      zdot: dotvec.z,
      orbital_plane: orbital_plane,
      "coordinate_keywords": "ecliptic rectangular j2000"
    };
  }

  OrbitalPlane = (date) => {
    var eccentricity = Number(this.orbital_elements.eccentricity);
    var time = new Time(date)
    if (eccentricity < 1.0) {
      return this.EllipticalOrbit(time);
    } else if (eccentricity > 1.0) {
      return this.HyperbolicOrbit(time);
    } else if (eccentricity === 1.0) {
      return this.ParabolicOrbit(time);
    }
    throw new RangeError("Orb.Kepler: eccentricity must be finite");
  }

  radec = (date) => {
    var op = this.OrbitalPlane(date)
    var xyz = this.EclipticRectangular(op, date);
    var rectangular = EclipticToEquatorial({ ecliptic: xyz, date: date })
    var spherical = XYZtoRadec(rectangular)
    return {
      'ra': spherical.ra,
      'dec': spherical.dec,
      'distance': spherical.distance,
      "date": date,
      "coordinate_keywords": "equatorial spherical",
      "center_keywords": spherical.center_keywords || "earth",
      "unit_keywords": "hour degree au"
    }
  }

  xyz = (date) => {
    var op = this.OrbitalPlane(date)
    var position = this.EclipticRectangular(op, date);
    return {
      'x': position.x,
      'y': position.y,
      'z': position.z,
      'xdot': position.xdot,
      'ydot': position.ydot,
      'zdot': position.zdot,
      'orbital_plane': op,
      "date": date,
      "coordinate_keywords": "ecliptic rectangular j2000",
      "unit_keywords": "au au/d"
    };
  }
}

export class KeplerianToCartesian{
  constructor(orbital_elements){
    return new Kepler(orbital_elements)
  }
};

export class CartesianToKeplerian  {
  constructor(cartesian){
    return new Cartesian(cartesian)
  }
};

export class Cartesian {
  constructor(cartesian){
    const epoch = hasFiniteOrbitalValue(cartesian.epoch)
      ? Number(cartesian.epoch)
      : new Time(cartesian.date ?? new Date()).jd_tt();
    return legacyElements(cartesian, epoch, Number(cartesian.gm ?? Constant.GM));
  }
}
