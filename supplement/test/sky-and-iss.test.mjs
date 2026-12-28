import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

test('Rigel and ISS scene directions agree with pointing and separation', () => {
  const script = fileURLToPath(new URL('../sky-and-iss.mjs', import.meta.url));
  const result = JSON.parse(execFileSync(process.execPath, [script], {encoding: 'utf8'}));
  const {rigelXYZ, issXYZ, azimuthDeg, elevationDeg, separationDeg} = result;
  const degrees = 180 / Math.PI;
  const [east, up, north] = issXYZ;
  for (const direction of [rigelXYZ, issXYZ]) {
    assert.ok(Math.abs(Math.hypot(...direction) - 1) < 1e-12);
  }
  assert.ok(Math.abs(Math.atan2(east, north) * degrees - azimuthDeg) < 1e-9);
  assert.ok(Math.abs(Math.asin(up) * degrees - elevationDeg) < 1e-9);
  const chord = Math.hypot(...rigelXYZ.map((v, i) => v - issXYZ[i]));
  assert.ok(Math.abs(2 * Math.asin(chord / 2) * degrees - separationDeg) < 1e-9);
  assert.ok(Math.abs(separationDeg - 0.163928) < 1e-6);
});
