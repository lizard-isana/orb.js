import fs from 'node:fs';
import assert from 'node:assert/strict';
import { elementsToState } from '@lizard-isana/orb/kepler';
import { fitMeanElements } from '@lizard-isana/orb/mean-elements/fit';
import { propagateMeanElements, positionOnEllipse } from '@lizard-isana/orb/mean-elements';

const epoch = 2461284.5,
  mu = 42828,
  day = 86400;
const opts = { frame: 'ecliptic-j2000', center: 'mars', units: 'KM-S', timeScale: 'tdb', mu };
const n = (2 * Math.PI * 3.15) / day;
const a = Math.cbrt(mu / n ** 2);
const pole = [0, 0, 1];
function row(t, e = 0.05, i = 0.35) {
  const m = 6.1 + n * t * day;
  let E = m;
  for (let k = 0; k < 20; k++) E = m + e * Math.sin(E);
  return {
    jd: epoch + t,
    semiMajorAxis: a,
    eccentricity: e,
    inclination: i,
    raan: 6 - 0.06 * t,
    argumentOfPeriapsis: 0.1 + 0.1 * t,
    trueAnomaly: Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e),
    meanMotion: n
  };
}
function check(model, sample) {
  const { r, ellipse } = propagateMeanElements(model, sample.jd, { extrapolate: true });
  const expected = elementsToState(sample, mu).r;
  assert.ok(Math.hypot(...expected.map((x, i) => x - r[i])) < 1e-4);
  const peri = positionOnEllipse(ellipse, 0);
  assert.ok(Math.abs(Math.hypot(...peri) - a * (1 - sample.eccentricity)) < 1e-4);
  assert.ok(Math.hypot(...positionOnEllipse(ellipse, 2 * Math.PI).map((x, i) => x - peri[i])) < 1e-8);
}
const samples = Array.from({ length: 100 }, (_, k) => row(k));
for (const settings of [opts, { ...opts, pole }]) {
  const model = JSON.parse(JSON.stringify(fitMeanElements(samples, settings)));
  assert.ok(model.fit.rmsKm < 1e-5);
  assert.ok(Math.abs(model.meanMotion - n) < 1e-12);
  for (const t of [0, 0.5, 18.125, 99, 103.25]) check(model, row(t));
  assert.throws(() => propagateMeanElements(model, epoch - 1), /outside/);
  assert.throws(() => propagateMeanElements({ ...model, eccentricity: 1 }, epoch));
  assert.throws(() => propagateMeanElements({ ...model, version: 2 }, epoch));
}
for (const [e, i] of [
  [0, 0],
  [1e-10, 0.4],
  [0.1, 2.8],
  [0.05, Math.PI]
]) {
  const model = fitMeanElements(
    samples.map((_, k) => row(k, e, i)),
    { ...opts, pole }
  );
  check(model, row(15.5, e, i));
  if (!e || i === Math.PI) assert.ok(model.fit.warnings.length);
}
const noRates = samples.map(({ meanMotion, ...rest }) => rest);
assert.throws(() => fitMeanElements(noRates, opts), /meanMotion/);
check(fitMeanElements(noRates, { ...opts, meanMotionPrior: n }), row(3.25));
assert.throws(() => fitMeanElements(samples.slice(0, 4), opts));
assert.throws(() => fitMeanElements(samples, { ...opts, pole: [0, 0, 0] }));
assert.throws(() => fitMeanElements(samples, { ...opts, maxGapSeconds: 1000 }));
assert.throws(() =>
  fitMeanElements(
    samples.map((x) => ({ ...x, eccentricity: 2 })),
    opts
  )
);
assert.throws(
  () =>
    fitMeanElements(
      samples.map((s, k) => (k === 10 ? { ...s, trueAnomaly: s.trueAnomaly + Math.PI } : s)),
      opts
    ),
  /ambiguous/
);
const shifted = samples.map((s, k) => ({ ...s, semiMajorAxis: a + Math.cos(k) }));
assert.throws(() => fitMeanElements(shifted, { ...opts, maxIterations: 1 }), /convergence/);
console.log('Mean elements: independent states, pole, singularities, JSON and failure modes passed');

const au = 149597870.7;
const auFit = fitMeanElements(
  samples.map((s) => ({ ...s, semiMajorAxis: a / au, meanMotion: s.meanMotion * day })),
  { ...opts, units: 'AU-D', mu: (mu * day ** 2) / au ** 3 }
);
check(auFit, row(42.5));
assert.throws(
  () =>
    fitMeanElements(
      samples.map((_, k) => row(k, 0.04, 0)),
      opts
    ),
  /pole/
);
assert.throws(
  () =>
    fitMeanElements(
      samples.map((s) => ({ ...s, meanMotion: n / 10 })),
      opts
    ),
  /ambiguous/
);

// The full replay uses every day. This independent sparse trial runs in CI.
const moons = JSON.parse(fs.readFileSync(new URL('./mars-moons.json', import.meta.url)));
for (const body of ['phobos', 'deimos']) {
  const { rows, mu } = moons[body];
  const series = rows.map((values) => Object.fromEntries(moons.keys.map((name, k) => [name, values[k]])));
  const fit = fitMeanElements(series.slice(0, 110), { ...opts, mu });
  const model = JSON.parse(JSON.stringify(fit));
  const errors = series.slice(110).map((sample) => {
    const { r } = propagateMeanElements(model, sample.jd, { extrapolate: true });
    const expected = elementsToState(sample, mu).r;
    return Math.hypot(...r.map((v, i) => v - expected[i]));
  });
  console.log(
    body,
    'sparse trial RMS / max km',
    Math.hypot(...errors) / Math.sqrt(errors.length),
    Math.max(...errors)
  );
  assert.equal(errors.length, 85);
  assert.ok(Math.max(...errors) < (body === 'phobos' ? 15 : 60));
}

// Importing the playback code must not bundle the estimator or reference data.
const { rollup } = await import('rollup');
const bundle = await rollup({ input: 'src/mean-elements/index.js' });
try {
  const { output } = await bundle.generate({ format: 'iife', name: 'Orbit' });
  assert.equal(output.length, 1);
  const paths = Object.keys(output[0].modules).map((id) => id.replaceAll('\\', '/'));
  assert.ok(!paths.some((id) => /\/(fit|solver)\.js$|\/test\/|\/vsop87a\//.test(id)));
  console.log('Playback bundle bytes', Buffer.byteLength(output[0].code));
} finally {
  await bundle.close();
}
