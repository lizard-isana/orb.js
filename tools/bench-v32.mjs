// Informational warm timings. Run from the repository root. See test/v32/README.md.
import { readFileSync } from 'node:fs';
import * as Orb from '@lizard-isana/orb';
import { createElementInterpolator, createStateInterpolator } from '@lizard-isana/orb/interpolation';
import { fitMeanElements } from '@lizard-isana/orb/mean-elements/fit';
import { positionOnEllipse, propagateMeanElements } from '@lizard-isana/orb/mean-elements';
import { read } from '../test/v32/horizons.mjs';

const daily = process.argv.includes('--orbgraph');
const select = process.argv.find(a => a.startsWith('--case='))?.slice(7);
const duration = Number(process.argv.find(a => a.startsWith('--ms='))?.slice(5) ?? 120);
if (!Number.isFinite(duration) || duration <= 0) throw new Error('Expected positive --ms');
const load = name => JSON.parse(readFileSync(new URL('../test/v32/' + name + '.json', import.meta.url)));
const cases = new Map();
function add(name, fn, prepare) {
  if (!select || name === select) cases.set(name, { fn, prepare });
}

const dates = Array.from({ length: 256 }, (_, i) => new Date(Date.UTC(2026, 6, 18, 12, i)));
const targets = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
for (const name of ['Earth', ...targets]) {
  const table = await import('@lizard-isana/orb/vsop87a/' + name.toLowerCase());
  Orb.registerVSOP87A(name, table.default);
}
const compact = new Map();
for (const precision of ['short', 'full']) {
  const tables = { vsop87a: precision, earthVsop87a: precision };
  for (const [key, corrections] of Object.entries({
    default: {}, light: { lightTime: true }, annual: { aberration: true },
    both: { lightTime: true, aberration: true }
  })) {
    const planets = targets.map(name => new Orb[name]({ ...tables, ...corrections }));
    add('mars.' + precision + '.' + key, i => planets[2].radec(dates[i & 255]).ra);
    if (key === 'both' || key === 'default') {
      const seven = i => {
        let sum = 0;
        for (const planet of planets) sum += planet.radec(dates[i & 255]).ra;
        return sum;
      };
      add('seven.' + precision + '.' + key, seven);
      if (precision === 'short') compact.set(key, seven);
    }
  }
}

// Repeat exactly the same calls after evaluating grouped coefficients.
// Registration alone does not exercise the other row layout.
const full = new Orb.Mars({ vsop87a: 'full' });
for (const [key, seven] of compact) {
  add('seven.afterFull.' + key, seven, () => measure(i => full.xyz(dates[i & 255]).x, 80));
}

const meta = { frame: 'ecliptic-j2000', center: 'mars', timeScale: 'tdb', units: 'KM-S' };
function interpolation(name, create, rows, options) {
  const at = create(rows, options);
  const jd = i => {
    const k = i % (rows.length - 1);
    return (rows[k].jd + rows[k + 1].jd) / 2;
  };
  add(name + '.setup', () => create(rows, options)(jd(0)).r[0]);
  add(name + '.query', i => at(jd(i)).r[0]);
}
const fixture = load('phobos');
const vectors = daily ? read('presets/data/mmx_20261019-20261029_10m.txt').samples : fixture.reference;
interpolation('vector', createStateInterpolator, vectors, { ...meta, center: daily ? 'sun' : 'mars' });
const moons = load('mars-moons');
for (const body of ['phobos', 'deimos']) {
  const { mu, samples } = daily
    ? read('presets/data/' + body + '_20260901-20311231_1d.txt')
    : {
        mu: moons[body].mu,
        samples: moons[body].rows.map(row => Object.fromEntries(moons.keys.map((k, i) => [k, row[i]])))
      };
  const rows = samples.slice(0, daily ? 1095 : 110);
  const options = { ...meta, mu };
  if (body === 'phobos') {
    interpolation('elements', createElementInterpolator, daily ? samples : fixture.samples,
      { ...meta, mu: daily ? mu : fixture.mu });
  }
  const fit = () => fitMeanElements(rows, options);
  const model = JSON.parse(JSON.stringify(fit()));
  const state = i => propagateMeanElements(model, rows[0].jd + (i % 1024) * 0.75);
  add(body + '.fit', () => fit().fit.rmsKm);
  add(body + '.marker', i => state(i).r[0]);
  if (body !== 'phobos') continue;
  for (const segments of [360, 4096]) {
    add('line.' + segments, i => {
      const { ellipse } = state(i);
      let sum = 0;
      for (let k = 0; k <= segments; k++) sum += positionOnEllipse(ellipse, 2 * Math.PI * k / segments)[0];
      return sum;
    });
  }
}

if (!cases.size) throw new Error('Unknown --case');
let sink = 0;
function measure(fn, ms) {
  let calls = 0, elapsed, batch = 1;
  const start = performance.now();
  do {
    for (let k = 0; k < batch; k++) sink += fn(calls++);
    elapsed = performance.now() - start;
    if (calls === 1 && elapsed < 0.1) batch = 32;
  } while (elapsed < ms);
  return elapsed * 1000 / calls;
}
console.log('Node', process.version, daily ? 'OrbGraph' : 'fixtures', 'microseconds per operation');
console.log('case                         median     min     max');
for (const [name, { fn, prepare }] of cases) {
  if (prepare) prepare();
  measure(fn, 50);
  const runs = Array.from({ length: 7 }, () => measure(fn, duration)).sort((a, b) => a - b);
  console.log(name.padEnd(24), ...[runs[3], runs[0], runs[6]].map(value => value.toFixed(3).padStart(10)));
}
if (!Number.isFinite(sink)) throw new Error('Non-finite benchmark result');
