import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as Orb from '@lizard-isana/orb';
import * as compact from '../../src/orb-vsop87a.js';

const load = (file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url)));
const data = load('de441.json');
const baseline = process.argv.includes('--baseline');
const bodies = ['earth', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
let tables = compact;
if (baseline) {
  const src = execFileSync('git', ['show', 'v3.1.3:src/orb-vsop87a.js'], {
    encoding: 'utf8',
    maxBuffer: 2e6
  });
  tables = Object.fromEntries(
    [...src.matchAll(/export const (\w+) = (\[[\s\S]*?\n\])/g)].map((m) => [m[1], JSON.parse(m[2])])
  );
}

function evaluate(terms, t) {
  const v = [0, 0, 0];
  for (const [axis, order, a, b, c] of terms) v[axis] += a * Math.cos(b + c * t) * t ** order;
  return v;
}
const diff = (a, b) => a.map((x, i) => x - b[i]);
const unit = (a) => a.map((x) => x / Math.hypot(...a));
const angle = (a, b) => ((2 * Math.asin(Math.hypot(...diff(unit(a), unit(b))) / 2) * 180) / Math.PI) * 3600;
const stats = (errors) => [Math.hypot(...errors) / Math.sqrt(errors.length), Math.max(...errors)];
const report = {};
// Half steps between the compiler's samples, both interval ends, and close approaches.
const epochs = [
  -0.5,
  0.5,
  ...Array.from({ length: 100 }, (_, i) => (i - 49.5) / 100),
  ...[2458268.5, 2458331.5, 2458332.5, 2458333.5, 2459135.5, 2459849.5].map((jd) => (jd - 2451545) / 365250)
];
let earth;
for (const name of bodies) {
  const { default: groups } = await import('../../src/vsop87a/' + name + '.js');
  const full = groups.flatMap(([i, j, v]) =>
    Array.from({ length: v.length / 3 }, (_, k) => [i, j, ...v.slice(3 * k, 3 * k + 3)])
  );
  const short = tables[name.toUpperCase() + '_COEF'];
  const sample = (t) => [evaluate(full, t), evaluate(short, t)];
  if (name === 'earth') earth = sample;
  const positions = [],
    directions = [];
  for (const t of epochs) {
    const [a, b] = sample(t);
    positions.push(Math.hypot(...diff(a, b)));
    if (name !== 'earth') {
      const [c, d] = earth(t);
      directions.push(angle(diff(a, c), diff(b, d)));
    }
  }
  const metrics = { au: stats(positions) };
  if (directions.length) metrics.arcsec = stats(directions);
  if (data[name]) {
    metrics.de441 = stats(
      data[name].rows.map(([jd, ...v]) => {
        const t = (jd - 2451545) / 365250;
        return angle(diff(evaluate(short, t), earth(t)[1]), v);
      })
    );
  }
  report[name] = metrics;
}

const file = new URL('vsop-3.1.3.json', import.meta.url);
if (baseline) {
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  process.exit(0);
}
const old = load(file);
for (const name of bodies) {
  console.log(name, JSON.stringify(report[name]));
  for (const [key, values] of Object.entries(report[name])) {
    values.forEach((v, i) => assert.ok(v < old[name][key][i], name + ' ' + key + ' ' + i + ' regressed'));
  }
}
assert.ok(report.mars.de441[1] < 0.3);

const date = new Date('2035-04-04T12:00:00Z');
const fullEarth = new Orb.Mars({ earthVsop87a: 'full' });
assert.throws(() => fullEarth.radec(date), /Earth.*not registered/);
assert.throws(() => new Orb.Mars({ vsop87a: 'full' }), /Mars.*not registered/);
Orb.registerVSOP87A('Mars', (await import('../../src/vsop87a/mars.js')).default);
Orb.registerVSOP87A('Earth', (await import('../../src/vsop87a/earth.js')).default);
const results = new Set();
for (const vsop87a of ['short', 'full'])
  for (const earthVsop87a of ['short', 'full']) {
    const planet = new Orb.Mars({ vsop87a, earthVsop87a });
    const target = planet.xyz(date);
    const origin = new Orb.Earth({ vsop87a: earthVsop87a }).xyz(date);
    const ecliptic = { ...target, center: 'earth' };
    for (const k of ['x', 'y', 'z']) ecliptic[k] -= origin[k];
    for (const convert of [Orb.EclipticToEquatorialJ2000, Orb.EclipticToEquatorialOfDate]) {
      const actual = convert({ date, ecliptic: target, earthVsop87a });
      const expected = convert({ date, ecliptic });
      for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(expected[k] - actual[k]) < 1e-12);
    }
    const expected = Orb.XYZtoRadec(Orb.EclipticToEquatorialOfDate({ date, ecliptic }));
    for (const actual of [planet.radec(date), planet.radecOfDate(date)]) {
      assert.ok(Math.abs(actual.ra - expected.ra) < 1e-12);
      assert.ok(Math.abs(actual.dec - expected.dec) < 1e-12);
    }
    results.add(planet.radec(date).ra);
  }
assert.equal(results.size, 4);
Orb.unregisterVSOP87A('Earth');
assert.throws(() => fullEarth.radecOfDate(date), /Earth.*not registered/);
assert.ok(Number.isFinite(new Orb.Mars({ vsop87a: 'full' }).radec(date).ra));
Orb.unregisterVSOP87A('Mars');
