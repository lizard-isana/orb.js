import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const revision = '9b5fa61704c18677631d4ff20431505bcae819f8';
const rad = Math.PI / 180;
export function read(path) {
  const text = execFileSync(
    'git',
    ['-C', process.env.ORBGRAPH || '../orbgraph', 'show', revision + ':' + path],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }
  );
  if (!/KM-S/.test(text) || !/Ecliptic of J2000/.test(text)) throw new Error(path);
  const mu = Number(text.match(/Keplerian GM\s*:\s*(\S+)/)?.[1]);
  const samples = text
    .split('$$SOE')[1]
    .split('$$EOE')[0]
    .trim()
    .split(/\n(?=24\d{5}\.)/)
    .map((s) => {
      if (!s.includes('TDB')) throw new Error('expected TDB');
      const e = Object.fromEntries([...s.matchAll(/\b(\w+)\s*=\s*([-+.\dE]+)/g)].map((m) => [m[1], +m[2]]));
      const jd = parseFloat(s);
      return e.EC === undefined
        ? { jd, r: [e.X, e.Y, e.Z], v: [e.VX, e.VY, e.VZ] }
        : {
            jd,
            semiMajorAxis: e.A,
            eccentricity: e.EC,
            inclination: e.IN * rad,
            raan: e.OM * rad,
            argumentOfPeriapsis: e.W * rad,
            trueAnomaly: e.TA * rad,
            meanMotion: e.N * rad,
            periapsisJD: e.Tp
          };
    });
  return { path, hash: createHash('sha256').update(text).digest('hex'), samples, mu };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const input = read('test/fixtures/horizons_phobos_elements_sample.txt');
  const vectors = read('test/fixtures/horizons_phobos_vectors_reference.txt');
  const fixture = {
    revision,
    source: 'JPL Horizons MAR099, Phobos relative to Mars, ecliptic J2000, TDB, KM-S, radians',
    hashes: [input.hash, vectors.hash],
    mu: input.mu,
    samples: input.samples,
    reference: vectors.samples
  };
  writeFileSync(new URL('./phobos.json', import.meta.url), JSON.stringify(fixture, null, 2) + '\n');
  const keys = [
    'jd',
    'semiMajorAxis',
    'eccentricity',
    'inclination',
    'raan',
    'argumentOfPeriapsis',
    'trueAnomaly',
    'meanMotion'
  ];
  const moons = { revision, keys, source: 'Horizons MAR099, Mars center, J2000 ecliptic, TDB, KM-S, rad' };
  for (const body of ['phobos', 'deimos']) {
    const { hash, mu, samples } = read('presets/data/' + body + '_20260901-20311231_1d.txt');
    moons[body] = {
      hash,
      mu,
      rows: samples.filter((s, k) => k % 10 === 0).map((s) => keys.map((key) => s[key]))
    };
  }
  writeFileSync(
    new URL('./mars-moons.json', import.meta.url),
    JSON.stringify(moons).replaceAll('],[', '],\n[') + '\n'
  );
}
