import assert from 'node:assert/strict';
import { AstroInstant } from '@lizard-isana/orb/time';
import {
  createRotatingFrame, makeState, transform, adaptLegacyMoon, norm, sub
} from '@lizard-isana/orb/frames';
import { isFrame, isUnit } from '@lizard-isana/orb/vocab';
import { earth, sun } from '@lizard-isana/orb/models/earth-epv00';
import { Luna } from '@lizard-isana/orb';

const t = AstroInstant.fromISO('2027-01-01T00:00:00Z');
const base = 'equatorial-j2000';
const state = (t, r, v = null, center = 'sun') => makeState({ t, r, v, center, frame: base });
const close = (a, b, tolerance = 1e-11) => assert.ok(norm(sub(a, b)) <= tolerance, `${a} vs ${b}`);
const body = (r, v, center) => ({ state: time => state(time, r, v, center) });

assert.ok(isFrame('rotating'));
for (const normalizeDistance of [false, true]) {
  // Translation and a radial velocity component must cancel out of the axes.
  // X = +Y, Y = +Z, Z = +X in the common inertial frame.
  let calls = 0;
  const origin = {
    name: 'primary',
    state(time) { calls++; return state(time, [10, 20, 30], [1, 2, 3]); }
  };
  const reference = {
    state(time) { calls++; return state(time, [10, 24, 30], [1, 9, 5]); }
  };
  const frame = createRotatingFrame({ origin, reference, normalizeDistance });
  const axes = frame.at(t);
  assert.equal(axes.distanceKm, 4);
  assert.equal(axes.center, 'primary');
  const factor = normalizeDistance ? 0.25 : 1;
  const input = state(t, [11, 22, 33], [8, 2, 5]);
  const local = axes.transform(input);
  assert.equal(local.unit, normalizeDistance ? 'dimensionless' : 'kilometer');
  assert.ok(isUnit(local.unit));
  assert.equal(local.frame, 'rotating');
  assert.equal(local.t, t);
  assert.equal(local.center, origin.name);
  assert.equal(local.v, null);
  close(local.r, [2 * factor, 3 * factor, factor]);
  axes.matrix.fill(0);
  for (let i = 0; i < 605; i++) {
    const p = axes.transform(state(t, [1, 2, 3], null, 'primary'));
    close(p.r, local.r);
    close(axes.inverseTransform(p).r, [1, 2, 3]);
  }
  assert.equal(calls, 2);
  close(frame.transform(input).r, local.r);
  close(frame.transform(input, t).r, local.r);
  close(axes.transform(origin.state(t)).r, [0, 0, 0]);
  close(axes.transform(reference.state(t)).r, [4 * factor, 0, 0]);
  const restored = frame.inverseTransform(local);
  close(restored.r, input.r);
  assert.equal(restored.v, null);
  assert.equal(restored.frame, base);
  assert.equal(restored.center, input.center);
  const raw = axes.inverseTransform({ r: local.r });
  close(raw.r, [1, 2, 3]);
  assert.equal(raw.center, 'primary');
  assert.throws(() => axes.transform(state(t, [0, 0, 0], null, 'moon')), /center/);
  assert.throws(() => axes.inverseTransform({ ...local, unit: 'degree' }), /unit/);
  assert.throws(() => axes.inverseTransform({ ...local, center: 'other' }), /position/);
  const other = createRotatingFrame({ origin, reference, normalizeDistance });
  assert.throws(() => other.inverseTransform(local), /position/);
  assert.throws(() => axes.transform(local), /unknown frame/);
}

// Re-evaluate the axes (including the scale) at each new epoch.
const orbit = {
  state(time) {
    const angle = time.differenceSeconds(t) * Math.PI / 20;
    const length = 10 + time.differenceSeconds(t) / 10;
    return state(time, [length * Math.cos(angle), length * Math.sin(angle), 0]);
  }
};
const rotating = createRotatingFrame({
  origin: 'sun', reference: orbit, differenceSeconds: 1, normalizeDistance: true
});
for (const seconds of [-10, 0, 10, 20]) {
  const when = t.addSeconds(seconds);
  const p = rotating.transform(orbit.state(when));
  close(p.r, [1, 0, 0]);
  const raw = rotating.inverseTransform({ t: when, r: [1, 0, 0] });
  close(raw.r, orbit.state(when).r);
}
close(rotating.transform(state(t.addSeconds(10), [11, 0, 0])).r, [0, -1, 0]);

// Mixed frames, a heliocentric reference and a position-only lunar model.
const solar = createRotatingFrame({ origin: sun, reference: earth });
const ecliptic = transform(earth.state(t), { frame: 'ecliptic-j2000' });
const projected = solar.transform(ecliptic);
close(projected.r, [norm(ecliptic.r), 0, 0], 1e-7);
const back = solar.inverseTransform(projected);
assert.equal(back.frame, ecliptic.frame);
assert.equal(back.center, 'sun');
close(back.r, ecliptic.r, 1e-7);
const moon = adaptLegacyMoon(new Luna());
const lunar = createRotatingFrame({ origin: 'earth', reference: moon, normalizeDistance: true });
const observed = moon.state(t);
close(lunar.transform(observed).r, [1, 0, 0]);
close(lunar.inverseTransform(lunar.transform(observed)).r, observed.r, 1e-8);
assert.equal(lunar.inverseTransform(lunar.transform(observed)).frame, observed.frame);

// A satellite supplied in lunar coordinates is translated by the baseline.
const axes = lunar.at(t);
const satellite = state(t, [2000, 0, 0], null, 'moon');
const relative = axes.transform(satellite);
const translated = transform(observed, { frame: base });
translated.r[0] += 2000;
close(relative.r, axes.transform(translated).r);
const moonCentered = axes.inverseTransform(relative);
assert.equal(moonCentered.center, 'moon');
close(moonCentered.r, satellite.r, 1e-8);
const later = t.addSeconds(1);
assert.throws(() => axes.transform(moon.state(later)), /times/);
assert.throws(() => axes.inverseTransform({ t: later, r: [1, 0, 0] }), /times/);
assert.throws(() => lunar.transform(observed, later), /times/);
assert.throws(() => lunar.at(new Date()), /AstroInstant/);
assert.throws(() => createRotatingFrame({ origin: 'earth', reference: { state: () => observed } }).at(later), /times/);
assert.throws(() => createRotatingFrame({ reference: moon }), /origin/);
assert.throws(() => createRotatingFrame({ origin: 'sun' }), /reference/);
assert.throws(() => createRotatingFrame({ origin: 'earth', reference: moon, normalizeDistance: 1 }), /boolean/);
assert.throws(() => createRotatingFrame({ origin: 'earth', reference: moon, differenceSeconds: 0 }), /positive/);
assert.throws(() => createRotatingFrame({ origin: 'sun', reference: moon }).at(t), /centers/);
assert.throws(() => axes.inverseTransform({ r: [0, NaN, 0] }), /finite/);
for (const [r, v, error] of [
  [[0, 0, 0], [0, 1, 0], /separation/],
  [[1, 1, 1], [0, 0, 0], /velocity/],
  [[1, 1, 1], [3, 3, 3], /radial/]
]) {
  assert.throws(() => createRotatingFrame({ origin: 'sun', reference: body(r, v) }).at(t), error);
}
const limited = { state(time) {
  if (time.differenceSeconds(t) > 0) throw new RangeError('outside coverage');
  return state(time, [2, 0, 0]);
} };
assert.throws(() => createRotatingFrame({ origin: 'sun', reference: limited }).at(t), /coverage/);
console.log('ok - rotating frames, relative geometry, normalization, inverse, time and coverage');
