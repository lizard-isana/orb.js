// Optional offline integration check. Use the two independently rounded
// exports of the same illustrative orbit, not a real flight ephemeris.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { AstroInstant } from '@lizard-isana/orb/time';
import { createRotatingFrame, makeState, norm, scale, sub } from '@lizard-isana/orb/frames';

const revision = '39f7570c5a68811c3b23728a8562403ac19edcef';
function samples(id) {
  const path = 'presets/data/lunarlink-' + id + '.json';
  return JSON.parse(execFileSync('git', ['-C', process.env.ORBGRAPH || '../orbgraph',
    'show', revision + ':' + path], { encoding: 'utf8' })).samples;
}
const pair = samples('pair');
const inertial = samples('cycler');
assert.equal(pair.length, 629);
assert.equal(pair.length, inertial.length);
const start = AstroInstant.fromISO(inertial[0].epoch);
const distance = 384400;
const rate = Math.sqrt(403503.24 / distance ** 3);
const tilt = 28.5 * Math.PI / 180;
const base = { center: 'earth', frame: 'equatorial-j2000' };
const moon = {
  state(t) {
    const angle = t.differenceSeconds(start) * rate - 105 * Math.PI / 180;
    const x = Math.cos(angle), y = Math.sin(angle);
    const rotate = (a, b) => [a, b * Math.cos(tilt), b * Math.sin(tilt)];
    return makeState({
      ...base, t, r: scale(rotate(x, y), distance), v: scale(rotate(-y, x), distance * rate)
    });
  }
};
const xyz = p => [p.x, p.y, p.z];
for (const normalizeDistance of [false, true]) {
  const frame = createRotatingFrame({ origin: 'earth', reference: moon, normalizeDistance });
  let forward = 0, inverse = 0;
  const unit = normalizeDistance ? distance : 1;
  for (const [i, p] of pair.entries()) {
    const t = AstroInstant.fromISO(inertial[i].epoch);
    assert.equal(t.toDate() - start.toDate(), p.t_ms);
    const state = makeState({ ...base, t, r: xyz(inertial[i]) });
    const local = { t, r: scale(xyz(p), distance / unit) };
    forward = Math.max(forward, unit * norm(sub(frame.transform(state).r, local.r)));
    inverse = Math.max(inverse, norm(sub(frame.inverseTransform(local).r, state.r)));
  }
  console.log({ normalizeDistance, points: pair.length, maxForwardKm: forward, maxInverseKm: inverse });
  assert.ok(forward < 1e-6 && inverse < 1e-6);
}
