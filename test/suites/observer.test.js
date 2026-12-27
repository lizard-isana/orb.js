'use strict';

const assert = require('assert');
const Orb = require('../../dist/orb.js');
const { test } = require('../helpers/harness.js');
const { ISS_TLE } = require('../helpers/sgp4-fixtures.js');
const { loadReferenceFixture } = require('../helpers/reference-fixture.js');
const LUNAR_TT = loadReferenceFixture('lunar-tt-regression.json');
const COMPACT = loadReferenceFixture('vsop32-regression.json');
const CORRECTED = loadReferenceFixture('pr35-regression.json');

const observer = { latitude: 35.0, longitude: 139.0, altitude: 0 };
const HORIZONS = loadReferenceFixture('horizons-topocentric-tokyo-2026-07-18.json');
const WGS84_OBSERVER = loadReferenceFixture('legacy-observer-wgs84.json');
const AU_KM = 149597870.7;

function angleDifference(actual, expected) {
  return ((actual - expected + 540) % 360) - 180;
}

test('Observer.rectangular applies WGS-84 ellipsoidal height correctly', () => {
  for (const reference of WGS84_OBSERVER.cases) {
    const actual = new Orb.Observer(reference.observer).rectangular(null, reference.siderealHours);
    const vector = [actual.x, actual.y, actual.z];
    for (let index = 0; index < vector.length; index++) {
      assert.ok(
        Math.abs(vector[index] - reference.expected[index]) < WGS84_OBSERVER.tolerance.positionKm,
        reference.name + '[' + index + ']=' + vector[index]
      );
    }
  }
  assert.ok(
    WGS84_OBSERVER.cases.find(({ name }) => name === 'high altitude').correctionNormKm > 3,
    'fixture must retain the intentional pre-M6 numerical difference'
  );
});

test('Observer.rectangular rotates longitude by explicit sidereal time', () => {
  const actual = new Orb.Observer({ latitude: 0, longitude: 0, altitude: 0 })
    .rectangular(null, 6);
  assert.ok(Math.abs(actual.x) < 1e-9, 'x=' + actual.x);
  assert.ok(Math.abs(actual.y - 6378.137) < 1e-9, 'y=' + actual.y);
  assert.ok(Math.abs(actual.z) < 1e-9, 'z=' + actual.z);
});

test('Observation.azel accepts a plain ra/dec object', () => {
  const obs = new Orb.Observation({ observer, target: { ra: 6.45, dec: -16.72 } });
  const a = obs.azel(new Date(Date.UTC(2026, 6, 18, 12, 0, 0)));
  assert.ok(Number.isFinite(a.azimuth) && a.azimuth >= 0 && a.azimuth < 360);
  assert.ok(Number.isFinite(a.elevation) && Math.abs(a.elevation) <= 90);
});

test('Observation.azel preserves numeric-string legacy inputs', () => {
  const date = new Date(Date.UTC(2026, 6, 18, 12, 0, 0));
  const target = new Orb.Luna().xyz(date);
  const obs = new Orb.Observation({
    observer: { latitude: '35', longitude: '139', altitude: '0' },
    target
  });
  const numeric = new Orb.Observation({
    observer: { latitude: 35, longitude: 139, altitude: 0 },
    target
  }).azel(date);
  const actual = obs.azel(date);
  assert.ok(Number.isFinite(actual.azimuth));
  assert.ok(Number.isFinite(actual.elevation));
  assert.ok(Math.abs(actual.azimuth - numeric.azimuth) < 1e-12);
  assert.ok(Math.abs(actual.elevation - numeric.elevation) < 1e-12);
});

test('Observation.azel reports unsupported coordinate and unit metadata clearly', () => {
  const date = new Date(Date.UTC(2026, 6, 18, 12, 0, 0));
  const observe = (target) => new Orb.Observation({ observer, target }).azel(date);

  assert.throws(
    () => observe({ x: 7000, y: 0, z: 0, unit_keywords: 'km' }),
    /coordinate_keywords must identify ecliptic, equatorial, or TEME/
  );
  assert.throws(
    () => observe({
      x: 7000,
      y: 0,
      z: 0,
      coordinate_keywords: 'geographic rectangular',
      unit_keywords: 'km'
    }),
    /unsupported rectangular coordinate_keywords 'geographic rectangular'/
  );
  assert.throws(
    () => observe({
      x: 7000,
      y: 0,
      z: 0,
      coordinate_keywords: 'equatorial rectangular'
    }),
    /unit_keywords must identify km or au/
  );
  assert.throws(
    () => observe({
      x: 7000,
      y: 0,
      z: 0,
      coordinate_keywords: 'equatorial rectangular',
      unit_keywords: 'm'
    }),
    /unsupported rectangular unit_keywords 'm'/
  );
});

test('Observation.azel reports malformed target shapes clearly', () => {
  const date = new Date(Date.UTC(2026, 6, 18, 12, 0, 0));
  const observe = (target) => new Orb.Observation({ observer, target }).azel(date);

  assert.throws(() => observe({ ra: 6.45 }), /must contain both ra and dec/);
  assert.throws(
    () => observe({
      x: 7000,
      y: 0,
      coordinate_keywords: 'equatorial rectangular',
      unit_keywords: 'km'
    }),
    /rectangular target z must be finite/
  );
  assert.throws(
    () => observe({
      x: Infinity,
      y: 0,
      z: 0,
      coordinate_keywords: 'equatorial rectangular',
      unit_keywords: 'km'
    }),
    /rectangular target x must be finite/
  );
  assert.throws(() => observe({ radec: true }), /radec and xyz properties must be functions/);
  assert.throws(
    () => observe({}),
    /target must provide ra\/dec, x\/y\/z, radec\(date\), or xyz\(date\)/
  );
});

test('Observation.azel agrees between instance and xyz targets', () => {
  const date = new Date(Date.UTC(2026, 6, 18, 12, 0, 0));
  const a1 = new Orb.Observation({ observer, target: new Orb.Mars() }).azel(date);
  const a2 = new Orb.Observation({ observer, target: new Orb.Mars().xyz(date) }).azel(date);
  assert.ok(Math.abs(a1.azimuth - a2.azimuth) < 0.05, a1.azimuth + ' vs ' + a2.azimuth);
  assert.ok(Math.abs(a1.elevation - a2.elevation) < 0.05, a1.elevation + ' vs ' + a2.elevation);
  assert.ok(a1.unit_keywords.match(/km/) && a2.unit_keywords.match(/km/), 'distances must be labeled km');
  assert.ok(Math.abs(a2.distance / a1.distance - 1) < 1e-4, 'distances must agree');
});

test('Observation.azel preserves parallax across planet coordinate APIs', () => {
  const date = new Date(Date.UTC(2026, 6, 18, 12, 0, 0));
  const venus = new Orb.Venus();
  const compatible = venus.radec(date);
  const ofDate = venus.radecOfDate(date);
  const rectangular = Orb.EclipticToEquatorialOfDate({
    date,
    ecliptic: venus.xyz(date)
  });

  assert.match(compatible.unit_keywords, /au/);
  assert.match(ofDate.unit_keywords, /au/);
  assert.match(rectangular.unit_keywords, /au/);
  assert.strictEqual(ofDate.center_keywords, 'earth');
  assert.strictEqual(rectangular.center_keywords, 'earth');

  const observe = (target) => new Orb.Observation({ observer, target }).azel(date);
  const results = [observe(compatible), observe(ofDate), observe(rectangular)];
  for (const result of results.slice(1)) {
    assert.ok(Math.abs(result.azimuth - results[0].azimuth) < 1e-12);
    assert.ok(Math.abs(result.elevation - results[0].elevation) < 1e-12);
    assert.ok(Math.abs(result.distance - results[0].distance) < 1e-6);
  }

  const heliocentricAu = venus.xyz(date);
  const heliocentricKm = {
    ...heliocentricAu,
    x: heliocentricAu.x * Orb.Constant.AU,
    y: heliocentricAu.y * Orb.Constant.AU,
    z: heliocentricAu.z * Orb.Constant.AU,
    unit_keywords: 'km'
  };
  const unitResults = [observe(heliocentricAu), observe(heliocentricKm)];
  assert.ok(Math.abs(unitResults[0].azimuth - unitResults[1].azimuth) < 1e-12);
  assert.ok(Math.abs(unitResults[0].elevation - unitResults[1].elevation) < 1e-12);
  assert.ok(Math.abs(unitResults[0].distance - unitResults[1].distance) < 1e-6);
});

test('Observation.azel applies diurnal parallax for the Moon', () => {
  const date = new Date(Date.UTC(2026, 6, 18, 12, 0, 0));
  const luna = new Orb.Luna();
  // instance (radec) path and xyz path must agree now that both are topocentric
  const m1 = new Orb.Observation({ observer, target: luna }).azel(date);
  const m2 = new Orb.Observation({ observer, target: luna.xyz(date) }).azel(date);
  const m3 = new Orb.Observation({
    observer,
    target: { xyz: (targetDate) => luna.xyz(targetDate) }
  }).azel(date);
  assert.ok(Math.abs(m1.elevation - m2.elevation) < 0.01, m1.elevation + ' vs ' + m2.elevation);
  assert.ok(Math.abs(m1.azimuth - m2.azimuth) < 0.01, m1.azimuth + ' vs ' + m2.azimuth);
  assert.ok(Math.abs(m2.elevation - m3.elevation) < 1e-12, m2.elevation + ' vs ' + m3.elevation);
  assert.ok(Math.abs(m2.azimuth - m3.azimuth) < 1e-12, m2.azimuth + ' vs ' + m3.azimuth);
  assert.ok(Math.abs(m2.distance - m3.distance) < 1e-9, m2.distance + ' vs ' + m3.distance);
  // the shift from the geocentric elevation must match parallax * cos(elevation)
  const radec = luna.radec(date);
  const geo = new Orb.Observation({ observer, target: { ra: radec.ra, dec: radec.dec } }).azel(date);
  const shift = geo.elevation - m1.elevation;
  const expected = luna.parallax(date) * Math.cos(m1.elevation * Math.PI / 180);
  assert.ok(Math.abs(shift - expected) < 0.01, 'shift=' + shift + ' expected=' + expected);
});

test('Observation.azel works for a satellite xyz target', () => {
  const date = new Date(Date.UTC(2020, 0, 14, 12, 40, 0));
  const target = new Orb.SGP4(ISS_TLE).xyz(date);
  const a = new Orb.Observation({ observer, target }).azel(date);
  assert.ok(Number.isFinite(a.azimuth) && Number.isFinite(a.elevation));
  assert.ok(a.distance > 400 && a.distance < 15000, 'range=' + a.distance);
});

const horizonsBodies = {
  moon: () => new Orb.Luna(),
  sun: () => new Orb.Sun(),
  mars: () => new Orb.Mars()
};

for (const [name, rows] of Object.entries(HORIZONS.bodies)) {
  test('Observation corrected baseline and Horizons envelope: ' + name, () => {
    const site = {
      latitude: HORIZONS.site.latitudeDeg,
      longitude: HORIZONS.site.longitudeDeg,
      altitude: HORIZONS.site.altitudeKm
    };
    const observation = new Orb.Observation({ observer: site, target: horizonsBodies[name]() });
    const tolerance = HORIZONS.tolerance.bodies[name];
    const fixture = {moon: LUNAR_TT, mars: COMPACT, sun: CORRECTED}[name];
    const baselineRows = name === 'moon' ? fixture.observer : fixture.observer[name];
    const regression = fixture.tolerance;

    for (const row of rows) {
      const actual = observation.azel(new Date(row.utc));
      const baseline = baselineRows[row.utc];
      assert.ok(
        Math.abs(angleDifference(actual.azimuth, baseline.azimuth))
          < regression.angleDeg,
        row.utc + ' azimuth changed from the corrected baseline'
      );
      assert.ok(
        Math.abs(actual.elevation - baseline.elevation)
          < regression.angleDeg,
        row.utc + ' elevation changed from the corrected baseline'
      );
      assert.ok(
        Math.abs(actual.distance - baseline.distance)
          < regression.rangeKm,
        row.utc + ' range changed from the corrected baseline'
      );

      const azResidual = angleDifference(actual.azimuth, row.azDeg)
        * Math.cos(row.elDeg * Math.PI / 180) * 3600;
      const elResidual = (actual.elevation - row.elDeg) * 3600;
      const skyResidual = Math.hypot(azResidual, elResidual);
      const rangeResidual = Math.abs(actual.distance - row.rangeAu * AU_KM);
      assert.ok(
        skyResidual < tolerance.legacySkyArcsec,
        row.utc + ' Horizons sky residual=' + skyResidual + ' arcsec'
      );
      assert.ok(
        rangeResidual < tolerance.legacyRangeKm,
        row.utc + ' Horizons range residual=' + rangeResidual + ' km'
      );
    }
  });
}

test('Observation requires one distance unit and keeps supported velocity labels', () => {
  const date = new Date('2026-07-18T00:00:00Z');
  const observe = (target) => new Orb.Observation({ observer, target }).azel(date);
  const radec = { ra: 4, dec: 20, distance: 7000 };
  const rect = { x: 7000, y: 0, z: 0, coordinate_keywords: 'equatorial rectangular' };
  for (const unit_keywords of [undefined, 'm', 'km/s', 'km au', 'au/day', 'km m', 'kilometers']) {
    for (const target of [radec, rect]) {
      assert.throws(() => observe({ ...target, unit_keywords }), /unit_keywords/);
    }
  }
  for (const unit_keywords of ['km km/s', 'degree hour km', 'hours degree km']) {
    const target = { ...radec, unit_keywords };
    assert.deepStrictEqual(observe(target), observe({ ...radec, unit_keywords: 'km' }));
  }
  assert.ok(Number.isFinite(observe({ ...rect, unit_keywords: 'au au/d' }).distance));
  assert.ok(Number.isFinite(observe({ ra: 4, dec: 20 }).elevation));
});
