// Share diagnostics across observer construction and direct ENU conversions.
let warnedDefault = false;
let warnedIgnored = false;

export function observerHeight(location) {
  const height = location.height;
  if ('altitude' in location) {
    if (height == null && !warnedDefault) {
      warnedDefault = true;
      globalThis.console?.warn?.(
        "[orb.js] The structured API does not support 'altitude'. Use 'height' (km). Defaulting to 0 km."
      );
    } else if (height != null && !warnedIgnored) {
      warnedIgnored = true;
      globalThis.console?.warn?.(
        "[orb.js] The structured API does not support 'altitude'. Ignoring it and using 'height' (km)."
      );
    }
  }
  return height ?? 0;
}
