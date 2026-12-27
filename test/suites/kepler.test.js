'use strict';

const assert = require('assert');
const Orb = require('../../dist/orb.js');
const { test } = require('../helpers/harness.js');
const { loadReferenceFixture } = require('../helpers/reference-fixture.js');

const JPL_GM = loadReferenceFixture('jpl-gm.json');

test('Kepler elliptical orbit accepts mean_anomaly of 0', () => {
  const k = new Orb.Kepler({
    eccentricity: 0.1, semi_major_axis: 1.5, inclination: 5,
    argument_of_periapsis: 10, longitude_of_ascending_node: 20,
    mean_anomaly: 0, epoch: 2451545.0
  });
  const p = k.xyz(new Date(Date.UTC(2026, 6, 18)));
  assert.ok([p.x, p.y, p.z, p.xdot, p.ydot, p.zdot].every(Number.isFinite));
});

test('Kepler parabolic orbit (e=1) solves Barker\'s equation', () => {
  const date = new Date(Date.UTC(2026, 6, 18));
  const jd = new Orb.Time(date).jd_tt();
  const q = 0.5;
  const gm = Orb.Constant.GM;
  const k = new Orb.Kepler({
    eccentricity: 1.0, periapsis_distance: q, inclination: 5,
    argument_of_periapsis: 10, longitude_of_ascending_node: 20,
    time_of_periapsis: jd
  });
  const p = k.xyz(date);
  assert.ok(Math.abs(Math.hypot(p.x, p.y, p.z) - q) < 1e-9, 'r at periapsis');
  const later = k.xyz(new Date(date.getTime() + 30 * 86400000));
  const r = Math.hypot(later.x, later.y, later.z);
  const v2 = later.xdot ** 2 + later.ydot ** 2 + later.zdot ** 2;
  assert.ok(Math.abs(v2 / 2 - gm / r) < 1e-12, 'specific energy stays zero');
});

test('Kepler hyperbolic orbit (e>1) works', () => {
  const k = new Orb.Kepler({
    eccentricity: 1.5, periapsis_distance: 0.8, inclination: 10,
    argument_of_periapsis: 30, longitude_of_ascending_node: 40,
    time_of_periapsis: 2461000
  });
  const p = k.xyz(new Date(Date.UTC(2026, 6, 18)));
  assert.ok([p.x, p.y, p.z].every(Number.isFinite));
});

test('Kepler radec converts J2000 elements to the equinox of date', () => {
  const date = new Date(Date.UTC(2026, 6, 18));
  const k = new Orb.Kepler({
    eccentricity: 0.1, semi_major_axis: 1.5, inclination: 5,
    argument_of_periapsis: 10, longitude_of_ascending_node: 20,
    mean_anomaly: 0, epoch: 2451545.0
  });
  const automatic = k.radec(date);
  const explicit = Orb.XYZtoRadecOfDate(k.xyz(date));
  assert.ok(Math.abs(automatic.ra - explicit.ra) < 1e-12, 'RA mismatch');
  assert.ok(Math.abs(automatic.dec - explicit.dec) < 1e-12, 'Dec mismatch');
});

test('Kepler and Cartesian preserve an elliptical state on round trip', () => {
  const date = new Date(Date.UTC(2026, 6, 18));
  const epoch = new Orb.Time(date).jd_tt();
  const original = new Orb.Kepler({
    eccentricity: 0.4,
    semi_major_axis: 2.3,
    inclination: 31,
    argument_of_periapsis: 47,
    longitude_of_ascending_node: 123,
    mean_anomaly: 37,
    epoch
  }).xyz(date);
  const elements = new Orb.Cartesian({ ...original, epoch });
  const restored = new Orb.Kepler(elements).xyz(date);
  const residual = Math.hypot(
    restored.x - original.x,
    restored.y - original.y,
    restored.z - original.z
  );
  assert.ok(residual < 1e-10, 'position residual=' + residual + ' au');
});

test('Cartesian keeps non-singular periapsis and apoapsis states finite', () => {
  const anomalyToleranceDegrees = 1e-5;

  function angularDifferenceDegrees(actual, expected) {
    return Math.abs(((actual - expected + 180) % 360 + 360) % 360 - 180);
  }

  const periapsisDate = new Date(Date.UTC(2026, 6, 18, 12));
  const epoch = new Orb.Time(periapsisDate).jd_tt();
  const semiMajorAxis = 5;
  const periodDays = 2 * Math.PI * Math.sqrt(
    semiMajorAxis ** 3 / Orb.Constant.GM
  );
  const orbit = new Orb.Kepler({
    eccentricity: 0.9,
    periapsis_distance: 0.5,
    inclination: 70,
    longitude_of_ascending_node: 40,
    argument_of_periapsis: 30,
    time_of_periapsis: epoch
  });

  for (const [name, date, expectedAnomaly] of [
    ['periapsis', periapsisDate, 0],
    ['apoapsis', new Date(periapsisDate.getTime() + periodDays * 86400000 / 2), 180]
  ]) {
    const original = orbit.xyz(date);
    const elements = new Orb.Cartesian({
      ...original,
      epoch: new Orb.Time(date).jd_tt()
    });
    assert.ok(Object.values(elements).filter((value) => typeof value === 'number').every(Number.isFinite));
    assert.ok(
      angularDifferenceDegrees(elements.true_anomaly, expectedAnomaly) < anomalyToleranceDegrees,
      `${name} anomaly=${elements.true_anomaly}`
    );
    const restored = new Orb.Kepler(elements).xyz(date);
    const residual = Math.hypot(
      restored.x - original.x,
      restored.y - original.y,
      restored.z - original.z
    );
    assert.ok(residual < 1e-10, `${name} residual=${residual} au`);
  }
});

test('Constant GM values are close to JPL', () => {
  for (const [key, value] of Object.entries(JPL_GM.expected)) {
    assert.ok(
      Math.abs(Orb.Constant[key].gm / value - 1) < JPL_GM.tolerance.relative,
      key + '=' + Orb.Constant[key].gm
    );
  }
});

const ttDate = new Date('2026-07-18T00:00:00Z');
const ttEpoch = 2461239.5 + 69.184 / 86400;
const plane = { inclination: 40, argument_of_periapsis: 0, longitude_of_ascending_node: 0 };

test('Kepler uses the TT epoch in both directions for every conic', () => {
  for (const eccentricity of [0.4, 1, 1.2]) {
    const orbit = new Orb.Kepler({
      ...plane, eccentricity, periapsis_distance: 1, time_of_periapsis: ttEpoch
    });
    const atPeriapsis = orbit.xyz(ttDate);
    assert.ok(Math.abs(atPeriapsis.y) < 1e-12);
    assert.strictEqual(new Orb.Cartesian(atPeriapsis).epoch, ttEpoch);
    for (const days of [-50, 50]) {
      const date = new Date(+ttDate + days * 86400000);
      const original = orbit.xyz(date);
      const elements = new Orb.Cartesian(original);
      assert.ok(Math.abs(elements.periapsis_distance - 1) < 1e-10);
      assert.ok(Math.abs(elements.time_of_periapsis - ttEpoch) < 1e-8);
      if (eccentricity === 1) assert.strictEqual(elements.eccentricity, 1);
      const restored = new Orb.Kepler(elements).xyz(date);
      for (const key of ['x', 'y', 'z', 'xdot', 'ydot', 'zdot']) {
        assert.ok(Math.abs(original[key] - restored[key]) < 1e-10, key);
      }
    }
  }
});

test('Open-orbit mean anomalies are signed and never wrap at 360 degrees', () => {
  const gm = Orb.Constant.GM;
  for (const eccentricity of [1, 1.2]) {
    for (const mean_anomaly of [-405, 45, 405]) {
      const elements = { ...plane, eccentricity, periapsis_distance: 1, epoch: ttEpoch, mean_anomaly };
      const state = new Orb.Kepler(elements).xyz(ttDate);
      const motion = eccentricity === 1 ? Math.sqrt(gm / 2) : Math.sqrt(gm * 0.2 ** 3);
      const inverse = new Orb.Cartesian(state);
      assert.ok(Math.abs(inverse.mean_anomaly - mean_anomaly) < 1e-7);
      const dt = mean_anomaly * Math.PI / 180 / motion;
      assert.ok(Math.abs(inverse.time_of_periapsis - ttEpoch + dt) < 1e-7);
    }
  }
});

test('Kepler rejects missing orbital phase', () => {
  const elements = { ...plane, eccentricity: 0.1, semi_major_axis: 1 };
  for (const phase of [{}, { epoch: ttEpoch }, { mean_anomaly: 0 }]) {
    assert.throws(() => new Orb.Kepler({ ...elements, ...phase }).xyz(ttDate), /time_of_periapsis/);
  }
});

test('Open conics match analytic positions at the element epoch', () => {
  // q = 1 au. Barker D = 1 and hyperbolic H = log(2), with |a| = 2 au.
  for (const [eccentricity, mean, x, y] of [
    [1, 4 / 3, 0, 2],
    [1.5, 1.5 * 0.75 - Math.log(2), 0.5, 1.5 * Math.sqrt(1.5 ** 2 - 1)]
  ]) {
    const state = new Orb.Kepler({
      ...plane, inclination: 0, eccentricity, periapsis_distance: 1,
      epoch: ttEpoch, mean_anomaly: mean * 180 / Math.PI
    }).xyz(ttDate);
    assert.ok(Math.hypot(state.x - x, state.y - y) < 1e-10);
  }
});

test('Cartesian preserves both sides of the parabolic limit and singular planes', () => {
  for (const eccentricity of [0, 1 - 1e-9, 1, 1 + 1e-9]) {
    for (const inclination of [0, 40, 180]) {
      const orbit = new Orb.Kepler({
        inclination, argument_of_periapsis: 47, longitude_of_ascending_node: 123,
        periapsis_distance: 5, eccentricity, time_of_periapsis: ttEpoch + 50
      });
      const state = orbit.xyz(ttDate);
      const elements = new Orb.Cartesian(state);
      const result = new Orb.Kepler(elements).xyz(ttDate);
      assert.ok(Math.hypot(state.x - result.x, state.y - result.y, state.z - result.z) < 1e-10);
    }
  }
});

test('Cartesian circular epoch and elliptic phase precedence use TT', () => {
  const orbit = new Orb.Kepler({
    ...plane, inclination: 0, eccentricity: 0, semi_major_axis: 1,
    epoch: ttEpoch, mean_anomaly: 0, time_of_periapsis: ttEpoch - 30
  });
  const state = orbit.xyz(ttDate);
  assert.ok(Math.hypot(state.x - 1, state.y, state.z) < 1e-12);
  assert.strictEqual(new Orb.Cartesian(state).epoch, ttEpoch);
});
