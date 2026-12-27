// Node example for @lizard-isana/orb 3.2. See stars/LICENSE.md for HYG credit.
import {readFileSync} from 'node:fs';
import {AstroInstant} from '@lizard-isana/orb/time';
import {DEG, HOUR, matMul, matVec, transformationMatrix} from '@lizard-isana/orb/frames';
import {enuMatrix, enuToHorizontal} from '@lizard-isana/orb/geodesy';

function read(path) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
}

const stars = read('stars/short.json');
const names = read('stars/names.ja.json');
const figures = read('constellations/lines.json');

const time = AstroInstant.fromISO('2026-01-15T12:00:00Z');
const site = {latitude: 35.68 * DEG, longitude: 139.76 * DEG, height: 0};
const rotation = matMul(enuMatrix(site), transformationMatrix('equatorial-j2000', 'ecef', time));

// Fixed J2000 directions. This example omits proper motion and refraction.
function project(star) {
  const ra = star.ra * HOUR, dec = star.dec * DEG;
  const v = [Math.cos(ra) * Math.cos(dec), Math.sin(ra) * Math.cos(dec), Math.sin(dec)];
  const {azimuth, elevation} = enuToHorizontal(matVec(rotation, v));
  return {
    hip: star.hip,
    label: names[star.hip] ?? star.proper ?? `HIP ${star.hip}`,
    azimuthDeg: azimuth / DEG,
    elevationDeg: elevation / DEG
  };
}

// Join by HIP, keeping faint endpoints out of the star count.
const points = new Map(stars.map(s => [s.hip, project(s)]));
const lines = figures.Ori.lines.map(([a, b]) => [points.get(a), points.get(b)]);
console.log('Polaris', points.get(11767));
const visible = stars.filter(s => s.mag < 5 && points.get(s.hip).elevationDeg > 0);
console.log('Stars brighter than magnitude 5 above horizon', visible.length);
console.log(figures.Ori.ja, 'first segment', lines[0]);
