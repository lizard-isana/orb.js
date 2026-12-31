import assert from 'assert';
import childProcess from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PACKAGE_NAME = '@lizard-isana/orb';
const DOCS = [
  'readme.md',
  'usage.en.md',
  'usage.ja.md',
  'migration-v2-to-v3.1.en.md',
  'migration-v2-to-v3.1.ja.md'
];
const SUBPATHS = [
  '/compatibility',
  '/time',
  '/frames',
  '/geodesy',
  '/vocab',
  '/kepler',
  '/interpolation',
  '/mean-elements',
  '/mean-elements/fit',
  '/models/earth-epv00',
  '/observer',
  '/events',
  '/sgp4'
];
const tests = [];

function test(name, run) {
  tests.push({ name, run });
}

function runNode(consumer, args) {
  const result = childProcess.spawnSync(process.execPath, args, {
    cwd: consumer,
    encoding: 'utf8'
  });
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  return result.stdout.trim();
}

function checkLocalLinks(root) {
  for (const filename of DOCS) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    const links = source.matchAll(/\[[^\]]*\]\(([^)]+)\)/g);
    for (const [, target] of links) {
      if (/^(?:https?:|mailto:|#)/.test(target)) continue;
      const pathname = target.split('#')[0];
      assert.ok(
        fs.existsSync(path.resolve(root, path.dirname(filename), pathname)),
        `${filename}: missing local link ${target}`
      );
    }
  }
}

test('public Markdown links resolve locally', () => {
  checkLocalLinks(ROOT);
});

test('public guides and CDN examples agree on the stable baseline', () => {
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
  assert.strictEqual(lock.version, version);
  assert.strictEqual(lock.packages[''].version, version);
  for (const filename of DOCS) {
    const source = fs.readFileSync(path.join(ROOT, filename), 'utf8');
    const pins = Array.from(source.matchAll(/unpkg\.com\/@lizard-isana\/orb@([^/]+)\/dist\//g), m => m[1]);
    assert.ok(pins.length && pins.every(pin => pin === version), filename + ': check CDN versions');
    if (filename.startsWith('migration-')) continue;
    assert.strictEqual(source.match(/^# orb\.js v(\S+)/)?.[1], version, filename);
    assert.doesNotMatch(source, /3\.2 (?:development )?(?:preview|プレビュー)/i);
    const sections = source.split(/^## 3\.3 (?:preview|プレビュー)$/m);
    assert.strictEqual(sections.length, 2, filename + ': missing 3.3 preview');
    assert.ok(!sections[0].includes('createRotatingFrame'), filename);
    assert.ok(sections[1].split('\n## ')[0].includes('createRotatingFrame'), filename);
  }
});

test('English and Japanese guides publish the same structured surface', () => {
  const english = fs.readFileSync(path.join(ROOT, 'usage.en.md'), 'utf8');
  const japanese = fs.readFileSync(path.join(ROOT, 'usage.ja.md'), 'utf8');
  assert.ok(english.includes('const other = instant.addSeconds(30);'));
  assert.ok(japanese.includes('const other = instant.addSeconds(30);'));
  for (const subpath of SUBPATHS) {
    assert.ok(english.includes(`@lizard-isana/orb${subpath}`), `English guide omits ${subpath}`);
    assert.ok(japanese.includes(`@lizard-isana/orb${subpath}`), `Japanese guide omits ${subpath}`);
  }
  for (const token of [
    'AstroInstant',
    'createRotatingFrame',
    'OrbCompatibility',
    'syntaxChecked',
    'Temporal.Instant',
    '15.4',
    "frameModel: 'iau2006-2000b'",
    'lightTime: false',
    'aberration: false',
    'refraction: false',
    'meta: false',
    'WGS-72',
    'WGS-84',
    'B*',
    'not-computed',
    'differenceTtSeconds',
    'CelesTrak GP JSON',
    'maxIterations'
  ]) {
    assert.ok(english.includes(token), `English guide omits ${token}`);
    assert.ok(japanese.includes(token), `Japanese guide omits ${token}`);
  }
});

test('package metadata records the approved browser baseline', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.deepStrictEqual(manifest.browserslist, [
    'Chrome >= 92',
    'Edge >= 92',
    'Firefox >= 90',
    'Safari >= 15.4',
    'iOS >= 15.4',
    'and_chr >= 92',
    'and_ff >= 90'
  ]);
});

test('v2 migration guides preserve the staged migration contract', () => {
  for (const filename of ['migration-v2-to-v3.1.en.md', 'migration-v2-to-v3.1.ja.md']) {
    const source = fs.readFileSync(path.join(ROOT, filename), 'utf8');
    assert.ok(source.includes('v2.4.1'));
    assert.ok(source.includes("require('@lizard-isana/orb')"));
    assert.ok(source.includes('@lizard-isana/orb/observer'));
    assert.ok(source.includes('NutationAndObliquity'));
    assert.ok(source.includes('validateChecksum'));
  }
});

test('documented examples execute against the exact tarball', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'orb-docs-test-'));
  const npmCache = path.join(temporary, 'npm-cache');
  const npmEnvironment = {
    ...process.env,
    NPM_CONFIG_CACHE: npmCache,
    npm_config_cache: npmCache
  };

  try {
    const packed = JSON.parse(childProcess.execFileSync(
      'npm',
      ['pack', '--json', '--pack-destination', temporary],
      { cwd: ROOT, encoding: 'utf8', env: npmEnvironment }
    ))[0];
    const files = new Set(packed.files.map(({ path: filename }) => filename));
    for (const filename of DOCS) assert.ok(files.has(filename), `${filename} is absent from tarball`);
    assert.ok(!Array.from(files).some(file => file.startsWith('supplement/')));

    const consumer = path.join(temporary, 'consumer');
    fs.mkdirSync(consumer);
    fs.writeFileSync(
      path.join(consumer, 'package.json'),
      JSON.stringify({ private: true, type: 'module' })
    );
    childProcess.execFileSync(
      'npm',
      ['install', path.join(temporary, packed.filename), '--ignore-scripts', '--no-audit', '--no-fund'],
      { cwd: consumer, encoding: 'utf8', env: npmEnvironment }
    );
    checkLocalLinks(path.join(consumer, 'node_modules', PACKAGE_NAME));

    assert.strictEqual(runNode(consumer, ['-e', `
      const Orb = require('${PACKAGE_NAME}');
      const date = new Date('2026-07-18T12:00:00Z');
      const mars = new Orb.Mars().radec(date);
      const moon = new Orb.Observation({
        observer: { latitude: 35.658, longitude: 139.741, altitude: 0.025 },
        target: new Orb.Luna()
      }).azel(date);
      if (!Number.isFinite(mars.ra) || !Number.isFinite(moon.elevation)) throw new Error('legacy example failed');
      console.log('legacy-ok');
    `]), 'legacy-ok');

    for (const language of ['en', 'ja']) {
      const guide = fs.readFileSync(path.join(ROOT, 'usage.' + language + '.md'), 'utf8');
      const planet = guide.match(/```js\n([^`]*new Orb\.Mars\(\{ lightTime: true, aberration: true \}\)[^`]*)\n```/);
      assert.ok(planet, 'Missing apparent planet example');
      const values = runNode(consumer, ['--input-type=module', '-e', planet[1]]).split(/\s+/).map(Number);
      assert.equal(values.length, 5);
      assert.ok(values.every(Number.isFinite));
      assert.ok(Math.abs(values[4] - (-31.868170692)) < 1 / 3600);
      const example = guide.split('## 3.2 ')[1].match(/```js\n([\s\S]+?)\n```/);
      assert.ok(example, 'Missing 3.2 example');
      const output = runNode(consumer, ['--input-type=module', '-e', example[1]]);
      assert.match(output, /361$/);
    }

    assert.strictEqual(runNode(consumer, ['--input-type=module', '-e', `
      import { AstroInstant } from '${PACKAGE_NAME}/time';
      import { checkCompatibility } from '${PACKAGE_NAME}/compatibility';
      import { createObserver, OBSERVER_DEFAULTS } from '${PACKAGE_NAME}/observer';
      import { sunEpv00 } from '${PACKAGE_NAME}/models/earth-epv00';
      import { HORIZON_CONSTANTS, riseSetTransit } from '${PACKAGE_NAME}/events';
      const instant = AstroInstant.fromISO('2026-07-18T12:00:00Z');
      if (!checkCompatibility().supported) throw new Error('compatibility example failed');
      const other = instant.addSeconds(30);
      if (other.differenceSeconds(instant) !== 30 || !Number.isFinite(other.differenceTtSeconds(instant))) {
        throw new Error('documented time example failed');
      }
      const leap = AstroInstant.fromISO('2016-12-31T23:59:59Z');
      if (leap.addSeconds(1).differenceSeconds(leap) !== 1) throw new Error('time arithmetic failed');
      const site = createObserver({
        latitude: 35.658 * Math.PI / 180,
        longitude: 139.741 * Math.PI / 180,
        height: 0.025
      });
      const geometric = site.observe(sunEpv00, instant);
      const corrected = site.observe(sunEpv00, instant, {
        lightTime: true,
        aberration: true,
        refraction: { pressure: 1010, temperature: 10 },
        meta: true
      });
      const events = riseSetTransit(
        site,
        sunEpv00,
        AstroInstant.fromISO('2026-07-17T15:00:00Z'),
        AstroInstant.fromISO('2026-07-18T15:00:00Z'),
        { semidiameter: HORIZON_CONSTANTS.meanSolarSemidiameter }
      );
      if (!Number.isFinite(geometric.azimuth) || !corrected.meta || events.length !== 3) {
        throw new Error('observer/event example failed');
      }
      if (OBSERVER_DEFAULTS.lightTime !== false || OBSERVER_DEFAULTS.refraction !== false) {
        throw new Error('documented observer defaults changed');
      }
      console.log('observer-ok');
    `]), 'observer-ok');

    for (const lang of ['en', 'ja']) {
      const guide = fs.readFileSync(path.join(ROOT, 'usage.' + lang + '.md'), 'utf8');
      const example = guide.split('```js\n').find(block => block.startsWith('import { createRotatingFrame }'));
      assert.ok(example, 'missing rotating frame example');
      const output = runNode(consumer, ['--input-type=module', '-e', example.split('```')[0] + `
        import { norm, sub, scale } from '${PACKAGE_NAME}/frames';
        import { FRAMES } from '${PACKAGE_NAME}/vocab';
        if (!FRAMES.includes('rotating') ||
            norm(sub(position.r, [1, 0, 0])) > 1e-12 ||
            norm(sub(restored.r, earth.state(instant).r)) > 1e-6 ||
            norm(sub(midpoint.r, scale(restored.r, 0.5))) > 1e-6) {
          throw new Error('rotating frame example failed');
        }
        console.log('rotating-ok');
      `]);
      assert.match(output, /rotating-ok$/);
    }

    assert.strictEqual(runNode(consumer, ['--input-type=module', '-e', `
      import { AstroInstant } from '${PACKAGE_NAME}/time';
      import { makeState, transform } from '${PACKAGE_NAME}/frames';
      import { geodeticToEcef } from '${PACKAGE_NAME}/geodesy';
      import { GM, propagateKepler, propagateTwoBody } from '${PACKAGE_NAME}/kepler';
      import { isFrame } from '${PACKAGE_NAME}/vocab';
      const instant = AstroInstant.fromISO('2026-07-18T12:00:00Z');
      const state = makeState({t: instant, frame: 'equatorial-j2000', center: 'earth', r: [7000,0,0], v: [0,7.5,1]});
      const ofDate = transform(state, {frame: 'equatorial-of-date'});
      if (propagateTwoBody !== propagateKepler) throw new Error("alias mismatch");
      const next = propagateKepler([7000,0,0], [0,7.5,1], 600, GM.earth);
      if (ofDate.frame !== 'equatorial-of-date' || next.r.length !== 3 || !isFrame('teme')) throw new Error('core example failed');
      if (geodeticToEcef({latitude: 0, longitude: 0})[0] !== 6378.137) throw new Error('geodesy example failed');
      console.log('core-ok');
    `]), 'core-ok');

    assert.strictEqual(runNode(consumer, ['--input-type=module', '-e', `
      import { AstroInstant } from '${PACKAGE_NAME}/time';
      import { createSatellite } from '${PACKAGE_NAME}/sgp4';
      const satellite = createSatellite({
        line1: '1 25544U 98067A   20014.52632156  .00016717  00000-0  10270-3 0  9015',
        line2: '2 25544  51.6423  33.7380 0004871 130.9389 229.2183 15.49556564  8038'
      });
      const instant = AstroInstant.fromISO('2020-01-14T12:37:54Z');
      if (satellite.state(instant).frame !== 'teme' || satellite.geodetic(instant).frame !== 'geodetic-wgs84') {
        throw new Error('SGP4 example failed');
      }
      console.log('sgp4-ok');
    `]), 'sgp4-ok');

    assert.strictEqual(runNode(consumer, ['--input-type=module', '-e', `
      import * as Orb from '${PACKAGE_NAME}';
      import { MARS_FULL_COEF } from '${PACKAGE_NAME}/vsop87a/mars';
      Orb.registerVSOP87A('Mars', MARS_FULL_COEF);
      const position = new Orb.Mars({vsop87a: 'full'}).xyz(new Date('2026-07-18T12:00:00Z'));
      if (!Number.isFinite(position.x)) throw new Error('full VSOP example failed');
      console.log('vsop-ok');
    `]), 'vsop-ok');

    const umdPath = path.join(
      consumer,
      'node_modules',
      '@lizard-isana',
      'orb',
      'dist',
      'orb.js'
    );
    const context = {};
    vm.runInNewContext(fs.readFileSync(umdPath, 'utf8'), context, { filename: umdPath });
    assert.strictEqual(typeof context.Orb.Luna, 'function');
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});

let failures = 0;
for (const { name, run } of tests) {
  try {
    await run();
    console.log(`ok - M7 docs ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`NG - M7 docs ${name}: ${error.stack ?? error.message}`);
  }
}

if (failures > 0) {
  console.error(`${failures} of ${tests.length} M7 documentation test(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all M7 documentation tests passed');
}
