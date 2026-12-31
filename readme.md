# orb.js v3.2

[![CI](https://github.com/lizard-isana/orb.js/actions/workflows/ci.yml/badge.svg)](https://github.com/lizard-isana/orb.js/actions/workflows/ci.yml)

Astronomical calculations for JavaScript: Sun, Moon and planet positions,
Keplerian propagation, SGP4/TLE and OMM satellites, observer coordinates, and
event searches. orb.js has no runtime dependencies and provides CommonJS, ES
module, and browser UMD builds.

> **Using orb.js v2?** v3.2 keeps the familiar synchronous `Orb.*` call shapes,
> but the package name, distribution files, browser baseline, and some
> numerical semantics have changed. Read the
> [v2 to v3.1 migration guide](migration-v2-to-v3.1.en.md) or
> [日本語版](migration-v2-to-v3.1.ja.md) before upgrading. To remain on v2, pin
> the immutable [`v2.4.1` tag](https://github.com/lizard-isana/orb.js/tree/v2.4.1)
> and use the frozen [`v2` branch](https://github.com/lizard-isana/orb.js/tree/v2).

```sh
npm install @lizard-isana/orb
```

## Changes in 3.2.2

- `Orb.Precession()` preserves small declination offsets near both celestial poles and avoids NaN from rounding. Right ascension at an exact pole remains arbitrary.
- The Module API warns when it ignores `altitude`. Use `height` in km. Omitting it still gives 0 km. The Integrated API continues to use `altitude`.
- For sampled spacecraft states, a single absolute Julian date can still cause light-time iteration to fail. The guides show how to interpolate in TT days from J2000 using two-part dates. Solver tolerances and iteration limits are unchanged.

## Changes in 3.2.1

Planet constructors now read correction flags and VSOP87A table selections
once. Reusing or editing the original options object leaves previously
created planets unchanged. Create a new instance to change the settings.
The [direction accuracy tables](#direction-accuracy) give sample dates
and measured angular errors.

## Changes in 3.2.0

- Use `/interpolation` to interpolate sampled state vectors or osculating
  elements. For a representative orbit of a planetary moon, fit a model
  once with `/mean-elements/fit`, then use `/mean-elements` to propagate
  the marker and draw an ellipse at a single display epoch. Check residuals
  and the fitted interval before reusing a model.
- In `/kepler`, `propagateTwoBody` is the preferred name for
  `propagateKepler`. Both names reference the same function.
- Compact VSOP87A tables select different terms for 1500–2500. Expect
  numerical changes even with default options. Recheck saved position and
  direction baselines. Full tables remain optional. Set `earthVsop87a`
  independently of `vsop87a` to choose the Earth model for a planet.
- For Mercury through Neptune excluding Earth, use options such as
  `new Orb.Mars({ lightTime: true, aberration: true })` for RA/Dec and
  observed directions. Both corrections default to `false` and leave
  heliocentric `xyz()` unchanged.

See [Usage](usage.en.md) or [使い方](usage.ja.md) for runnable examples,
units, limitations and migration from 3.1.3.

## Direction accuracy

Geometric directions from Earth's center, using compact VSOP87A for Earth
and each planet. The errors below are angular separations from JPL Horizons
DE441 in the J2000 ecliptic frame at the sampled TDB epochs.

| Body | Sample dates | Samples | RMS (″) | Max (″) |
|---|---|---:|---:|---:|
| Mercury | 1990-01-17 – 2040-01-17 | 201 | 0.083 | 0.097 |
| Mars | 2000-01-01 – 2026-12-01 | 324 | 0.097 | 0.205 |
| Jupiter | 1990-01-17 – 2040-01-17 | 201 | 0.267 | 0.383 |

The maxima describe these samples only. The 1500–2500 interval used to
select coefficients carries no uniform error guarantee.
See the [accuracy tables](https://lizard-isana.github.io/orb.js-docs/concepts/accuracy-provenance/)
for corrected directions of all seven planets and local Sun and Moon observations.

## Numerical changes in 3.1.3

- Kepler propagation and lunar positions use TT consistently. Convert UTC
  epochs with `Time.jd_tt()`. Cartesian conversion now supports parabolic
  and singular orbits. Supply a periapsis time or an epoch and mean anomaly.
- Observations with distances require explicit distance units. SGP4 throws
  on orbital decay. Legacy Julian dates reject the omitted October 1582
  labels. Fractional day-of-year works in years 1–100.
- J2000 plane conversions agree on mean obliquity. Refraction rejects
  temperatures at or below −273 °C. Maximum searches compare every
  resolved peak and both endpoints within one evaluation budget.

See the [English](usage.en.md) and [Japanese](usage.ja.md) guides for
migration details.

## Numerical corrections in 3.1.2

[PR #35](https://github.com/lizard-isana/orb.js/pull/35) corrects the sign of
the second longitude nutation term (Meeus, chapter 22). Nutation can change
by up to 2.64 arcseconds. This affects apparent sidereal time (including the
legacy `gmst()` alias), apparent positions and horizontal coordinates.
The [lunar coefficients](https://pymeeus.readthedocs.io/en/latest/_modules/pymeeus/Moon.html)
also change lunar distance by up to 20 m and refine new moon timing.
`Orb.Constant.Mars.mass` is now [6.417 × 10²³ kg](https://ssd.jpl.nasa.gov/planets/phys_par.html),
one tenth of the previous value. The gravitational parameter is unchanged.

## Choose an API surface

The package has two complementary API surfaces:

- The package root preserves the main synchronous `Orb.*` call shapes used by
  orb.js v2 and v3.0. It accepts JavaScript `Date` values and traditional
  astronomy units.
- ES-module subpaths provide explicit time scales, frames, centers, units,
  state vectors, observation options, and provenance metadata.

Existing applications can upgrade through the compatible package-root API and
adopt structured subpaths incrementally.

### Compatible package-root API

```js
const Orb = require('@lizard-isana/orb');
const date = new Date('2026-07-18T12:00:00Z');

const mars = new Orb.Mars().radec(date);
const moon = new Orb.Observation({
  observer: { latitude: 35.658, longitude: 139.741, altitude: 0.025 },
  target: new Orb.Luna()
}).azel(date);
```

The root is also available as an ES module:

```js
import * as Orb from '@lizard-isana/orb';
```

### Structured API

For the Sun's geocentric RA/Dec in hours and degrees, use
`new Orb.Sun().radec(date)` (distance in au). For a site on Earth, use
`sunEpv00` with an observer as below. EPV00 has a stated range of 1900–2100.

```js
import { AstroInstant } from '@lizard-isana/orb/time';
import { createObserver } from '@lizard-isana/orb/observer';
import { sunEpv00 } from '@lizard-isana/orb/models/earth-epv00';

const instant = AstroInstant.fromISO('2026-07-18T12:00:00Z');
const tokyo = createObserver({
  latitude: 35.658 * Math.PI / 180,
  longitude: 139.741 * Math.PI / 180,
  height: 0.025
});

const sun = tokyo.observe(sunEpv00, instant);
// angles: radians; range: kilometers
```

Omitting the third argument to `observe` selects IAU 2006/2000B coordinate
transforms and returns a geometric, topocentric observation. Light time, annual
aberration, and atmospheric refraction are enabled only when explicitly
requested.

## Browser

`dist/orb.js` is the complete UMD build and exposes `window.Orb`:

```html
<script src="https://unpkg.com/@lizard-isana/orb@3.2.2/dist/orb.js"></script>
<script>
  const moon = new Orb.Luna().radec(new Date());
</script>
```

Applications that need to warn before loading the main bundle can run the
small classic-script preflight first:

```html
<div id="orb-status"></div>
<script src="https://unpkg.com/@lizard-isana/orb@3.2.2/dist/orb-compat.min.js"></script>
<script>
  var report = OrbCompatibility.checkCompatibility();
  if (!report.supported) {
    document.getElementById('orb-status').textContent = report.message;
  } else {
    var script = document.createElement('script');
    script.src = 'https://unpkg.com/@lizard-isana/orb@3.2.2/dist/orb.js';
    document.head.appendChild(script);
  }
</script>
```

The report checks required runtime built-ins, not JavaScript syntax. It neither
installs polyfills nor displays UI. After the main bundle loads, the same
runtime report is available from `Orb.checkCompatibility()`.

Pin an exact version in production. Optional full VSOP87A coefficient modules
are intentionally kept out of the default UMD bundle.

The supported browser baseline is Chrome and Edge 92+, Firefox 90+, Safari and
iOS Safari 15.4+, Chrome for Android 92+, and Firefox for Android 90+. orb.js
does not ship polyfills; IE 11, EdgeHTML, Opera Mini, KaiOS 2.5, and older
browsers are unsupported. Embedded web views are not guaranteed separately.

The UMD build contains the compatible `Orb.*` API and the compatibility
diagnostic only. Structured calculation subpaths
such as `/time` and `/observer` are ES modules intended for a package-aware
bundler. Native browser imports using bare package names require an import map
or URL mapping; direct CDN ESM subpath loading is not currently a supported
entry path.

`AstroInstant` is orb.js's astronomical time class for UTC, UT1, TT, and
two-part Julian dates. It is not `Temporal.Instant` and does not depend on the
browser Temporal API.

## Documentation

- [Online manual](https://lizard-isana.github.io/orb.js-docs/) · [オンラインマニュアル](https://lizard-isana.github.io/orb.js-docs/ja/)
- [Usage (English)](usage.en.md)
- [使い方（日本語）](usage.ja.md)
- [Migrating from v2.4.1 to v3.1](migration-v2-to-v3.1.en.md)
- [v2.4.1 から v3.1 への移行](migration-v2-to-v3.1.ja.md)

The usage guides cover the compatible and structured APIs, models, units,
frames, accuracy, ignored effects, optional VSOP data, events, and SGP4
semantics.

## Optional star catalogues and constellation lines

The [sky supplement](https://github.com/lizard-isana/orb.js/tree/v3.2.2/supplement)
provides three HYG 4.2 star
catalogues, Japanese star names and line figures for all 88 constellations.
Each catalogue includes every line endpoint. Join stars and lines by HIP
number. The supplement includes a working example for local sky coordinates.

These files are distributed separately from npm and the browser bundles.
In a repository checkout, see `supplement/README.md`.
The star data and Japanese star labels use CC BY-SA 4.0. The constellation
figures and code use MIT.

## Development

```sh
npm install
npm test
npm run build
npm run vsop:check
```

`dist/` is committed; CI verifies that it remains synchronized with `src/`.
Node.js 18 or later is required for package consumers.

## License

Copyright (c) 2012-2026 Isana Kashiwai. Licensed under the
[MIT License](MIT-LICENSE).
