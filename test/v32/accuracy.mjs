// Reproduce the published direction tables offline from Horizons fixtures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Orb from '@lizard-isana/orb';
import { adaptLegacyMoon, adaptLegacyPlanet, DEG } from '@lizard-isana/orb/frames';
import { createObserver, geocentricState } from '@lizard-isana/orb/observer';
import { sunEpv00 } from '@lizard-isana/orb/models/earth-epv00';
import { AstroInstant } from '@lizard-isana/orb/time';
import { evaluateVSOP87A } from '../../src/orb-vsop87a-evaluate.js';
import * as compact from '../../src/orb-vsop87a-compact.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const vectors = JSON.parse(read('de441.json'));
const planets = JSON.parse(read('../fixtures/horizons-planets-apparent.json'));
const tokyo = JSON.parse(read('../fixtures/horizons-topocentric-tokyo-2026-07-18.json'));
const corrections = { lightTime: true, aberration: true };
const date = jd => new Date((jd - 2440587.5) * 86400000);
const direction = (a, d) => [Math.cos(a) * Math.cos(d), Math.sin(a) * Math.cos(d), Math.sin(d)];

function separation(a, b) {
  const na = Math.hypot(...a), nb = Math.hypot(...b);
  const chord = Math.hypot(...a.map((x, i) => x / na - b[i] / nb));
  return 2 * Math.asin(chord / 2) * 3600 / DEG;
}

const rows = [];
function record(body, start, end, errors) {
  const rms = Math.hypot(...errors) / Math.sqrt(errors.length);
  const max = Math.max(...errors);
  assert.ok(Number.isFinite(rms));
  const day = d => d.toISOString().slice(0, 10);
  const row = [day(start) + ' – ' + day(end), errors.length, rms.toFixed(3), max.toFixed(3)].join(' | ');
  console.log('| ' + body + ' | ' + row + ' |');
  rows.push({ body, row });
}

for (const name of ['Mercury', 'Mars', 'Jupiter']) {
  const samples = vectors[name.toLowerCase()].rows;
  const errors = samples.map(([jd, ...reference]) => {
    // Both positions use the supplied TDB argument directly, without a UTC conversion.
    const t = (jd - 2451545) / 365250;
    const target = evaluateVSOP87A(compact[name.toUpperCase() + '_COEF'], t);
    const earth = evaluateVSOP87A(compact.EARTH_COEF, t);
    return separation(target.map((x, i) => x - earth[i]), reference);
  });
  record(name, date(samples[0][0]), date(samples[samples.length - 1][0]), errors);
}

for (const [name, samples] of Object.entries(planets.bodies)) {
  const target = adaptLegacyPlanet(new Orb[name]());
  const errors = samples.map(([jd, ra, dec]) => {
    const state = geocentricState(target, AstroInstant.fromDate(date(jd)), corrections);
    return separation(state.r, direction(ra * DEG, dec * DEG));
  });
  record(name, date(samples[0][0]), date(samples[samples.length - 1][0]), errors);
}

const site = createObserver({
  latitude: tokyo.site.latitudeDeg * DEG,
  longitude: tokyo.site.longitudeDeg * DEG,
  height: tokyo.site.altitudeKm
});
for (const [name, target] of [['Sun', sunEpv00], ['Moon', adaptLegacyMoon(new Orb.Luna())]]) {
  const samples = tokyo.bodies[name.toLowerCase()];
  const errors = samples.map(({ utc, azDeg, elDeg }) => {
    const result = site.observe(target, AstroInstant.fromISO(utc), corrections);
    return separation(direction(result.azimuth, result.elevation), direction(azDeg * DEG, elDeg * DEG));
  });
  record(name, new Date(samples[0].utc), new Date(samples[samples.length - 1].utc), errors);
}

const japanese = {
  Mercury: '水星', Venus: '金星', Mars: '火星', Jupiter: '木星', Saturn: '土星',
  Uranus: '天王星', Neptune: '海王星', Sun: '太陽', Moon: '月'
};
for (const file of ['readme.md', 'usage.en.md', 'usage.ja.md']) {
  const markdown = read('../../' + file);
  const expected = file === 'readme.md' ? rows.slice(0, 3) : rows;
  for (const { body, row } of expected) {
    const name = file === 'usage.ja.md' ? japanese[body] : body;
    assert.ok(markdown.includes('| ' + name + ' | ' + row + ' |'), file + ': ' + name + ' ' + row);
  }
}
