# Orbitarium feedback · 2026-12-28

An external 3D artist directed a Unity film. The production agent reported
using orb.js in Node for precomputation. It shared one ENU position between
antenna pointing and sky rendering, interpolated stellar directions between
two rotation samples, and sampled the ISS at 24 fps. Preserve access to
vectors, reusable matrices and explicit uncomputed visibility fields.
This case provides no evidence about JavaScript performance inside Unity.

Replayed the supplied 3.2.0 example on 3.2.1. At frame 1194, passing only
`altitude: 5` for height gave 25.945847° elevation instead of 25.645304°.
The structured observer defaults missing height to zero. Document the key
change in both languages. An alias could conceal mixed degree/radian inputs
and change results for metadata-bearing objects. Throwing on extra keys
could break existing callers. Keep existing defaults. Warn once per module instance for each
outcome (default to zero or use explicit height). Share the check between
observer construction and direct geodesy/ENU. The M3 regression covers both.
The integrated API continues to accept altitude. When advancing the manual
past 3.2.1, replace the version-specific silence note with the verified
warning behavior in both languages.

The M5 regression checks 5 km and omitted height without requiring future
versions to ignore misspellings. The TLE was 7.84 days old. These values
test repeatability, not historical accuracy. The separate Tokyo supplement
example checks geometric alignment only. Neither the reported eclipse nor
the external ERFA comparison was independently verified.

Local checks passed for npm test, supplement tests and the example with
only the packed module and short catalogue. Carry the changes to v3 at
integration. No version change or publication.
