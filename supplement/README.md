# orb.js sky supplement

Optional, local JSON for star charts. Use one catalogue and join constellation
endpoints by **Hipparcos number**. No data download occurs at runtime. These
files ship separately from the npm package and the browser bundles.

## Draw a figure

Extract the supplement in a project with `@lizard-isana/orb` 3.2 installed.
Run `node supplement/sky.mjs` for a Tokyo example with horizontal coordinates.
To use just the JSON, the following browser example assumes a page served
from the root of that project.

```js
async function read(file) {
  const response = await fetch('./supplement/' + file);
  if (!response.ok) throw new Error(file + ' HTTP ' + response.status);
  return response.json();
}
const [stars, figures, ja] = await Promise.all([
  read('stars/short.json'),
  read('constellations/lines.json'), read('stars/names.ja.json')
]);

const byHip = new Map(stars.map(s => [s.hip, s]));
const label = s => ja[s.hip] ?? s.proper ?? `HIP ${s.hip}`;
const orion = figures.Ori.lines.map(([a, b]) => [byHip.get(a), byHip.get(b)]);
console.log(figures.Ori.ja, orion[0].map(label)); // オリオン座 [ベテルギウス, メイサ]
```

For a strict magnitude cut, draw symbols from `stars.filter(s => s.mag < 5)`.
Build `byHip` from the full array so faint line endpoints remain available.
Project both endpoints before drawing. Handle the horizon
and the 24h wrap in your projection. For angular conversions use
`star.ra * HOUR` and `star.dec * DEG` from `@lizard-isana/orb/frames`.

## Place Rigel and the ISS in one sky

Run `node supplement/sky-and-iss.mjs` from the project root. The example uses
the short catalogue and a fixed historical TLE. It needs no network access.
At 2020-01-14 11:16:02.750 UTC in Tokyo the geometric separation is about
**0.163928°**. This is a model result. The example omits proper motion and
refraction and does not check sunlight, Earth shadow or optical visibility.

Rotate a star direction without translating it. For the ISS, let `transform`
subtract the observer's position before normalizing. Use the same relative
vector for antenna azimuth and elevation. Both scene directions use X east,
Y up and Z north. For animation, rebuild the shared star rotation and evaluate
the satellite at each sample time.

## Choose a catalogue

Every catalogue includes all 669 stars used by the 88 constellation figures.
The magnitude limit applies to the base selection. Each file also includes
any fainter endpoints needed to draw every line.

| File under stars/ | Base selection | Base stars | Added endpoints | Total | With proper names |
| --- | --- | ---: | ---: | ---: | ---: |
| short.json | mag < 5.0 | 1,606 | 28 | 1,634 | 344 |
| mid.json | mag < 6.1 | 5,534 | 1 | 5,535 | 376 |
| long.json | mag < 6.5 | 8,785 | 0 | 8,785 | 385 |

The only additional endpoint in mid is Mira (HIP 10826, catalogue magnitude
6.47). Each array contains HYG 4.2 entries with HIP numbers, brightest first,
then increasing HIP. Each larger catalogue includes all stars in the smaller
ones. Use the catalogue magnitude even for variables when reproducing the cuts.

| Field | Meaning |
| --- | --- |
| hip, hd | Integer Hipparcos and Henry Draper numbers. hd can be null. |
| proper | HYG common name or null. Some names identify components. |
| ra, dec | Equatorial J2000.0 right ascension in **hours**, declination in **degrees**. |
| mag, ci | Apparent visual magnitude and B−V colour index. ci can be null. |
| spect | HYG spectral type string, including any qualifiers. |
| pmra, pmdec | HYG proper motion components in **milliarcseconds/year**, as supplied. |

See the [HYG field definitions](https://github.com/astronexus/HYG-Database/blob/main/hyg/README.md).
The example holds the catalogue directions fixed. It does not propagate
proper motion, model variable stars or apply atmospheric refraction.

`stars/names.ja.json` supplies selected Japanese display names keyed by HIP
(decimal string keys). The labels are editorial choices, not an official list.
`constellations/lines.json` maps each of 88 three-letter abbreviations to a
Latin name (`name`), Japanese name (`ja`) and independent, undirected
`[hipA, hipB]` pairs (`lines`). These are illustrative figures, not boundaries.
A star can appear in several figures. Never join successive pairs implicitly.
Crux and Serpens each have two separate components.

**Migrating from v2** — replace the BSC wrapper, HR joins, local vertex indices
and embedded coordinates. The new files use array rows with lowercase field
names and HIP keys. Check proper motion units before reusing old calculations.

## Maintenance

Node 18+ can verify the checked-in files offline. To rebuild the three catalogue
arrays use Python 3.9+ with the standard library and the original
[HYG 4.2 gzip](https://www.astronexus.com/downloads/catalogs/hygdata_v42.csv.gz).
The generator verifies the compressed file's SHA-256. Edit the figures and
Japanese labels directly. After changing endpoints, regenerate the arrays and
review the counts and tests. Run from the parent of `supplement/`.

```sh
python3 supplement/tools/generate.py /path/to/hygdata_v42.csv.gz
python3 supplement/tools/generate.py /path/to/hygdata_v42.csv.gz --check
node --test supplement/test/*.test.mjs
```

## Redistribution

- **[CC BY-SA 4.0](stars/LICENSE.md)** covers the JSON under `stars/`.
  Credit David Nash, The Astronomy Nexus, [HYG v4.2](https://www.astronexus.com/projects/hyg)
  and the orb.js adaptation. Preserve the data notice with redistributed files.
- **[MIT](MIT-LICENSE)** covers the code and Isana Kashiwai's constellation
  figures adapted from [orb.js v2.4.1](https://github.com/lizard-isana/orb.js/tree/v2.4.1/data).
  The figure file contains identifiers and labels, without catalogue coordinates.

After committing, build the standalone ZIP from the repository root with
`git archive --format=zip --output=orb-3.2-supplement.zip HEAD supplement/`.
