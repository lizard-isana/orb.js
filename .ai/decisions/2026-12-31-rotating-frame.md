# Rotating coordinates for a pair of bodies

2026-12-31 · v3 development, following bad6432. Companion to the relative
states work in the [3.3 plan](../plans/2026-12-28-v3.3-roadmap.md).

## Decision

Expose `createRotatingFrame({ origin, reference, normalizeDistance })` from
`/frames`. A frame describes a pair of bodies over time. Its `at(t)` result
holds the axes and separation for a single instant so a caller can reuse
them across many targets. The library keeps no cross-epoch cache.
The existing `transform` graph and the package root stay unchanged.

Use "rotating" in the public name. "Synodic" is conventional in three-body
dynamics but is also used for periods. The method applies to nonperiodic
geometric states too. Coordinate generation and trajectory integration
remain independent.

The returned position retains its frame instance, source axes, center and
unit. A bare string in the static graph cannot identify the reference body,
and a dimensionless position would violate the km contract of `makeState`.
For an independent sample use `{ t, r }` and the intended frame explicitly.
The inverse then returns an origin-centered equatorial J2000 position.
Only the two explicitly supplied bodies and their centers are resolved.
Arbitrary chains of origins remain a separate composition problem.

Both directions return `v: null`. A general velocity transform needs the
time derivative of the triad (including plane changes) and, for fixed
separation, the scale derivative. Relative velocity defines the plane but
does not determine all these derivatives. For position-only ephemerides,
use a centered chord in a common inertial frame. Its default half-step is
30 seconds. Short arcs and rapidly changing motion may require a different
step. Missing samples propagate errors rather than inventing endpoint states.

## Verification

- `npm test` includes the analytic and adapter cases in `test/v33/rotating.mjs`
  and executes both usage examples against the packed module. The batch
  case projects 605 targets with one pair of provider calls.
- `npm run test:orbgraph` runs the existing mission checks.
  `node test/v33/replay-rotating.mjs` additionally reads the paired Lunarlink
  tables from OrbGraph 39f7570 via git (default ../orbgraph, override ORBGRAPH).
  At 629 epochs both scales and both directions agreed within 0.84 mm in
  length units. This checks two rounded exports of the same circular model.
  It does not assess prediction accuracy or a real spacecraft.
- A separate local Rollup consumer ran Sun–Earth and Earth–Moon forward and
  inverse checks in headless WebKit and Chromium. The default dist files
  matched a fresh build byte for byte.
