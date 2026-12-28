// Run with node supplement/sky-and-iss.mjs. See stars/LICENSE.md for HYG credit.
import {readFileSync} from 'node:fs';
import {AstroInstant} from '@lizard-isana/orb/time';
import {DEG, HOUR, cross, dot, matMul, matVec, norm, normalize,
        transform, transformationMatrix} from '@lizard-isana/orb/frames';
import {enuMatrix, enuToHorizontal} from '@lizard-isana/orb/geodesy';
import {createSatellite} from '@lizard-isana/orb/sgp4';

// Fixed historical example from test/fixtures/orb-v3-iss-passes-tokyo-2020.json.
// Embed both lines so the standalone supplement needs no test files or network.
const iss = createSatellite({
  line1: '1 25544U 98067A   20014.52632156  .00016717  00000-0  10270-3 0  9015',
  line2: '2 25544  51.6423  33.7380 0004871 130.9389 229.2183 15.49556564  8038'
}, {validateChecksum: true});
const time = AstroInstant.fromISO('2020-01-14T11:16:02.750Z', {dut1: 0});
const site = {latitude: 35.658 * DEG, longitude: 139.741 * DEG, height: 0.025};

// A fixed J2000 direction needs only rotation. Reuse this matrix for all stars.
const stars = JSON.parse(readFileSync(new URL('stars/short.json', import.meta.url), 'utf8'));
const rigel = stars.find(star => star.hip === 24436);
const ra = rigel.ra * HOUR, dec = rigel.dec * DEG;
const rotation = matMul(enuMatrix(site), transformationMatrix('equatorial-j2000', 'ecef', time));
const starENU = matVec(rotation, [
  Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)
]);

// For a nearby satellite, subtract the observer position before normalizing.
// transform does the subtraction. Keep the same vector for antenna pointing.
const relativeKm = transform(iss.state(time), {frame: 'enu', observer: site}).r;
const {azimuth, elevation} = enuToHorizontal(relativeKm);
const issENU = normalize(relativeKm);
const separation = Math.atan2(norm(cross(starENU, issENU)), dot(starENU, issENU));

// Scene convention: X east, Y up, Z north. Change this mapping for other axes.
const scene = ([east, north, up]) => [east, up, north];
console.log(JSON.stringify({
  rigelXYZ: scene(starENU), issXYZ: scene(issENU),
  azimuthDeg: azimuth / DEG, elevationDeg: elevation / DEG,
  separationDeg: separation / DEG
}, null, 2));
