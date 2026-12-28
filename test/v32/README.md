# Offline 3.2 regression data

`npm test` uses local files. To reproduce the original large trials,
set `ORBGRAPH` to a local clone (default `../orbgraph`) containing commit
`9b5fa61704c18677631d4ff20431505bcae819f8`. No checkout change or network
request is required. `node test/v32/horizons.mjs` regenerates the two small
Mars files. `npm run test:orbgraph` reads the original large tables at
that exact revision with `git show` and prints the source hashes.

- `phobos.json` contains all eight elements and 25 independent vectors from
  the two Phobos samples under OrbGraph test/fixtures. For `mars-moons.json`
  take every tenth daily row starting at index zero of both 2026–2031 tables.
  The sparse test fits 110 observations and checks the remaining 85.
  The separate daily replay fits 1,095 rows and checks 853 subsequent ones.
  JPL Horizons MAR099 geometric Mars-centered ecliptic J2000 data, JD TDB,
  km, seconds. Use the GM in each original header. Angles are converted
  from degrees to radians. Catalog poles from OrbGraph's Mars catalog are
  rotated from equatorial to ecliptic J2000 with obliquity 84381.448 arcsec.
- MMX and BepiColombo geometric heliocentric vectors are in the same frame
  and units. Keep each sixth record of the selected ten-minute files.
  These reconstruction trials intentionally span rapid changes. In a
  consumer, split known maneuvers into distinct intervals.
- `de441.json` contains rows `[JDTDB, x, y, z]` selected from the CSV output of
  [JPL Horizons](https://ssd.jpl.nasa.gov/api/horizons.api). Each hash covers
  the original API result text, including generation metadata. To regenerate,
  request `format=json` with the settings below. Retain columns 0 and 2–4
  between the SOE and EOE markers. Record any changes of source ephemeris.
  These are geometric geocentric directions. Evaluate at the same TDB
  arguments without date conversion, light time or aberration.

```text
CENTER=500@399  EPHEM_TYPE=VECTORS  TIME_TYPE=TDB  VEC_TABLE=1
OUT_UNITS=AU-D  CSV_FORMAT=YES  REF_PLANE=ECLIPTIC  VEC_CORR=NONE
COMMAND=4       START_TIME=2000-01-01  STOP_TIME=2026-12-31  STEP_SIZE=1 mo
COMMAND=1 or 5  START_TIME=1990-01-17  STOP_TIME=2040-01-17  STEP_SIZE=3 mo
```

`node test/v32/vsop.mjs --baseline` reproduces the historical metrics from
the local v3.1.3 tag. Only regeneration needs Git history. Full VSOP87A
comparisons and DE441 residuals measure different effects. The separate
`test/fixtures/vsop32-regression.json` pins the new Mars observer outputs
at the original Tokyo dates. The original PR 35 and Horizons data remain
unchanged. Tests still apply the independent Horizons thresholds.

## Published direction tables

Run `node test/v32/accuracy.mjs` after building. It checks the rounded values
in both usage guides and the README. Use the same rows for the manual's
accuracy-provenance pages. The geometric samples above use TDB directly.
For apparent equatorial and local horizontal directions, see the query
settings in `../fixtures/horizons-planets-apparent.json` and
`../fixtures/horizons-topocentric-tokyo-2026-07-18.json`. Both use UTC input,
light time and annual aberration without refraction. Compute the angle
between unit vectors as twice the arcsine of half the chord length. Take
the unweighted RMS and maximum per body and geometry before rounding.

## Informational timings

Run from the repository root with a current build. The first command uses
only the small checked-in samples. The second reads the pinned OrbGraph
revision as above. The last isolates one operation for CPU profiling.

```sh
node tools/bench-v32.mjs
node tools/bench-v32.mjs --orbgraph
mkdir -p log
node --cpu-prof --cpu-prof-dir=log tools/bench-v32.mjs --orbgraph --case=seven.full.both --ms=300
```

Each row reports median, minimum and maximum **batch average** in µs for
seven timed runs after warm-up. `--ms` sets the minimum time per run.
Use a fresh process and the same case order for comparisons. The seven
planet cases call `radec` at one shared date per iteration. Both tables
use the named precision. `afterFull` repeats the compact cases after
evaluating full data. Selecting one case changes the JIT warm-up history.

Setup includes the first query. Subsequent queries use interval midpoints.
Fits use 110 sampled rows locally or 1,095 daily rows with OrbGraph.
Marker and line cases reuse a JSON-round-tripped model. Each line evaluates
one marker and a complete ellipse including the repeated endpoint. It
consumes coordinates without building a rendering buffer. Measurements
exclude file access, rendering and network time. Keep timing out of CI gates.
