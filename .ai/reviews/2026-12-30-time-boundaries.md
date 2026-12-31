# Time boundary audit, 2026-12-30

Node 24.14.1, orb.js release/3.2 082c016 and OrbGraph main c079965.
Read-only runtime probes, including OrbGraph's vendored module. No browser UI,
server, or database verification. These samples test time handling, not model accuracy.

## Calendar and transport

- For each UTC midnight in years 0, 1, 99, 100, 1500, 1582, 1900, 1969,
  1970, 1971, 1972, 2000, 2038, 2056, 2057, 2100, 2400, 9999 (6575 dates),
  AstroInstant -> two-part TT -> Date retained the date. OrbGraph
  decodeDateString(formatQueryDateTimeUTC(date)) changed 0000-02-29 to
  March 1. Date.UTC normalizes in 1900 before setUTCFullYear restores 0.
  Use setUTCFullYear(year, month, day) together and validate all fields.
  Check both url-state and datadecoder. Separately, years -1 and 10000
  January 1 round-trip to 0000-10-10 and 1000-12-10 through the fixed-width
  decoder in index.js. Decide extended syntax or reject explicitly.
- OrbGraph Clock.StringToDate uses the day as month too (2038-01-19 becomes
  July 19). Separate from normal Date input.
- Legacy JD uses the documented hybrid calendar. JS Date stepping skips
  Julian leap days in 100 and 1500 (Feb 28 to Mar 1 advances JD by 2).
  1582-10-05 through 14 throw. Confirmed 1500 jump and 1582-10-10 error
  with bundled Orb.Time. AstroInstant uses proleptic Gregorian. Decide how
  to map continuous playback to legacy models before expanding historical UI.
  Preserve explicit legacy calendar behavior for callers.

## Precision and limits

- 2038-01-19 03:14:07 to :08 UTC passes URL, AstroInstant and bundled
  Time.jd, gmst, Sun.xyz checks. Audit 32-bit seconds separately at service
  boundaries. TLE short years wrap from 2056 to 1957 (sgp4/parser.js).
- For each start below, count Date millisecond mismatches after TT conversion.
  Single JD rounding plus Date truncation can change a displayed second.
  Two-part JD reduces loss but cancellation near Unix zero still matters.

```js
// From orb.js with node --input-type=module
import { AstroInstant as A } from './src/time/astro-instant.js';
for (const start of [-10000, 0, 2147483648000]) {
  let single = 0, split = 0;
  for (let m = start; m < start + 10000; m++) {
    const a = A.fromUnixMs(m);
    single += Number(+A.fromJD(a.jd()).toDate() !== m);
    split += Number(+A.fromJD2(...a.jd2parts()).toDate() !== m);
  }
  console.log(start, single, split);
}
// -10000 4999 2542
// 0 5002 5903
// 2147483648000 4966 0
```

- A.fromUnixMs(8640000000000001) gives finite TT but Invalid Date.
  Negative counterpart throws in deltaT. Specify Date export limits and
  sub-ms rounding separately from internal time range.
- KI-003 covers leap labels. Keep Unix durations distinct from TT differences.
  Review the ±0.9 s DUT1 guard and test/m1/core.mjs for
  [CGPM 2026 Resolution 5](https://www.bipm.org/en/-/resolution-cgpm-28-5-).
  The historical Delta T approximation to offset table switch gives
  0.975849 TT seconds across the last nominal second of 1971.
