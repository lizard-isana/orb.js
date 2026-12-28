import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEG, norm } from '@lizard-isana/orb/frames';
import { createStateInterpolator } from '@lizard-isana/orb/interpolation';
import { earthEpv00 } from '@lizard-isana/orb/models/earth-epv00';
import { createObserver, C_KM_PER_SECOND } from '@lizard-isana/orb/observer';
import { AstroInstant } from '@lizard-isana/orb/time';
import { solveLightTime } from '../../src/observer/corrections.js';

const { cases } = JSON.parse(readFileSync(new URL('../fixtures/horizons-light-time.json', import.meta.url)));
const start = AstroInstant.fromISO('2026-12-28T00:00:00Z', { dut1: 0 });
const site = createObserver({ latitude: -23 * DEG, longitude: -67.75 * DEG, height: 5 });
const options = {
  center: 'sun', frame: 'equatorial-j2000', units: 'KM-S', timeScale: 'tt', maxGapSeconds: 3600
};
const failure = { name: 'RangeError', message: 'observer: light-time iteration did not converge' };
const absolute = t => t.jd('tt');
function relative(t, origin = 2451545) {
  const [whole, fraction] = t.jd2parts('tt');
  return (whole - origin) + fraction;
}

function replay(sample, day) {
  const reception = AstroInstant.fromISO(sample.receptionUTC, { dut1: 0 });
  const earth = earthEpv00.state(reception).r;
  const rows = sample.rows.map(([hour, r, v]) => ({ jd: day(start.addSeconds(hour * 3600)), r, v }));
  const at = createStateInterpolator(rows, options);
  const queries = [], delays = [];
  const body = {
    state(t) {
      const jd = day(t);
      const { center, frame, r, v } = at(jd);
      // Reconstruct the geometric delay before aberration, with Earth at reception.
      queries.push(jd);
      delays.push(norm(r.map((x, i) => x - earth[i])) / C_KM_PER_SECOND);
      return { t, center, frame, r, v };
    }
  };

  let result;
  try {
    result = site.observe(body, reception, { lightTime: true, aberration: true });
  } catch (error) {
    if (day !== absolute) throw error;
    assert.ok(error instanceof RangeError);
    assert.equal(error.message, failure.message);
    // A future solver may converge. Until then accept only the observed two-cycle.
    const [a, b, c, d] = queries.slice(-4);
    assert.ok(a !== b && a === c && b === d);
    const residualNs = Math.abs(delays.at(-1) - delays.at(-2)) * 1e9;
    assert.ok(residualNs > 1 && residualNs < 2);
    console.log(sample.target, 'absolute JD cycle', queries.length - 1, 'iterations,',
      residualNs.toFixed(3), 'ns residual');
    return;
  }
  // Regression tolerance in degrees for these two epochs only.
  assert.ok(Math.abs(result.azimuth / DEG - sample.azimuthDeg) < 1e-7);
  assert.ok(Math.abs(result.elevation / DEG - sample.elevationDeg) < 1e-7);
}

for (const sample of cases) {
  replay(sample, relative);
  replay(sample, absolute);
}

// An unbounded delay must still fail even if small rounding cycles are later handled.
const position = seconds => [seconds * C_KM_PER_SECOND, 0, 0];
assert.throws(() => solveLightTime(position(1), delay => position(2 * delay)), failure);

// Probe all 50 hourly intervals independently of spacecraft motion.
function checkGrid(origin, padding = 0) {
  const rows = Array.from({ length: 51 }, (_, i) => ({
    jd: relative(start.addSeconds((i - 26) * 3600), origin),
    r: [1, 0, 0], v: [0, 0, 0]
  }));
  const at = createStateInterpolator(rows, { ...options, maxGapSeconds: 3600 + padding });
  let blocked = 0;
  for (let i = 1; i < rows.length; i++) {
    const mid = (rows[i - 1].jd + rows[i].jd) / 2;
    try {
      assert.equal(at(mid).r[0], 1);
    } catch (error) {
      if (!(error instanceof RangeError && error.message === 'jd inside declared gap')) throw error;
      blocked++;
    }
  }
  return blocked;
}
assert.equal(checkGrid(2451545), 0);
// Characterize the current boundary without requiring false positives forever.
const blocked = checkGrid(2461402);
assert.ok(blocked <= 4);
assert.equal(checkGrid(2461402, 1e-9), 0);
console.log('Hourly boundaries flagged at local origin:', blocked, 'of 50');
