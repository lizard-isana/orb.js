'use strict';

const assert = require('assert');
const Orb = require('../../dist/orb.js');
const { test } = require('../helpers/harness.js');
const { loadReferenceFixture } = require('../helpers/reference-fixture.js');
const CORRECTED = loadReferenceFixture('pr35-regression.json');

const ERFA = loadReferenceFixture('erfa-2.0.1.5.json');
const MEEUS = loadReferenceFixture('meeus-2ed.json');
const LEGACY_TIME = loadReferenceFixture('legacy-time-obliquity-baseline.json');
const RAD = Math.PI / 180;
const ARCSEC_PER_RADIAN = 180 * 3600 / Math.PI;

test('Time.jd matches J2000.0 epoch', () => {
  const t = new Orb.Time(new Date(Date.UTC(2000, 0, 1, 12, 0, 0)));
  assert.strictEqual(t.jd(), 2451545.0);
});

test('Time.doy is a number computed in UTC', () => {
  const t = new Orb.Time(new Date(Date.UTC(2026, 0, 1, 0, 0, 0)));
  assert.strictEqual(t.doy(), 1);
  const t2 = new Orb.Time(new Date(Date.UTC(2026, 11, 31, 12, 0, 0)));
  assert.strictEqual(t2.doy(), 365.5);
});

test('Time.delta_t follows the NASA polynomial', () => {
  const t = new Orb.Time(new Date(Date.UTC(2026, 6, 18)));
  assert.ok(Math.abs(t.delta_t() - 75.4) < 0.1, 'got ' + t.delta_t());
});

test('Time.gast reproduces Meeus example 12.b', () => {
  const t = new Orb.Time(new Date(MEEUS.sidereal.utc));
  const ref = MEEUS.sidereal.apparentHours;
  assert.ok(
    Math.abs(t.gast() - ref) * 3600 < MEEUS.tolerance.apparentSiderealSeconds,
    'gast=' + t.gast()
  );
  // gmst() is kept as a backward-compatible alias of gast()
  assert.strictEqual(t.gmst(), t.gast());
});

test('Time.gmst82 reproduces Meeus example 12.b (mean sidereal time)', () => {
  const t = new Orb.Time(new Date(MEEUS.sidereal.utc));
  const ref = MEEUS.sidereal.meanHours;
  assert.ok(
    Math.abs(t.gmst82() - ref) * 3600 < MEEUS.tolerance.meanSiderealSeconds,
    'gmst82=' + t.gmst82()
  );
});

test('Time.tt_minus_utc uses the leap second table', () => {
  assert.strictEqual(new Orb.Time(new Date(Date.UTC(2026, 6, 18))).tt_minus_utc(), 69.184);
  assert.strictEqual(new Orb.Time(new Date(Date.UTC(1990, 5, 1))).tt_minus_utc(), 57.184);
  assert.strictEqual(new Orb.Time(new Date(Date.UTC(1972, 0, 1))).tt_minus_utc(), 42.184);
  // pre-1972: falls back to the delta_t polynomial
  const dt1900 = new Orb.Time(new Date(Date.UTC(1900, 5, 1))).tt_minus_utc();
  assert.ok(Math.abs(dt1900) < 10, '1900: ' + dt1900);
});

test('time and obliquity match legacy values with corrected nutation and GAST', () => {
  for (const reference of LEGACY_TIME.cases) {
    const date = new Date(reference.iso);
    const time = new Orb.Time(date);
    assert.strictEqual(time.jd(), reference.jd, reference.iso + ' jd');
    assert.strictEqual(time.delta_t(), reference.deltaT, reference.iso + ' deltaT');
    assert.strictEqual(time.tt_minus_utc(), reference.ttMinusUtc, reference.iso + ' ttMinusUtc');
    assert.strictEqual(time.jd_tt(), reference.jdTt, reference.iso + ' jdTt');
    assert.strictEqual(Orb.MeanObliquity(date), reference.meanObliquity, reference.iso + ' mean obliquity');
    assert.strictEqual(Orb.Nutation(date), CORRECTED.time[reference.iso].nutation, reference.iso + ' nutation');
    assert.strictEqual(Orb.Obliquity(date), reference.obliquity, reference.iso + ' obliquity');
    assert.strictEqual(time.gmst82(), reference.gmst82, reference.iso + ' gmst82');
    assert.strictEqual(time.gast(), CORRECTED.time[reference.iso].gast, reference.iso + ' gast');
  }
});

test('legacy obliquity and nutation stay within the ERFA residual envelope', () => {
  for (const reference of ERFA.cases) {
    const date = new Date(reference.utc);
    const meanObliquity = Orb.MeanObliquity(date) * RAD;
    const nutationLongitude = Orb.Nutation(date) * RAD;
    const nutationObliquity = (Orb.Obliquity(date) - Orb.MeanObliquity(date)) * RAD;

    const meanResidual = Math.abs(meanObliquity - reference.obl06) * ARCSEC_PER_RADIAN;
    const longitudeResidual = Math.abs(nutationLongitude - reference.nut00b.dpsi) * ARCSEC_PER_RADIAN;
    const obliquityResidual = Math.abs(nutationObliquity - reference.nut00b.deps) * ARCSEC_PER_RADIAN;

    assert.ok(
      meanResidual < ERFA.tolerance.legacyMeanObliquityArcsec,
      reference.utc + ' mean obliquity residual=' + meanResidual + ' arcsec'
    );
    assert.ok(
      longitudeResidual < ERFA.tolerance.legacyNutationLongitudeArcsec,
      reference.utc + ' nutation longitude residual=' + longitudeResidual + ' arcsec'
    );
    assert.ok(
      obliquityResidual < ERFA.tolerance.legacyNutationObliquityArcsec,
      reference.utc + ' nutation obliquity residual=' + obliquityResidual + ' arcsec'
    );
  }
});

test('Time.doy handles the Date.UTC two-digit year range', () => {
  for (const year of ['0001', '0099', '0100']) {
    assert.strictEqual(new Orb.Time(new Date(year + '-01-01T06:00:00Z')).doy(), 1.25);
  }
  assert.strictEqual(new Orb.Time(new Date('0004-03-01T00:00:00Z')).doy(), 61);
});

test('Legacy Julian dates reject omitted calendar labels consistently', () => {
  for (const day of ['05', '10', '14']) {
    const date = new Date('1582-10-' + day + 'T12:00:00Z');
    assert.throws(() => new Orb.Time(date).jd(), /1582/);
    assert.throws(() => Orb.Nutation(date), /1582/);
    assert.throws(() => Orb.Obliquity(date), /1582/);
  }
});

test('J2000 plane helpers use the same fixed mean obliquity', () => {
  const date = new Date('2026-07-18T00:00:00Z');
  const position = { x: 0, y: 1, z: 0, center: 'earth' };
  const converted = Orb.ConvertRectangularPlane({ position, to_plane: 'equatorial', epoch: 'j2000' });
  const reference = Orb.EclipticToEquatorialJ2000({ date, ecliptic: position });
  const eps = 84381.448 * Math.PI / (180 * 3600);
  for (const result of [converted, reference]) {
    assert.ok(Math.abs(result.y - Math.cos(eps)) < 1e-14);
    assert.ok(Math.abs(result.z - Math.sin(eps)) < 1e-14);
  }
});
