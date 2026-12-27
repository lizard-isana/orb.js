import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

function read(path) {
  return JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
}

const long = read('stars/long.json');
const short = read('stars/short.json');
const mid = read('stars/mid.json');
const names = read('stars/names.ja.json');
const figures = read('constellations/lines.json');
const byHip = new Map(long.map(s => [s.hip, s]));
const endpoints = new Set(Object.values(figures).flatMap(f => f.lines.flat()));

test('HIP stars have typed fields, complete figures and stable magnitude order', () => {
  assert.equal(byHip.size, long.length);
  for (const [tier, limit, count, named] of [
    [short, 5, 1634, 344], [mid, 6.1, 5535, 376], [long, 6.5, 8785, 385]
  ]) {
    assert.equal(tier.length, count);
    assert.equal(tier.filter(s => s.proper).length, named);
    assert.deepEqual(tier, long.filter(s => s.mag < limit || endpoints.has(s.hip)));
  }
  assert.deepEqual(long, [...long].sort((a, b) => a.mag - b.mag || a.hip - b.hip));
  for (const s of long) {
    assert.deepEqual(Object.keys(s), ['hip', 'hd', 'proper', 'ra', 'dec', 'mag', 'spect', 'ci', 'pmra', 'pmdec']);
    assert.ok(Number.isInteger(s.hip) && s.hip > 0);
    assert.ok(s.hd === null || (Number.isInteger(s.hd) && s.hd > 0));
    assert.ok(s.ci === null || Number.isFinite(s.ci));
    assert.ok(s.proper === null || (typeof s.proper === 'string' && s.proper.length));
    assert.ok(typeof s.spect === 'string' && s.spect.length);
    assert.ok([s.ra, s.dec, s.mag, s.pmra, s.pmdec].every(Number.isFinite));
    assert.ok(s.ra >= 0 && s.ra < 24 && Math.abs(s.dec) <= 90);
  }
  assert.equal(byHip.get(32349).ra, 6.752481);
  assert.equal(byHip.get(32349).pmra, -546.01);
});

test('localized labels resolve to named HIP stars', () => {
  for (const [key, label] of Object.entries(names)) {
    assert.ok(byHip.get(Number(key))?.proper, key);
    assert.ok(typeof label === 'string' && label.trim().length);
  }
  assert.equal(names[32349], 'シリウス');
  assert.equal(names[78820], 'アクラブ');
  assert.equal(names[17448], 'アティク');
});

test('each catalogue resolves every endpoint and preserves the base magnitude cut', () => {
  assert.equal(endpoints.size, 669);
  for (const tier of [short, mid, long]) {
    const available = new Set(tier.map(s => s.hip));
    for (const hip of endpoints) assert.ok(available.has(hip), String(hip));
  }
  assert.equal(short.filter(s => s.mag < 5).length, 1606);
  assert.equal(short.filter(s => s.mag >= 5).length, 28);
  assert.deepEqual(mid.filter(s => s.mag >= 6.1).map(s => s.hip), [10826]);
});

test('88 independent figures have unique undirected segments and expected components', () => {
  assert.equal(Object.keys(figures).length, 88);
  const edges = new Set();
  for (const [code, f] of Object.entries(figures)) {
    assert.match(code, /^[A-Z][a-zA-Z]{2}$/);
    assert.ok(f.name && f.ja.endsWith('座'));
    const graph = new Map();
    for (const pair of f.lines) {
      assert.equal(pair.length, 2);
      const [a, b] = pair;
      assert.notEqual(a, b, code);
      const key = [Math.min(a, b), Math.max(a, b)].join('-');
      assert.ok(!edges.has(key), code + ' ' + key);
      edges.add(key);
      for (const hip of pair) if (!graph.has(hip)) graph.set(hip, []);
      graph.get(a).push(b);
      graph.get(b).push(a);
    }
    const unseen = new Set(graph.keys());
    function visit(hip) {
      if (unseen.delete(hip)) graph.get(hip).forEach(visit);
    }
    let count = 0;
    for (const hip of unseen) {
      visit(hip);
      count++;
    }
    assert.equal(count, ['Cru', 'Ser'].includes(code) ? 2 : 1, code);
  }
  assert.equal(edges.size, 647);
});

test('restored strokes and shared stars use HIP, independent of row order', () => {
  for (const [code, a, b] of [
    ['Vul', 94703, 95771], ['Del', 101769, 101958], ['Del', 101958, 102532],
    ['Peg', 113881, 113963], ['Her', 84380, 85112]
  ]) {
    assert.ok(figures[code].lines.some(edge => edge.includes(a) && edge.includes(b)), code);
  }
  assert.equal(figures.UMa.lines.length, 6);
  assert.ok(!figures.UMa.lines.some(edge => edge.includes(54061) && edge.includes(59774)));
  for (const code of ['And', 'Peg']) assert.ok(figures[code].lines.flat().includes(677));
});
