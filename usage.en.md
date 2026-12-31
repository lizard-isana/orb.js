# orb.js v3.2.1 — Usage

orb.js provides astronomical calculations without runtime dependencies. v3.2.1
has a compatible package-root API for existing applications and additive
structured ES-module subpaths for calculations that need explicit frames,
centers, units, time scales, corrections, or provenance.

See the [3.3 preview](#33-preview) section for features under development.

## Install and load

```sh
npm install @lizard-isana/orb
```

```js
// Compatible CommonJS API
const Orb = require('@lizard-isana/orb');

// Compatible ES-module API
import * as Orb from '@lizard-isana/orb';

// Structured ES-module subpaths
import { AstroInstant } from '@lizard-isana/orb/time';
import { createObserver } from '@lizard-isana/orb/observer';
```

For a browser, load `dist/orb.js`. The complete UMD build exposes
`window.Orb`. Pin an exact package version when using a CDN.

```html
<script src="https://unpkg.com/@lizard-isana/orb@3.2.1/dist/orb.js"></script>
```

To report an unsupported runtime before loading the main bundle, load the
classic preflight first and conditionally add orb.js:

```html
<div id="orb-status"></div>
<script src="https://unpkg.com/@lizard-isana/orb@3.2.1/dist/orb-compat.min.js"></script>
<script>
  var report = OrbCompatibility.checkCompatibility();
  if (!report.supported) {
    document.getElementById('orb-status').textContent = report.message;
  } else {
    var script = document.createElement('script');
    script.src = 'https://unpkg.com/@lizard-isana/orb@3.2.1/dist/orb.js';
    document.head.appendChild(script);
  }
</script>
```

The same check is exported by the package root and a dedicated subpath:

```js
import { checkCompatibility } from '@lizard-isana/orb/compatibility';

const report = checkCompatibility();
// { supported, baseline, scope, syntaxChecked, checked, missing, failed, message }
```

The checker tests boundary runtime built-ins used by orb.js, including `Map`,
`Set`, typed-array factories, number predicates, math helpers,
`Object.entries`, `Object.values`, `Array.prototype.flatMap`,
`Array.prototype.at`, string padding, and ISO date formatting. It performs no
user-agent parsing, global mutation, automatic logging, or polyfilling.
`syntaxChecked` is deliberately `false`: using runtime compilation to probe
syntax can conflict with Content Security Policy. Browser syntax support is
covered by the declared baseline and real-engine tests instead.

Node.js 18 or later is required. The structured subpaths are ES modules.

The supported browser baseline is Chrome and Edge 92+, Firefox 90+, Safari and
iOS Safari 15.4+, Chrome for Android 92+, and Firefox for Android 90+. No
polyfills are included. IE 11, EdgeHTML, Opera Mini, KaiOS 2.5, and older
browsers are unsupported; embedded web views are not guaranteed separately.

The UMD build exposes the compatible `Orb.*` surface and the compatibility
diagnostic. Use a package-aware
bundler for structured subpaths in browser applications. Native browser bare
imports require an import map or URL mapping, and direct CDN ESM subpaths are
not currently a supported entry path.

## Choose between compatible and structured APIs

The compatible API keeps the established `Orb.*` constructors, synchronous
methods, JavaScript `Date` input, degrees or hours for angles, and au or km as
documented by each result. It is the shortest upgrade path from v2 or v3.0.

The structured API uses:

- `AstroInstant` instead of `Date` at calculation boundaries;
- radians for angles;
- km, km/s, and seconds for state-vector calculations;
- explicit `frame` and `center` tags;
- explicit correction switches and optional metadata.

The two surfaces can be mixed through the adapters exported by `/frames`.
Structured APIs do not silently change the defaults of compatible classes.

### Choosing a solar model

- Use `new Orb.Sun().radec(date)` for geocentric RA in hours, declination in degrees and distance in au.
- Use `sunEpv00.state(instant)` for geocentric position in km and velocity in km/s. EPV00 covers 1900–2100.
- Use `site.observe(sunEpv00, instant)` for local azimuth and elevation in radians. The default direction is geometric. Set `lightTime` and `aberration` to `true` to include light time and annual aberration. Refraction is a separate option.

## Compatible package-root API

### Sun, Moon, and planets

```js
const date = new Date('2026-07-18T12:00:00Z');

const sun = new Orb.Sun().radec(date);
// ra: hours, dec: degrees, distance: au

const moon = new Orb.Luna().radec(date); // Orb.Moon is an alias
// ra: hours, dec: degrees, distance: km

const mars = new Orb.Mars();
mars.radec(date); // geocentric RA/Dec, equinox of date
mars.xyz(date);   // heliocentric ecliptic J2000, au
```

Planet constructors are `Mercury`, `Venus`, `Earth`, `Mars`, `Jupiter`,
`Saturn`, `Uranus`, and `Neptune`. The default planet data is the compact
VSOP87A table included in the root bundle. See “Optional full VSOP87A data”
for the separately loaded full coefficients.

`Luna.latlng(date)` returns ecliptic longitude and latitude of date in degrees
and distance in km. `Luna.xyz(date)` returns geocentric ecliptic rectangular
coordinates of date in km. `Luna.parallax(date)` returns horizontal parallax
in degrees, and `Luna.phase(date)` returns days since the most recent computed
new moon at or before the requested time.

### Optional planet corrections

Starting in 3.2.1, a planet reads correction and table settings at construction. Changing the supplied options later leaves that planet unchanged. Create a new instance to use different settings.

Mercury, Venus, Mars, Jupiter, Saturn, Uranus and Neptune accept two
independent boolean options. Both default to `false`.

- `lightTime` evaluates the planet at emission while keeping Earth at
  reception. This changes the direction and the geocentric distance.
- `aberration` applies first-order annual aberration using Earth's orbital
  velocity at reception. It preserves the geocentric distance.

```js
import * as Orb from '@lizard-isana/orb';

const date = new Date('2026-07-18T12:00:00Z');
const mars = new Orb.Mars({ lightTime: true, aberration: true });
const { ra, dec, distance } = mars.radec(date);
const observer = { latitude: 35.658, longitude: 139.741, altitude: 0.025 };
const { azimuth, elevation } = new Orb.Observation({ observer, target: mars }).azel(date);
console.log(ra, dec, distance, azimuth, elevation);
```

Use `radec(date)` or `radecOfDate(date)` for geocentric RA in hours, Dec in
degrees and distance in au. The resulting direction is referred to the
equinox of the observation date. Pass the planet to `Observation` to
include the same corrections in `azel(date)`. No further correction is
applied to a supplied RA/Dec pair. A standalone `xyz(date)` remains
geometric, heliocentric and J2000, even with both flags enabled.

Both flags work with `vsop87a` for the planet and `earthVsop87a` for Earth.
The velocity comes from differentiating the selected Earth series.
Light-time iteration throws if it fails to converge. The two switches
do not include diurnal aberration, gravitational deflection or atmospheric
refraction. For the structured observer, set these flags on `observe()`
itself, since the planet adapter uses `xyz()`.

### Compatible Kepler orbits

```js
const comet = new Orb.Kepler({
  eccentricity: 0.85,
  periapsis_distance: 0.9,
  inclination: 30,
  argument_of_periapsis: 120,
  longitude_of_ascending_node: 45,
  time_of_periapsis: 2460700.5
});

comet.xyz(date);   // au and au/day
comet.radec(date); // hours, degrees, and au
```

Compatible elements use degrees, au, and TT Julian dates. Specify either
`semi_major_axis` or `periapsis_distance`, and either `time_of_periapsis` or
`mean_anomaly` plus `epoch`. `Orb.CartesianToKeplerian` converts a compatible
state back to elements.

Use `new Orb.Time(date).jd_tt()` to derive epochs from UTC dates. If existing
code passed `jd()` to compensate for the behavior through 3.1.2, remove that
workaround. Leave published TT epochs unchanged. A phase is required.
For ellipses the epoch/anomaly pair takes precedence. For open orbits
an explicit periapsis time takes precedence. Otherwise use a signed
mean anomaly in degrees, without wrapping it at 360°. For a parabola,
supply the periapsis distance. Its anomaly convention in radians is
`M = D + D³/3`, where `D = tan(trueAnomaly/2)`. The inverse returns
`Infinity` for the parabolic semi-major axis. Use the finite periapsis
distance when serializing the orbit.

### Compatible SGP4

```js
const iss = new Orb.SGP4({
  first_line: '1 25544U 98067A   20014.52632156  .00016717  00000-0  10270-3 0  9015',
  second_line: '2 25544  51.6423  33.7380 0004871 130.9389 229.2183 15.49556564  8038'
});

iss.xyz(date);    // TEME position/velocity, km and km/s
iss.latlng(date); // WGS-84 latitude/longitude in degrees, altitude in km
```

`Orb.Satellite` is an alias. TLE objects and CCSDS OMM objects are accepted.
Near-Earth and deep-space propagation use the Vallado SGP4/SDP4 implementation.
Propagation uses WGS-72 gravity constants; geodetic output uses WGS-84. See
“Structured SGP4 semantics” for the model contract and limitations.

Both APIs throw on SGP4 error 6 (decayed orbit), including when the
propagator returned a finite position.

### Compatible observations

```js
const observation = new Orb.Observation({
  observer: { latitude: 35.658, longitude: 139.741, altitude: 0.025 },
  target: new Orb.Luna()
});

const result = observation.azel(date);
// azimuth/elevation/atmospheric_refraction: degrees
// distance: km when distance is known
```

Azimuth is north = 0 degrees and east = 90 degrees. Observer latitude and
longitude are degrees and altitude is km on WGS-84. A target can be a supported
orb.js body, a coordinate object returned by one, or a plain `{ ra, dec }`
fixed direction (hours and degrees). Known-distance targets are topocentric;
plain RA/Dec directions are treated as infinitely distant. When supplying
`distance` or rectangular coordinates, include an explicit `km` or `au`
in `unit_keywords`. A velocity alone does not establish distance units.

The compatible result reports `atmospheric_refraction` but does not add it to
`elevation`. Unsupported or ambiguous coordinate and unit combinations throw
an explanatory error instead of being guessed.

### Compatible time and coordinate helpers

`new Orb.Time(date)` provides:

| Method | Meaning |
|---|---|
| `jd()` | UTC-based Julian date |
| `jd_tt()` | TT Julian date |
| `tt_minus_utc()` | TT−UTC in seconds |
| `delta_t()` | estimated TT−UT1 in seconds |
| `gast()` | Greenwich apparent sidereal time, hours |
| `gmst82()` | IAU 1982 Greenwich mean sidereal time, hours |
| `gmst()` | deprecated alias of `gast()` |
| `doy()` | fractional UTC day of year as a number |

Legacy Julian dates follow the historical transition from October 4 to
October 15, 1582. The omitted labels throw a RangeError. The structured
`AstroInstant` timeline is unchanged. J2000 plane rotations use fixed
mean obliquity. Lunar coordinates and phase use TT internally, so pass
the original UTC Date to both.

Coordinate helpers include `RadecToXYZ`, `XYZtoRadec`,
`EclipticToEquatorial`, `EquatorialToEcliptic`, `EclipticJ2000ToDate`,
`Nutation`, `Obliquity`, and `MeanObliquity`. Compatible results retain
`coordinate_keywords` and `unit_keywords`; inspect them rather than assuming
one unit for every root API result.

`Luna.xyz()` is an Earth-centered vector and also carries
`center_keywords: 'earth'`. Ecliptic-to-equatorial helpers rotate an input
already marked with `center: 'earth'`, `center_keywords: 'earth'`, or
`origin: 'geocentric'` without subtracting Earth's heliocentric position.
Coordinate-plane rotations preserve these center markers so that a later
inverse conversion retains the same origin.
Unmarked compatible ecliptic inputs retain the historical heliocentric-input
behavior and are translated to the Earth before rotation.

## Structured time, frames, and geodesy

### `@lizard-isana/orb/time`

```js
import { AstroInstant, deltaT, ttMinusUtc } from '@lizard-isana/orb/time';

const instant = AstroInstant.fromISO('2026-07-18T12:00:00Z', { dut1: 0.05 });
const other = instant.addSeconds(30);
instant.jd('utc');
instant.jd('ut1');
instant.jd('tt');
instant.addSeconds(30);
other.differenceSeconds(instant);
other.differenceTtSeconds(instant);
```

`AstroInstant.from` accepts an `AstroInstant`, `Date`, ISO string, or Unix milliseconds.
`fromJD` and `fromJD2` accept an explicit `utc`, `ut1`, or `tt` scale. Internally
the instant stores a two-part TT Julian date and remains immutable. `dut1`
defaults to zero and, when supplied, must be between -0.9 and +0.9 seconds.
`AstroInstant` is an orb.js astronomical time class, not `Temporal.Instant`,
and it does not require the browser Temporal API.

`addSeconds()` and `differenceSeconds()` use the same Unix/JavaScript `Date`
timeline, so they are inverse duration operations even across a UTC leap-second
boundary. JavaScript `Date` cannot represent an ISO `23:59:60` label; orb.js
therefore does not expose that label as a distinct instant.
`differenceTtSeconds()` is available when the difference between TT coordinate
values, including a leap-offset step, is specifically required. `addDays()` is
defined as exactly 86,400 of these Unix-like seconds.

### `@lizard-isana/orb/frames`

```js
import { makeState, transform } from '@lizard-isana/orb/frames';
import { AstroInstant } from '@lizard-isana/orb/time';

const state = makeState({
  t: AstroInstant.fromISO('2026-07-18T12:00:00Z'),
  frame: 'equatorial-j2000',
  center: 'earth',
  r: [7000, 0, 0],
  v: [0, 7.5, 1]
});
const ofDate = transform(state, { frame: 'equatorial-of-date' });
```

State positions and velocities are km and km/s. Supported frame vocabulary
includes equatorial/ecliptic J2000, mean and true equatorial of date,
ecliptic of date, TEME, ECEF, ENU, horizontal, and WGS-84 geodetic contexts.
The module also exports IAU 2006 precession, IAU 2000B nutation, IAU 1982
sidereal rotation, angle constants, vector/matrix helpers, and legacy-body
adapters. Unknown frames and unsupported transform paths throw.

For rotating coordinates defined by two bodies, see the [3.3 preview](#33-preview).

### `@lizard-isana/orb/geodesy`

This subpath contains pure WGS-84 geodetic/ECEF/ENU conversions. Locations use
latitude and longitude in radians and `height` in km. ECEF and ENU vectors are
km; horizontal azimuth and elevation are radians.

`@lizard-isana/orb/vocab` exports the controlled names for quantities, units,
frames, centers, corrections, effects, and sources, together with validation
helpers. Use these tokens when storing or exchanging structured metadata.

## Structured Kepler propagation

`@lizard-isana/orb/kepler` exports `propagateTwoBody` (also available as
`propagateKepler`), `elementsToState`,
`stateToElements`, `stumpffC`, `stumpffS`, and common `GM` values.

```js
import { GM, propagateTwoBody } from '@lizard-isana/orb/kepler';

const next = propagateTwoBody(
  [7000, 0, 0],
  [0, 7.5, 1],
  600,
  GM.earth
);
```

The structured solver uses km, km/s, seconds, radians, and km³/s². One bounded
universal-variable path covers elliptic, parabolic, and hyperbolic motion.
Invalid physical inputs and non-convergence throw. This is unperturbed two-body
propagation, not an Earth satellite force model.

For state/element round trips, prefer structured `stateToElements()`: it
defines circular and equatorial singular conventions (`raan` and/or
`argumentOfPeriapsis` become zero and the remaining angle carries the physical
longitude). The compatible `Orb.Cartesian` now uses the same
singular conventions, returning angles in degrees.

## Structured Earth/Sun and observer

`@lizard-isana/orb/models/earth-epv00` exports `earthEpv00` and `sunEpv00`.
The model is based on the ERFA EPV00 harmonic series fitted to JPL DE405,
declares 1900–2100 validity, and carries an approximately one-arcsecond source
accuracy statement. It is optional and does not replace the root API's legacy
Earth/Sun models.

Specify latitude and longitude in radians and WGS-84 ellipsoidal `height` in km.

On the `v3` branch, run `node supplement/sky-and-iss.mjs` from the repository
root to compare the direction of Rigel and the position of the ISS relative
to the observer in the same east, north, up (ENU) frame.

```js
import { AstroInstant } from '@lizard-isana/orb/time';
import { createObserver } from '@lizard-isana/orb/observer';
import { sunEpv00 } from '@lizard-isana/orb/models/earth-epv00';

const instant = AstroInstant.fromISO('2026-07-18T12:00:00Z');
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
```

The third `observe` argument is optional. Omission is exactly:

```js
{
  frameModel: 'iau2006-2000b',
  lightTime: false,
  aberration: false,
  refraction: false,
  meta: false
}
```

Thus the default uses modern coordinate transforms and topocentric vector
subtraction, but remains geometric and airless. Light time, annual aberration,
and atmospheric refraction are independently opt-in. Refraction pressure is
hPa and temperature is degrees Celsius. The model requires a temperature
above −273 °C to keep its scale factor positive.

Observation angles are radians and distances are km. `range` is observer to
target; `geocentricDistance` is Earth center to target. With `meta: true`, the
result describes quantities, units, frames, centers, applied corrections,
model sources, supplied model accuracy, and ignored effects. The pipeline does
not implement diurnal aberration, gravitational deflection, or polar motion.

## Structured events

`@lizard-isana/orb/events` provides bounded searches, rise/set/transit, lunar
elongation/phases/age, and satellite passes. All time inputs and event times are
`AstroInstant`; public angles are radians.

```js
import { HORIZON_CONSTANTS, riseSetTransit } from '@lizard-isana/orb/events';

const events = riseSetTransit(
  site,
  sunEpv00,
  AstroInstant.fromISO('2026-07-17T15:00:00Z'),
  AstroInstant.fromISO('2026-07-18T15:00:00Z'),
  { semidiameter: HORIZON_CONSTANTS.meanSolarSemidiameter }
);
```

Rise/set defaults mean a geometric body-center crossing of a zero-radian
horizon. Satellite passes likewise default to zero minimum elevation. Standard
refraction, mean solar/lunar semidiameters, and conventional horizons are
published as `HORIZON_CONSTANTS`, but none is silently selected. Do not combine
a precombined conventional horizon with the same explicit refraction or
semidiameter correction.

`transit` is the upper meridian crossing: topocentric hour angle zero. It is
not defined as the numerical maximum of elevation, which can occur at a
different time for a moving body. Satellite-pass `culmination` remains the
maximum elevation inside that pass window.

All search functions accept `stepSeconds`, `toleranceSeconds`, `maxIterations`,
and `maxEvaluations`. The step controls coarse bracketing; tolerance is the
maximum remaining time interval after refinement. Exceeding either bound or
reaching `maxIterations` before tolerance is met throws instead of returning an
unconverged event. Crossing searches use `(from, to]`; `findMaximum()` includes
both endpoints and compares all resolved peaks after refinement, including
endpoint-adjacent candidates. The grid and refinements share one evaluation
budget. An interior sample equal to the threshold is a crossing only when
the nearest nonzero samples on its two sides have opposite signs; merely
touching the threshold does not split an event interval. A satellite pass must
have positive duration greater than the search tolerance, so a rise exactly at
`to` is not returned as a zero-length pass. A pass already above the threshold
at `from` is returned with a clipped rise.

`findLocalMaxima()` returns interior local maxima, including maxima inside the
first and last sampled intervals, but does not treat a monotonic interval's
endpoint as a local maximum. Event discovery is sample-based: multiple
crossings or maxima contained within one coarse step can remain unresolved.
Choose `stepSeconds` shorter than the narrowest event feature that must be
detected.

Pass results label elevation as `geometric` or `refracted`. They report
`opticalVisibility` and `sunlight` as `not-computed`; a geometric pass is not a
claim that the satellite is illuminated or visible.

## Structured SGP4 semantics

`@lizard-isana/orb/sgp4` exports pure TLE/OMM parsers and `createSatellite`.

```js
import { createSatellite } from '@lizard-isana/orb/sgp4';

const satellite = createSatellite({
  line1: '1 25544U 98067A   20014.52632156  .00016717  00000-0  10270-3 0  9015',
  line2: '2 25544  51.6423  33.7380 0004871 130.9389 229.2183 15.49556564  8038'
});
const state = satellite.state(AstroInstant.fromISO('2020-01-14T12:37:54Z'));
const subpoint = satellite.geodetic(AstroInstant.fromISO('2020-01-14T12:37:54Z'));
```

`state()` returns an Earth-centered TEME state in km and km/s. `geodetic()`
uses the TEME-to-ECEF path required by SGP4 and returns WGS-84 latitude,
longitude, and height in radians/radians/km.

TLE fields are SGP4 mean elements, not instantaneous osculating elements.
Propagation uses WGS-72 gravity constants because the elements are fitted to
that model; WGS-84 is used only for geodesy. `B*` is the SGP4 drag term, not a
physical ballistic coefficient. TLE accepts its fixed-width numeric and
Alpha-5 catalogue forms. OMM accepts integer catalogue numbers up to nine
digits. `createSatellite()` and `parseOmm()` also accept CelesTrak GP JSON,
which uses OMM element keys but can omit `CCSDS_OMM_VERS`, `CENTER_NAME`,
`REF_FRAME`, `TIME_SYSTEM`, and `MEAN_ELEMENT_THEORY`; normalization supplies
the documented Earth/TEME/UTC/SGP4 conventions. Other incomplete OMM-like
objects still fail validation. Both TLE lines must identify the same object,
and malformed fields throw explanatory errors. Checksums are optional by default; enable them with
`{ validateChecksum: true }` or call the checksum helpers directly.

SGP4 elapsed minutes follow the UTC-like Julian-date convention of the
reference implementation and therefore use the same Unix-like elapsed seconds
as `AstroInstant.differenceSeconds()`, not a TT coordinate difference.
The port retains the python-sgp4 MIT notice in
`src/sgp4/LICENSE-python-sgp4`; built standalone bundles also carry the notice.

SGP4 errors grow with element age and orbit conditions. Use current elements,
retain their epoch, and validate predictions for the operational context.
orb.js does not assign a universal “valid for N days” interval.

## Optional full VSOP87A data

Full planet coefficient modules are published separately so the default UMD
bundle remains small. Import and register only the bodies needed:

```js
import * as Orb from '@lizard-isana/orb';
import { MARS_FULL_COEF } from '@lizard-isana/orb/vsop87a/mars';

Orb.registerVSOP87A('Mars', MARS_FULL_COEF);
const mars = new Orb.Mars({ vsop87a: 'full' });
```

Modules are available for Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus,
and Neptune. The coefficient source is vendored and generation is checked for
reproducibility. Full tables reduce truncation of the series. Light time and
annual aberration are separate options.

Use `hasVSOP87A(name, 'full')` to check registration. In 3.2 the built-in
tables use grouped coefficients internally. Reading a compact table through
`resolveVSOP87ACoefficients(name)` expands that body's mutable five-column
rows on demand. Existing and future instances then use those rows so edits
remain visible. This can reduce throughput. Full tables retain their
registered object identity.

### How much does the full series help?

[VSOP87](https://github.com/ctdk/vsop87/blob/master/vsop87.txt#L254-L280)
uses orbital constants fitted to JPL DE200. Restoring every term retains that
fit. In 13 samples at 30-month intervals from January 2000 to January 2030,
the largest absolute geocentric range differences from Horizons DE441 were
about 6,900 km for Uranus and 10,100 km for Neptune, using full Earth and
planet tables with both corrections enabled. These are sampled differences,
not error bounds. Comparing simultaneous geometric ranges showed that the
DE200–DE441 difference accounts for most of each discrepancy at those dates.

For a planetary overview, choose a series that fits your display scale.
For a close flyby, use spacecraft and target ephemerides from the mission
or [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) with matching epochs,
centers, frames, time scales and correction settings.

## Direction accuracy and sample dates

Each error is the angular separation from JPL Horizons DE441 in arcseconds.
RMS is the root mean square of those errors. Max is the largest observed
error. Dates delimit the samples. No bound is guaranteed between samples.

### Geometric geocentric directions

Both Earth and the target use compact VSOP87A. Positions are subtracted at
the same TDB epoch in the J2000 ecliptic frame, without light time or annual
aberration. The interval 1500–2500 was used for coefficient selection.

| Body | Sample dates | Samples | RMS (″) | Max (″) |
|---|---|---:|---:|---:|
| Mercury | 1990-01-17 – 2040-01-17 | 201 | 0.083 | 0.097 |
| Mars | 2000-01-01 – 2026-12-01 | 324 | 0.097 | 0.205 |
| Jupiter | 1990-01-17 – 2040-01-17 | 201 | 0.267 | 0.383 |

### Apparent geocentric directions

For each compact VSOP87A planet, `geocentricState` uses EPV00 for Earth with
light time and annual aberration enabled here. Samples are 30 months apart
at 12:00 UTC, in the equatorial frame of date.

| Body | Sample dates | Samples | RMS (″) | Max (″) |
|---|---|---:|---:|---:|
| Mercury | 2000-01-01 – 2030-01-01 | 13 | 0.061 | 0.105 |
| Venus | 2000-01-01 – 2030-01-01 | 13 | 0.092 | 0.158 |
| Mars | 2000-01-01 – 2030-01-01 | 13 | 0.135 | 0.247 |
| Jupiter | 2000-01-01 – 2030-01-01 | 13 | 0.315 | 0.413 |
| Saturn | 2000-01-01 – 2030-01-01 | 13 | 0.292 | 0.434 |
| Uranus | 2000-01-01 – 2030-01-01 | 13 | 0.666 | 1.263 |
| Neptune | 2000-01-01 – 2030-01-01 | 13 | 1.229 | 1.606 |

### Local directions from azimuth and elevation in Tokyo

The site is 35.658° N, 139.741° E, 25 m above the ellipsoid. Samples run
from 00:00 to 00:00 UTC at six-hour intervals. The observer uses `sunEpv00`
and `adaptLegacyMoon(new Orb.Luna())` with light time and annual aberration
enabled and refraction off. This one day cannot establish accuracy at other
sites or seasons.

| Body | Sample dates | Samples | RMS (″) | Max (″) |
|---|---|---:|---:|---:|
| Sun | 2026-07-18 – 2026-07-19 | 5 | 0.199 | 0.215 |
| Moon | 2026-07-18 – 2026-07-19 | 5 | 7.982 | 8.403 |

## Models, accuracy, and omitted effects

Accuracy belongs to the complete pipeline, not only to a coefficient table.
The following descriptions state model scope rather than promising one error
bound for every date and geometry.

- Compatible Sun and Moon use the established orb.js/Meeus-style models.
  The Moon series is truncated and the compatible nutation is a short
  approximation.
- Compatible planets use compact VSOP87A by default; full tables are optional.
  Compatible RA/Dec applies legacy apparent-place conventions, which do not
  include every modern correction.
- The structured observer uses IAU 2006 precession, IAU 2000B nutation,
  IAU 1982 Earth rotation where required, and WGS-84 observer geometry.
  Light time, annual aberration, and refraction are explicit switches.
- EPV00 supplies its own provenance, validity interval, and approximate source
  accuracy. Extrapolation outside the declared interval is not a new accuracy
  guarantee.
- SGP4/SDP4 is verified against reference vectors, but real prediction error
  depends strongly on the element set and time since epoch.

Unless a result explicitly says otherwise, orb.js does not model polar motion,
diurnal aberration, gravitational light deflection, atmospheric extinction,
light pollution, terrain horizons, or satellite optical visibility.

## Migrating from v3.0 to v3.1

v3.1 keeps the package-root API and adds the `/time`, `/frames`, `/geodesy`,
`/vocab`, `/kepler`, `/models/earth-epv00`, `/observer`, `/events`, and `/sgp4`
subpaths. It also adds optional full VSOP modules and hardens TLE/OMM parsing.

Intentional corrections in the compatible path include WGS-84 observer height
handling and explicit errors for unsupported or ambiguous observation inputs.
Valid historical input forms remain covered. Review observer snapshots if an
application uses extreme observer heights; the correction near ordinary
surface locations is small.

No structured correction option is silently enabled for compatible calls.
Applications upgrading from v2 should use the separate
[v2.4.1-to-v3.1 migration guide](migration-v2-to-v3.1.en.md), because v2 also
differs in packaging, time handling, precession, distance units, and
topocentric observation semantics.

## Errors and reproducibility

Structured APIs validate finite values, controlled vocabulary, physical
ranges, unknown options, transform paths, and bounded-search limits. Treat
thrown errors as invalid-input or unsupported-model signals rather than
substituting a guessed result.

For reproducible work, record the package version, UTC instant and relevant
time-scale inputs, frame, center, units, model options, observer location,
corrections, and TLE/OMM epoch. Avoid tests based on the current time.

## 3.2 — sampled ephemerides and mean elements

These ESM modules are available as separate subpaths. The example
uses synthetic data and a supplied pole in the sample frame. Replace the
rows and GM together. For Horizons use geometric, planet-centered samples.
Convert degree fields to radians, including the numerator of mean motion.

```js
import { createStateInterpolator, createElementInterpolator } from '@lizard-isana/orb/interpolation';
import { fitMeanElements } from '@lizard-isana/orb/mean-elements/fit';
import { propagateMeanElements, positionOnEllipse } from '@lizard-isana/orb/mean-elements';

const epoch = 2461284.5;
const meta = { center: 'mars', frame: 'ecliptic-j2000', timeScale: 'tdb', units: 'KM-S' };
const stateAt = createStateInterpolator([
  { jd: epoch, r: [9400, 0, 0], v: [0, 2.13, 0] },
  { jd: epoch + 60 / 86400, r: [9399.13, 127.8, 0], v: [-0.029, 2.13, 0] }
], { ...meta, maxGapSeconds: 90 });
const middle = stateAt(epoch + 30 / 86400);

const mu = 42828.375566;
const a = 9400;
const n = Math.sqrt(mu / a ** 3);
const samples = Array.from({ length: 64 }, (_, day) => ({
  jd: epoch + day, semiMajorAxis: a, eccentricity: 0, inclination: 0.2,
  raan: 0.7 - day * 0.01, argumentOfPeriapsis: 0, trueAnomaly: n * day * 86400,
  meanMotion: n
}));
const elementsAt = createElementInterpolator(samples, { ...meta, mu });
const marker = elementsAt(epoch + 0.25);

const fit = fitMeanElements(samples, { ...meta, mu, pole: [0, 0, 1] });
const saved = JSON.stringify(fit);
const model = JSON.parse(saved);
const { r, ellipse } = propagateMeanElements(model, epoch + 15.5);
const line = Array.from({ length: 361 }, (_, i) =>
  positionOnEllipse(ellipse, i * Math.PI / 180)
);
console.log(middle.r, marker.r, model.fit, r, line.length);
```

Choose vector interpolation for closely spaced positions with velocity.
Cubic Hermite interpolation returns the derivative as `v`. For osculating
elements, propagate both bounding states and blend them with cosine weights.
The velocity includes the weight derivative. Both functions return
`{ jd, center, frame, timeScale, units, r, v }`. Supply strictly increasing
Julian dates in one continuous `tt` or `tdb` scale, one center and either
`ecliptic-j2000` or `equatorial-j2000`. Supply all angles in radians.
`KM-S` uses km, seconds, km³/s² and rad/s. `AU-D` uses au, days, au³/day²
and rad/day. Output uses KM-S. `jd` and optional `periapsisJD` remain days.
`mu` is the central GM from the same source. Do not mix geometric and apparent states.

An exact row returns a copy. Outside the table a query throws. Set
`breakBefore: true` on the first row after a maneuver or set `maxGapSeconds`
to reject queries within large gaps. With neither option all adjacent rows
are connected. Large accelerations can cause large errors even over an hour.
For an origin change, use the same epoch, scales, axes and units. For example,
add Mars relative to the Sun to Phobos relative to Mars component by component,
for both `r` and `v`.

For TT state vectors, rounding an absolute Julian date to a single number
can prevent light-time convergence. A workaround is to use TT days from
J2000 inside the interpolator only. For both samples and queries, take
`const [a, b] = time.jd2parts('tt')` and compute `(a - 2451545) + b`.
Subtracting after `time.jd('tt')` cannot recover lost digits. Return the
original `AstroInstant` as `t` and cover emission times in the table.
An origin near the observation can cause rounding to flag intervals
exactly at `maxGapSeconds` as gaps.

Use a fitted ellipse for display. Pass at least eight bound osculating rows
spanning a revolution without a declared gap. Fit only on the chosen interval.
Use `meanMotion` on every row or `meanMotionPrior` in the input units to
resolve whole turns. Incorrect priors can alias a sparse time series. Check
independent intermediate times. Omit `pole` to estimate an effective pole.
A supplied direction fixes its sense, including retrograde orbits.
`fixed: true` with a pole holds the orientation constant.

The version 1 model stores the first JD, a unit pole, reference axis,
constant size and shape, and initial angles with independent rates in rad/s.
The local x axis is the normalized cross product of the indexed coordinate
axis (0, 1, 2) with the pole. The y axis is pole × x. Inspect `fit.rmsKm`,
`fit.maxKm` and `fit.warnings`. Short arcs can leave the pole poorly constrained.
Circular and equatorial cases have ambiguous individual angles. The optimizer
defaults to 120 iterations (1–400). Invalid data, ambiguous turns detected
by the prior check and solver failure throw. A converged fit alone cannot
establish forecast accuracy.

The marker `r` is in km. Trace a single `ellipse` with eccentric anomaly in
radians. Recompute its orientation when the display time changes. Outside
the fit interval pass `{ extrapolate: true }` explicitly and inspect
`extrapolated`. These display elements are distinct from SGP4 mean elements.

### Migration from 3.1.3

- `propagateTwoBody` in `@lizard-isana/orb/kepler` is the preferred name.
  `propagateKepler` remains the same function, including its diagnostic name.
- Pass the original UTC Date to `Orb.Kepler.xyz`. Obtain the corresponding
  TT epoch from `new Orb.Time(date).jd_tt()`. Use differences in tabulated
  TDB directly. Approximating TDB with TT ignores periodic differences.
  orb.js provides no general TT–TDB conversion.
- Compact VSOP87A terms were reselected over 1500–2500 with the same budgets.
  Expect numerical changes. After registering full Earth coefficients,
  `new Orb.Mars({ earthVsop87a: 'full' })` uses full Earth for RA/Dec and
  compact Mars. Set `vsop87a: 'full'` as well for a registered full Mars.
  For J2000 use `Orb.EclipticToEquatorialJ2000({date, ecliptic: mars.xyz(date), earthVsop87a: 'full'})`.
  Missing tables throw. Both defaults remain compact.

## 3.3 preview

This example requires a development build from the `v3` branch.
The published 3.2.1 package does not include these features.
Save the example as `rotating.mjs` in the repository root on that branch
and run `node rotating.mjs`.

### Rotating coordinates for a pair of bodies

`createRotatingFrame()` in `/frames` builds rotating axes at each instant from
two bodies' positions and relative motion. `FRAMES` in `/vocab` also gains the
`rotating` token. Use the returned frame's `transform()` and `inverseTransform()`
methods to convert positions.

This example places the Sun at the origin and Earth at approximately
`[1, 0, 0]`. It prints Earth's normalized position, then the heliocentric
positions of Earth and the Sun–Earth midpoint in km.

```js
import { createRotatingFrame } from '@lizard-isana/orb/frames';
import { earth, sun } from '@lizard-isana/orb/models/earth-epv00';
import { AstroInstant } from '@lizard-isana/orb/time';

const instant = AstroInstant.fromISO('2027-01-01T00:00:00Z');
const frame = createRotatingFrame({ origin: sun, reference: earth, normalizeDistance: true });
const position = frame.transform(earth.state(instant));
const restored = frame.inverseTransform(position);

const axes = frame.at(instant);
const midpoint = axes.inverseTransform({ r: [0.5, 0, 0] });
console.log(position.r, restored.r, midpoint.r);
```

- `origin` accepts a center name such as `'earth'` or a named body with
  `state(instant)`. The `reference` body supplies its state relative to the
  origin or the same center as the origin body. The target may also be
  relative to the named reference. Supply geometric states at the same
  instant in km and km/s. No body lookup is performed.
- +X points toward the reference. +Z follows relative angular momentum,
  and +Y completes the right-handed axes. If relative velocity is missing,
  the frame samples positions at ±30 seconds in equatorial J2000 axes.
  Set `differenceSeconds` to change this half-step. Both samples must be
  available. Coincident bodies and radial motion have no unique axes.
- `frame.transform(state)` uses `state.t`. The result carries `r`, `t`,
  `center`, `frame: 'rotating'` and `unit: 'kilometer'` by default.
  `normalizeDistance: true` divides by the instantaneous separation and
  sets `unit: 'dimensionless'`. Both directions return positions only
  (`v: null`). Use the same frame's `inverseTransform(position)` to recover
  the original center and axes. Raw `{ t, r }` uses the configured scale
  and returns an origin-centered equatorial J2000 state in km.
- Reuse `frame.at(instant)` across targets. Its `transform` and
  `inverseTransform` use the fixed epoch, so a raw input may omit `t`.
  An explicit time must match the input. `axes.distanceKm` gives the
  separation. `axes.matrix` rotates origin-relative equatorial J2000
  vectors into these axes without translation or scaling.

## License

MIT — see [MIT-LICENSE](MIT-LICENSE).
