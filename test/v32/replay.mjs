import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { read } from './horizons.mjs';
import { elementsToState } from '@lizard-isana/orb/kepler';
import { createStateInterpolator } from '@lizard-isana/orb/interpolation';
import { fitMeanElements } from '@lizard-isana/orb/mean-elements/fit';
import { propagateMeanElements, positionOnEllipse } from '@lizard-isana/orb/mean-elements';

const meta = { frame: 'ecliptic-j2000', center: 'mars', timeScale: 'tdb', units: 'KM-S' };
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const stats = (errors) => [Math.hypot(...errors) / Math.sqrt(errors.length), Math.max(...errors)];
const rounded = (x) => Number(x.toFixed(4));

function lineDistance(ellipse, r) {
  // Minimize distance with the orientation frozen at the observation time.
  const { semiMajorAxis: a, eccentricity: e, p, q } = ellipse;
  const b = a * Math.sqrt(1 - e * e),
    x = dot(p, r) + a * e,
    y = dot(q, r);
  let E = Math.atan2(y / b, x / a);
  for (let k = 0; k < 6; k++) {
    const s = Math.sin(E),
      c = Math.cos(E);
    E -=
      ((b * b - a * a) * s * c + a * x * s - b * y * c) /
      ((b * b - a * a) * (c * c - s * s) + a * x * c + b * y * s);
  }
  return distance(positionOnEllipse(ellipse, E), r);
}

function evaluate(model, reference) {
  const line = [],
    position = [];
  for (const { jd, r } of reference) {
    const state = propagateMeanElements(model, jd, { extrapolate: true });
    line.push(lineDistance(state.ellipse, r));
    position.push(distance(state.r, r));
  }
  return [...stats(line), ...stats(position)];
}

function catalogPole(ra, dec) {
  const rad = Math.PI / 180,
    eps = (84381.448 / 3600) * rad;
  const x = Math.cos(ra * rad) * Math.cos(dec * rad);
  const y = Math.sin(ra * rad) * Math.cos(dec * rad),
    z = Math.sin(dec * rad);
  return [x, y * Math.cos(eps) + z * Math.sin(eps), z * Math.cos(eps) - y * Math.sin(eps)];
}

const checks = [];
for (const [body, pole, expected] of [
  ['phobos', catalogPole(317.7, 52.9), [1.245, 2.502, 2.902, 6.993]],
  ['deimos', catalogPole(316.6, 53.5), [6.858, 17.735, 12.48, 25.133]]
]) {
  const { samples, mu, hash } = read('presets/data/' + body + '_20260901-20311231_1d.txt');
  assert.equal(samples.length, 1948);
  console.log(body, hash, mu);
  const withheld = samples.slice(1095).map((e) => ({ jd: e.jd, r: elementsToState(e, mu).r }));
  for (const [k, settings] of [
    [1095, { pole, fixed: true }],
    [1095, { pole }],
    [1095, {}],
    [365, {}],
    [1948, {}]
  ]) {
    const start = performance.now();
    const fit = fitMeanElements(samples.slice(0, k), { ...meta, mu, ...settings });
    const elapsed = performance.now() - start;
    const model = JSON.parse(JSON.stringify(fit));
    const reference =
      k === 1948 ? samples.map((e) => ({ jd: e.jd, r: elementsToState(e, mu).r })) : withheld;
    const scores = evaluate(model, reference);
    console.log(
      k,
      settings.fixed ? 'fixed' : settings.pole ? 'catalog' : 'estimated',
      k === 1948 ? 'in-sample' : 'withheld',
      scores.map(rounded),
      model.fit.warnings,
      model.fit.iterations,
      Math.round(elapsed) + ' ms'
    );
    if (k === 1095 && !settings.pole) {
      checks.push(() =>
        scores.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 0.1, body + ' ' + i + ' ' + v))
      );
      const begin = performance.now();
      for (let i = 0; i < 10000; i++) propagateMeanElements(model, model.epochJD + i / 20);
      console.log('10000 evaluations (ms)', Math.round(performance.now() - begin));
    }
    if (k === 365 && body === 'phobos') {
      const extra = read('test/fixtures/horizons_phobos_vectors_reference.txt').samples;
      console.log('Independent Phobos vectors', evaluate(model, extra).map(rounded));
    }
    if (k === 365 && body === 'deimos')
      checks.push(() => assert.ok(model.fit.warnings.includes('weak-pole')));
  }
}

for (const [name, median, max] of [
  ['mmx_20261019-20261029_10m', 0.0011, 560.93],
  ['bepicolombo_20261101-20261130', 0.0021, 697.33]
]) {
  const { samples, hash } = read('presets/data/' + name + '.txt');
  const f = createStateInterpolator(
    samples.filter((_, i) => i % 6 === 0),
    { ...meta, center: 'sun' }
  );
  const errors = samples
    .filter((_, i) => i % 6 !== 0)
    .map((s) => distance(s.r, f(s.jd).r))
    .sort((a, b) => a - b);
  const middle = (errors[errors.length / 2] + errors[errors.length / 2 - 1]) / 2;
  console.log(
    name,
    hash,
    errors.length,
    [middle, errors[Math.floor(errors.length * 0.95)], errors.at(-1)].map(rounded)
  );
  checks.push(() => assert.ok(Math.abs(middle - median) < 0.0002 && Math.abs(errors.at(-1) - max) < 0.1));
}
checks.forEach((check) => check());
