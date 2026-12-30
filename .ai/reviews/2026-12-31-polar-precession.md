# 3.2.x patch note — precession at the celestial poles

On the 3.2 maintenance line, `Orb.Precession()` now preserves finite
declinations and small offsets at both poles. The input and output fields,
units, time conventions and precession coefficients are unchanged. No
migration is required. Right ascension at an exact pole remains arbitrary.

The rotated unit vector has transverse components A and B and axial
component C in `src/orb-precession.js`. The final rotation about the pole
leaves the transverse length unchanged. Recover declination with
`atan2(C, hypot(A, B))`, the same rectangular-to-spherical identity used
by `XYZtoRadec` in `src/orb-coordinates.js`. Clamping the input of asin
would avoid NaN but discard the offset when C rounds to ±1.

At 2027-03-21 03:08 UTC, the regression direction in
`test/suites/properties.test.js` produced C = 1.0000000000000002 in
the previous build. Its antipode failed too. Both now return an absolute
declination of about 89.99999998227 degrees. The test compares unit vectors
after a round trip to J2000, with a tolerance of 1e-13 in chord length.
The 3.2 build, full suite, OrbGraph replay and VSOP checks passed.
