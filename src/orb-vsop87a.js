// Historical source imports expose the same live five-column rows as the registry.
// The normal planet path imports only the grouped data.
import { resolveVSOP87ACoefficients } from './orb-vsop87a-registry.js';

export const MERCURY_COEF = resolveVSOP87ACoefficients('Mercury');
export const VENUS_COEF = resolveVSOP87ACoefficients('Venus');
export const EARTH_COEF = resolveVSOP87ACoefficients('Earth');
export const MARS_COEF = resolveVSOP87ACoefficients('Mars');
export const JUPITER_COEF = resolveVSOP87ACoefficients('Jupiter');
export const SATURN_COEF = resolveVSOP87ACoefficients('Saturn');
export const URANUS_COEF = resolveVSOP87ACoefficients('Uranus');
export const NEPTUNE_COEF = resolveVSOP87ACoefficients('Neptune');
