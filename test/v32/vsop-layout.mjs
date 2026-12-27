import assert from 'node:assert/strict';
import * as Orb from '@lizard-isana/orb';
import * as grouped from '../../src/orb-vsop87a-compact.js';
import { resolveSeries, resolveVSOP87ACoefficients } from '../../src/orb-vsop87a-registry.js';
import { Earth } from '../../src/orb-earth.js';
import { Mars } from '../../src/orb-planet.js';

const names = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
const dates = [1500, 2000, 2026, 2500].map(year => new Date(Date.UTC(year, 0, 1, 12)));
const both = { lightTime: true, aberration: true };
const planets = names.map(name => new Orb[name](name === 'Earth' ? {} : both));
function positions() {
  return planets.map(body => dates.map(date => [body.xyz(date), body.radec(date)]));
}
const original = positions();
// Source and bundled modules have separate registries. Ordinary queries must
// not request the mutable rows for the target or the receiving Earth.
new Mars(both).radec(dates[2]);
new Mars().radec(dates[2]);
new Earth().xyz(dates[2]);
assert.equal(resolveSeries('Earth').table, grouped.EARTH_COEF);
assert.equal(resolveSeries('Mars').table, grouped.MARS_COEF);
const sourceMars = new Mars();
assert.equal(sourceMars.vsop_target, resolveVSOP87ACoefficients('mar'));
assert.equal(resolveSeries('Earth').table, grouped.EARTH_COEF);
const legacy = await import('../../src/orb-vsop87a.js');
for (const [i, name] of names.entries()) {
  const key = name.toUpperCase() + '_COEF';
  const rows = [];
  for (const [axis, order, terms] of grouped[key]) {
    assert.ok(Array.isArray(terms) && terms.length && terms.length % 3 === 0);
    for (let j = 0; j < terms.length; j += 3) {
      rows.push([axis, order, terms[j], terms[j + 1], terms[j + 2]]);
    }
  }
  const table = Orb.resolveVSOP87ACoefficients(name);
  assert.deepEqual(table, rows);
  assert.deepEqual(legacy[key], rows);
  assert.equal(legacy[key], resolveVSOP87ACoefficients(name));
  assert.equal(planets[i].vsop_target, table);
  assert.equal(new Orb[name]().vsop_target, table);
  assert.equal(Orb.resolveVSOP87ACoefficients(name, { vsop87a: 'default' }), table);
}
assert.deepEqual(positions(), original);

// Existing instances must observe edits to resolved compact rows, including Earth
// in the light-time path. Replacing an instance's table stays local.
const date = dates[2];
const marsIndex = names.indexOf('Mars');
const mars = planets[marsIndex];
for (const name of ['Mars', 'Earth']) {
  const row = Orb.resolveVSOP87ACoefficients(name)[0];
  const old = row[2];
  try {
    row[2] = old + 0.01;
    assert.notEqual(mars.radec(date).distance, original[marsIndex][2][1].distance);
    assert.deepEqual(mars.radec(date), new Orb.Mars(both).radec(date));
  } finally {
    row[2] = old;
  }
}
assert.deepEqual(positions(), original);
const custom = [[0, 0, 1, 0, 0], [0, 0, [2, 0, 0, 3, 0, 0]]];
mars.vsop_target = custom;
assert.equal(mars.xyz(date).x, 6);
assert.deepEqual(new Orb.Mars().xyz(date), original[marsIndex][2][0]);
Orb.registerVSOP87A('Mars', custom);
const full = new Orb.Mars({ vsop87a: 'full' });
assert.equal(full.vsop_target, custom);
assert.equal(Orb.resolveVSOP87ACoefficients('Mars', { vsop87a: 'full' }), custom);
Orb.unregisterVSOP87A('Mars');
custom[0][2] = 4;
assert.equal(full.xyz(date).x, 9);
assert.throws(() => new Orb.Mars({ vsop87a: 'full' }), /not registered/);
console.log('Grouped VSOP87A, mutable public rows and registration identity passed');
