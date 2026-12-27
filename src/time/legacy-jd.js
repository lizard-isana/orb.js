// Meeus, Astronomical Algorithms, ch. 7. The legacy API switches from
// Julian to Gregorian labels. AstroInstant uses the Unix timeline instead.
export function legacyJulianDate(year, month, day, fraction) {
  if (year === 1582 && month === 10 && day >= 5 && day <= 14) {
    throw new RangeError('Legacy Julian date: 1582-10-05 through 1582-10-14 are omitted');
  }
  const gregorian = year > 1582
    || (year === 1582 && (month > 10 || (month === 10 && day >= 15)));
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const century = Math.floor(year / 100);
  const offset = gregorian ? 2 - century + Math.floor(century / 4) : 0;
  return Math.floor(365.25 * (year + 4716))
    + Math.floor(30.6001 * (month + 1)) + day - 1524.5 + offset + fraction;
}
