import * as COEF from './orb-vsop87a-compact.js';

const SHORT_COEFFICIENTS = {
  Mercury: { table: COEF.MERCURY_COEF, compact: true },
  Venus: { table: COEF.VENUS_COEF, compact: true },
  Earth: { table: COEF.EARTH_COEF, compact: true },
  Mars: { table: COEF.MARS_COEF, compact: true },
  Jupiter: { table: COEF.JUPITER_COEF, compact: true },
  Saturn: { table: COEF.SATURN_COEF, compact: true },
  Uranus: { table: COEF.URANUS_COEF, compact: true },
  Neptune: { table: COEF.NEPTUNE_COEF, compact: true }
};

const BODY_ALIASES = {
  mer: 'Mercury',
  mercury: 'Mercury',
  ven: 'Venus',
  venus: 'Venus',
  ear: 'Earth',
  earth: 'Earth',
  mar: 'Mars',
  mars: 'Mars',
  jup: 'Jupiter',
  jupiter: 'Jupiter',
  sat: 'Saturn',
  saturn: 'Saturn',
  ura: 'Uranus',
  uranus: 'Uranus',
  nep: 'Neptune',
  neptune: 'Neptune'
}

const full_coefficients = new Map();

export const normalizeVSOP87ABody = (body) => {
  const key = String(body || '').trim().toLowerCase();
  const normalized = BODY_ALIASES[key];
  if(!normalized){
    throw new Error(`Unknown VSOP87A body: ${body}`);
  }
  return normalized;
}

export const registerVSOP87A = (body, data) => {
  const normalized = normalizeVSOP87ABody(body);
  if(!Array.isArray(data)){
    throw new Error(`VSOP87A data for ${normalized} must be an array.`);
  }
  full_coefficients.set(normalized, { table: data });
  return data;
}

export const unregisterVSOP87A = (body) => {
  const normalized = normalizeVSOP87ABody(body);
  return full_coefficients.delete(normalized);
}

export const hasVSOP87A = (body, precision = 'full') => {
  const normalized = normalizeVSOP87ABody(body);
  if(precision === 'full'){
    return full_coefficients.has(normalized);
  }
  if(precision === 'short' || precision === 'default' || precision === undefined || precision === null){
    return Boolean(SHORT_COEFFICIENTS[normalized]);
  }
  return false;
}

export function resolveSeries(body, options = {}) {
  const normalized = normalizeVSOP87ABody(body);
  const precision = options && options.vsop87a ? options.vsop87a : 'short';

  if(precision === 'full'){
    if(!full_coefficients.has(normalized)){
      throw new Error(`Full VSOP87A data for ${normalized} is not registered.`);
    }
    return full_coefficients.get(normalized);
  }

  if(precision !== 'short' && precision !== 'default' && precision !== undefined && precision !== null){
    throw new Error(`Unsupported VSOP87A precision for ${normalized}: ${precision}`);
  }

  return SHORT_COEFFICIENTS[normalized];
}

// Once exposed, legacy rows become authoritative for every instance of
// this body. A detached copy would silently ignore subsequent user edits.
function publicTable(series) {
  if (series.compact) {
    const rows = [];
    for (const [axis, order, terms] of series.table) {
      for (let i = 0; i < terms.length; i += 3) {
        rows.push([axis, order, terms[i], terms[i + 1], terms[i + 2]]);
      }
    }
    series.table = rows;
    series.compact = false;
  }
  return series.table;
}

export const resolveVSOP87ACoefficients = (body, options = {}) => publicTable(resolveSeries(body, options));

const seriesKey = Symbol('VSOP87A series');
const targetProperty = {
  enumerable: true,
  configurable: true,
  get() { return publicTable(this[seriesKey]); },
  set(table) { this[seriesKey] = { table }; }
};

export function bindSeries(instance, body, options) {
  Object.defineProperty(instance, seriesKey, { value: resolveSeries(body, options), writable: true });
  Object.defineProperty(instance, 'vsop_target', targetProperty);
}

export function seriesTable(instance) {
  return instance[seriesKey].table;
}
