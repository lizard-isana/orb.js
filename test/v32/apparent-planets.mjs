import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Orb from '@lizard-isana/orb';
import { adaptLegacyPlanet } from '@lizard-isana/orb/frames';
import { evaluateVSOP87A, MILLENNIUM_SECONDS } from '../../src/orb-vsop87a-evaluate.js';
import { AstroInstant } from '@lizard-isana/orb/time';

const fixture = (name) =>
  JSON.parse(readFileSync(new URL('../fixtures/' + name + '.json', import.meta.url)));
const horizons = fixture('horizons-planets-apparent');
const tokyo = fixture('horizons-topocentric-tokyo-2026-07-18');
const observer = {
  latitude: tokyo.site.latitudeDeg,
  longitude: tokyo.site.longitudeDeg,
  altitude: tokyo.site.altitudeKm
};
const both = { lightTime: true, aberration: true };
const date = new Date('2026-07-18T12:00:00Z');
const rad = Math.PI / 180;
const norm = (a) => Math.hypot(...a);
const sub = (a, b) => a.map((x, i) => x - b[i]);
function direction(ra, dec) {
  return [
    Math.cos(ra * rad) * Math.cos(dec * rad),
    Math.sin(ra * rad) * Math.cos(dec * rad),
    Math.sin(dec * rad)
  ];
}
function error(actual, ra, dec) {
  const chord = norm(sub(direction(actual.ra * 15, actual.dec), direction(ra, dec)));
  return (2 * Math.asin(chord / 2) * 3600) / rad;
}

// Independent check using Date sampling, a centered Earth velocity and a
// fixed number of iterations. Millisecond rounding limits this comparison.
function reference(body, earth, date, { lightTime, aberration }) {
  const xyz = (b, t) => {
    const { x, y, z } = b.xyz(new Date(t));
    return [x, y, z];
  };
  const t = +date,
    c = 299792.458 / 149597870.7;
  const origin = xyz(earth, t);
  let r = sub(xyz(body, t), origin);
  if (lightTime) {
    for (let k = 0; k < 6; k++) r = sub(xyz(body, t - (1000 * norm(r)) / c), origin);
  }
  if (aberration) {
    const velocity = sub(xyz(earth, t + 300000), xyz(earth, t - 300000)).map((v) => v / 600);
    const distance = norm(r);
    const tilted = r.map((x, k) => x + (distance * velocity[k]) / c);
    r = tilted.map((x) => (x * distance) / norm(tilted));
  }
  const ecliptic = {
    x: r[0],
    y: r[1],
    z: r[2],
    date,
    center: 'earth',
    coordinate_keywords: 'ecliptic rectangular j2000',
    unit_keywords: 'au'
  };
  return Orb.XYZtoRadec(Orb.EclipticToEquatorialOfDate({ date, ecliptic }));
}

for (const key of Object.keys(both)) {
  for (const invalid of [null, 1, 'false', {}])
    assert.throws(() => new Orb.Mars({ [key]: invalid }), TypeError);
}
assert.throws(() => new Orb.Planet('ear', both), RangeError);

// Each instance takes its own settings even when callers reuse the object.
for (const key of ['lightTime', 'aberration', 'earthVsop87a']) {
  const options = { lightTime: false, aberration: false, earthVsop87a: 'short' };
  const mars = new Orb.Mars(options);
  const venus = new Orb.Planet('Venus', options);
  const observation = new Orb.Observation({ observer, target: mars });
  const expected = observation.azel(date);
  options[key] = key === 'earthVsop87a' ? 'full' : 'false';
  assert.deepEqual(mars.radec(date), new Orb.Mars().radec(date));
  assert.deepEqual(venus.radecOfDate(date), new Orb.Venus().radecOfDate(date));
  assert.deepEqual(observation.azel(date), expected);
}
{
  let reads = 0;
  const options = Object.create({ aberration: true });
  Object.defineProperty(options, 'lightTime', { get: () => ++reads === 1 });
  const mars = new Orb.Mars(options);
  options.aberration = false;
  assert.deepEqual(mars.radec(date), new Orb.Mars(both).radec(date));
  assert.equal(reads, 1);
}

// Snapshot the choice, but look up the selected Earth table at calculation time.
{
  const options = { earthVsop87a: 'full', vsop87a: 'short', ...both };
  const mars = new Orb.Mars(options);
  options.earthVsop87a = 'short';
  options.vsop87a = 'full';
  assert.throws(() => mars.radec(date), /Earth.*not registered/);
  Orb.registerVSOP87A('Earth', (await import('@lizard-isana/orb/vsop87a/earth')).default);
  try {
    const expected = new Orb.Mars({ earthVsop87a: 'full', ...both });
    assert.deepEqual(mars.radec(date), expected.radec(date));
  } finally {
    Orb.unregisterVSOP87A('Earth');
  }
}

// The n=1 polynomial derivative survives at t=0. Both grouped and
// individual triples contribute to the same velocity.
const velocity = [0, 0, 0];
evaluateVSOP87A(
  [
    [0, 1, 2, 0, 0],
    [1, 0, [3, Math.PI / 2, 4]],
    [2, 2, 5, 0, 0]
  ],
  0,
  velocity
);
assert.deepEqual(
  velocity,
  [2, -12, 0].map((x) => x * (Orb.Constant.AU / MILLENNIUM_SECONDS))
);

for (const [name, rows] of Object.entries(horizons.bodies)) {
  const planet = new Orb[name]();
  const disabled = new Orb[name]({ lightTime: false, aberration: false });
  const corrected = new Orb[name](both);
  const light = new Orb[name]({ lightTime: true });
  const ab = new Orb[name]({ aberration: true });
  assert.equal(rows.length, 13);
  let worst = 0,
    uncorrected = 0,
    range = 0;
  for (const [jd, ra, dec, au] of rows) {
    const d = new Date((jd - 2440587.5) * 86400000);
    const geo = planet.radec(d),
      actual = corrected.radec(d);
    assert.deepEqual(disabled.radec(d), geo);
    assert.deepEqual(disabled.radecOfDate(d), planet.radecOfDate(d));
    assert.deepEqual(corrected.xyz(d), planet.xyz(d));
    assert.deepEqual(corrected.radecOfDate(d), actual);
    assert.deepEqual(Object.keys(actual), Object.keys(geo));
    assert.equal(actual.date, d);
    assert.equal(actual.unit_keywords, geo.unit_keywords);
    assert.equal(actual.center_keywords, geo.center_keywords);
    assert.ok(actual.ra >= 0 && actual.ra < 24);
    assert.ok(Math.abs(ab.radec(d).distance - geo.distance) < 1e-12);
    assert.ok(Math.abs(actual.distance - light.radec(d).distance) < 1e-12);
    uncorrected = Math.max(uncorrected, error(geo, ra, dec));
    worst = Math.max(worst, error(actual, ra, dec));
    range = Math.max(range, Math.abs(actual.distance - au) * Orb.Constant.AU);
  }
  console.log(
    name,
    'max direction (arcsec, off/on), range (km)',
    uncorrected.toFixed(4),
    worst.toFixed(4),
    range.toFixed(2)
  );
  assert.ok(worst < uncorrected && worst < horizons.tolerance.angleArcsec, name + ' angular residual');
  assert.ok(range < horizons.tolerance.rangeKm[name], name + ' distance residual');
  // Structured adapters use xyz, so a corrected planet never incurs double correction.
  const t = AstroInstant.fromDate(date);
  assert.deepEqual(adaptLegacyPlanet(corrected).state(t), adaptLegacyPlanet(planet).state(t));
  const target = new Orb.Observation({ observer, target: corrected }).azel(date);
  assert.deepEqual(target, new Orb.Observation({ observer, target: corrected.radec(date) }).azel(date));

  Orb.registerVSOP87A('Earth', (await import('@lizard-isana/orb/vsop87a/earth')).default);
  Orb.registerVSOP87A(name, (await import('@lizard-isana/orb/vsop87a/' + name.toLowerCase())).default);
  try {
    // Check the compact correction against a separate evaluation of the
    // full series. The outer planets also differ from DE441 with full tables.
    const full = new Orb[name]({ ...both, vsop87a: 'full', earthVsop87a: 'full' });
    for (const [jd, ra, dec, au] of rows) {
      const d = new Date((jd - 2440587.5) * 86400000);
      const complete = full.radec(d);
      assert.ok(error(complete, ra, dec) < horizons.tolerance.angleArcsec);
      assert.ok(Math.abs(complete.distance - au) * Orb.Constant.AU < horizons.tolerance.rangeKm[name]);
      assert.ok(Math.abs(complete.distance - corrected.radec(d).distance) * Orb.Constant.AU < 300);
    }
    for (const vsop87a of ['full', 'short'])
      for (const earthVsop87a of ['full', 'short']) {
        const earth = new Orb.Earth({ vsop87a: earthVsop87a });
        for (const flags of [{ lightTime: true }, { aberration: true }, both]) {
          const body = new Orb[name]({ vsop87a, earthVsop87a, ...flags });
          const expected = reference(body, earth, date, flags);
          const actual = body.radec(date);
          assert.ok(error(actual, expected.ra * 15, expected.dec) < 0.0002, name + ' direction');
          assert.ok(Math.abs(expected.distance - actual.distance) < 1e-9, name + ' range');
        }
      }
  } finally {
    Orb.unregisterVSOP87A(name);
    Orb.unregisterVSOP87A('Earth');
  }
}
// The apparent RA crosses the 24 h boundary. Angular motion stays continuous.
const wrap = new Orb.Mars(both);
const before = wrap.radec(new Date('2026-04-09T00:00:00Z'));
const after = wrap.radec(new Date('2026-04-10T00:00:00Z'));
assert.ok(before.ra > 23.9 && after.ra < 0.1);
assert.ok(error(before, after.ra * 15, after.dec) < 3600);
const missingEarth = new Orb.Mars({ ...both, earthVsop87a: 'full' });
assert.deepEqual(missingEarth.xyz(date), new Orb.Mars().xyz(date));
assert.throws(() => missingEarth.radec(date), /Earth.*not registered/);
const mars = new Orb.Observation({ observer, target: new Orb.Mars(both) });
for (const row of tokyo.bodies.mars) {
  const observed = mars.azel(new Date(row.utc));
  const residual =
    3600 *
    Math.hypot((observed.azimuth - row.azDeg) * Math.cos(row.elDeg * rad), observed.elevation - row.elDeg);
  assert.ok(residual < 1, 'Tokyo Mars ' + residual);
}
// An unphysical registered series should fail explicitly if iteration diverges.
Orb.registerVSOP87A('Mars', [[0, 1, 1e10, 0, 0]]);
try {
  assert.throws(() => new Orb.Mars({ vsop87a: 'full', lightTime: true }).radec(date), /did not converge/);
} finally {
  Orb.unregisterVSOP87A('Mars');
}
