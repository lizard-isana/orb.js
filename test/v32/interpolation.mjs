import assert from 'node:assert/strict';
import fs from 'node:fs';
import { propagateKepler, propagateTwoBody, elementsToState, GM } from '@lizard-isana/orb/kepler';
import { AstroInstant } from '@lizard-isana/orb/time';
import { createStateInterpolator, createElementInterpolator } from '@lizard-isana/orb/interpolation';
import { elementRows } from '../../src/interpolation/series.js';

assert.equal(propagateTwoBody, propagateKepler);
assert.equal(propagateTwoBody.name, 'propagateKepler');
for (const speed of [7, Math.sqrt((2 * GM.earth) / 7000), 14]) {
  const args = [[7000, 0, 0], [0, speed, 0], 600, GM.earth];
  assert.deepEqual(propagateTwoBody(...args), propagateKepler(...args));
}
assert.throws(() => propagateTwoBody([0, 0, 0], [1, 2, 3], 1, 1), /propagateKepler: initial/);
assert.throws(
  () => propagateTwoBody([7000, 0, 0], [0, 8, 0], 600, GM.earth, { maxIterations: 1 }),
  /no convergence/
);
const instant = AstroInstant.fromISO('2026-07-18T00:00:00Z');
assert.ok(Math.abs((instant.jd('tt') - instant.jd('utc')) * 86400 - 69.184) < 0.00005);
assert.ok(Math.abs(AstroInstant.fromJD(instant.jd('tt'), 'tt').toDate() - instant.toDate()) <= 1);

const day = 86400,
  au = 149597870.7,
  epoch = 2451545;
const opts = { center: 'mars', frame: 'ecliptic-j2000', timeScale: 'tdb', units: 'KM-S' };
function close(a, b, tol) {
  assert.ok(Math.hypot(...a.map((x, i) => x - b[i])) < tol, `${a} vs ${b}`);
}
const polynomial = (jd) => {
  const x = (jd - epoch) * day;
  return { jd, r: [x ** 3, 2 * x, 7], v: [3 * x * x, 2, 0] };
};
const rows = [0, 1, 4, 9].map((t) => polynomial(epoch + t / day));
const f = createStateInterpolator(rows, opts);
const auRows = rows.map(({ jd, r, v }) => ({
  jd,
  r: r.map((x) => x / au),
  v: v.map((x) => (x * day) / au)
}));
const g = createStateInterpolator(auRows, { ...opts, units: 'AU-D' });
for (const t of [9, 0, 3.9999, 1, 1.01, 7.5, 0.1, 4]) {
  const jd = epoch + t / day;
  for (const sample of [f, g]) {
    close(sample(jd).r, polynomial(jd).r, 1e-10);
    close(sample(jd).v, polynomial(jd).v, 1e-10);
  }
}
f(epoch).r[0] = 100;
assert.equal(f(epoch).r[0], 0);
for (const key of ['center', 'frame', 'units', 'timeScale']) {
  assert.throws(
    () => createStateInterpolator([{ ...rows[0], [key]: 'other' }, rows[1]], opts),
    /inconsistent/
  );
  assert.throws(() => createStateInterpolator(rows, { ...opts, [key]: undefined }));
}
for (const series of [
  [rows[0]],
  rows.slice().reverse(),
  [rows[1], rows[1]],
  [rows[0], { ...rows[1], jd: NaN }]
]) {
  assert.throws(() => createStateInterpolator(series, opts));
}
for (const t of [NaN, epoch - 1, epoch + 1, new Date()]) assert.throws(() => f(t));
const gap = createStateInterpolator(rows, { ...opts, maxGapSeconds: 2 });
assert.throws(() => gap(epoch + 2 / day), /gap/);
assert.throws(
  () => createStateInterpolator([rows[0], { ...rows[1], breakBefore: true }], opts)(epoch + 0.5 / day),
  /gap/
);
close(gap(rows[2].jd).r, rows[2].r, 1e-12);

const fixture = JSON.parse(fs.readFileSync(new URL('./phobos.json', import.meta.url)));
const { samples, reference, mu } = fixture;
const elements = createElementInterpolator(samples, { ...opts, mu });
const converted = samples.map((e) => ({
  ...e,
  semiMajorAxis: e.semiMajorAxis / au,
  meanMotion: e.meanMotion * day
}));
const auOpts = { ...opts, mu: (mu * day ** 2) / au ** 3, units: 'AU-D' };
const alternate = createElementInterpolator(converted, auOpts);
const first = elementRows(converted, auOpts)[0];
assert.ok(Math.abs(first.meanMotion - samples[0].meanMotion) < 1e-17);
assert.equal(first.periapsisJD, samples[0].periapsisJD);
const errors = [],
  speeds = [],
  nearest = [];
for (const { jd, r, v } of reference) {
  const state = elements(jd);
  const row = samples.reduce((a, b) => (Math.abs(a.jd - jd) < Math.abs(b.jd - jd) ? a : b));
  const base = elementsToState(row, mu);
  const raw = propagateKepler(base.r, base.v, (jd - row.jd) * day, mu);
  const distance = (x, y) => Math.hypot(...x.map((n, k) => n - y[k]));
  nearest.push(distance(raw.r, r));
  errors.push(distance(state.r, r));
  speeds.push(distance(state.v, v) * 1000);
  close(state.r, alternate(jd).r, 1e-7);
  close(state.v, alternate(jd).v, 1e-10);
  if (jd === row.jd) assert.deepEqual(state.r, base.r);
  if (jd < samples.at(-1).jd) {
    const dt = 1e-6,
      a = elements(jd - dt),
      b = elements(jd + dt);
    close(
      state.v,
      b.r.map((x, i) => (x - a.r[i]) / ((b.jd - a.jd) * day)),
      1e-7
    );
  }
}
const rms = (a) => Math.hypot(...a) / Math.sqrt(a.length);
assert.equal(errors.length, 25);
assert.ok(Math.abs(rms(nearest) - 38.851) < 0.01);
assert.ok(rms(errors) < 12.1 && Math.max(...errors) < 29 && rms(speeds) < 2.9);
console.log('Phobos km RMS / max, velocity RMS m/s', rms(errors), Math.max(...errors), rms(speeds));

for (const config of [{ frame: 'ecef' }, { timeScale: 'utc' }, { angles: 'deg' }, { units: 'km' }]) {
  assert.throws(() => createStateInterpolator(rows, { ...opts, ...config }));
}
assert.throws(
  () => createElementInterpolator([{ ...samples[0], mu: 12 }, samples[1]], { ...opts, mu }),
  /inconsistent/
);
assert.throws(() => createElementInterpolator(samples, { ...opts, mu: 0 }));
assert.throws(() => createStateInterpolator([{ ...rows[0], v: [0, 0, NaN] }, rows[1]], opts));
const hourly = [epoch, epoch + 1 / 24, epoch + 2 / 24].map(polynomial);
assert.ok(createStateInterpolator(hourly, { ...opts, maxGapSeconds: 3600 })(epoch + 1.5 / 24).r[0] > 0);
