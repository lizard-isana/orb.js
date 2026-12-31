# BSC5 redistribution review for the 3.2 supplement

2026-12-27 · Recommendation for the [planetarium trial](2026-12-27-v3.2-planetarium-followup.md).
No correspondence has been sent. This is a release-risk assessment, not a legal determination.

## What would be distributed

The [v2.4.1 data directory](https://github.com/lizard-isana/orb.js/tree/b3ddcbd89ba8255db7c3a0a00d4db81eb04efb98/data)
contains three JSON selections and figures for 88 constellations. The draft
retains selected fields and decimal coordinates, changes formatting and a name,
filters by magnitude and removes a repeated segment. Even the long tier is a
conversion. A release attachment, public repository, website download and
embedded client-side copy would all distribute that conversion. The repository
MIT notice establishes no independent permission from catalogue contributors.

The original catalogue is Hoffleit and Warren Jr., Bright Star Catalogue,
5th Revised Edition (Preliminary Version), 1991. The historical orb.js commit
c431e21 names Yale. The 9,096 matched entries in the local comparison support
this identification. The acquisition channel and exact source terms in 2012
are unknown. The term “supplement” here means an optional orb.js download,
distinct from the historical catalogue supplement V/36.

## Evidence and its limits

- The [VizieR V/50 ReadMe](https://cdsarc.cds.unistra.fr/viz-bin/ReadMe/V/50?format=html)
  describes distribution on the ADC CD-ROM. Its historical notes record
  specific corrections with Warren's agreement. This history supplies no
  blanket grant to distribute derived files. Also checked a local copy of the
  ReadMe. The current CDS licence page and V/50 licence metadata could not be
  confirmed. No open licence for this specific data set was established.
- NASA's [HEASARC general data policy](https://heasarc.gsfc.nasa.gov/docs/heasarc/data_policy.html)
  allows broad use. Its [BSC5P licensing note](https://heasarc.gsfc.nasa.gov/W3Browse/catalog/bsc5p.html)
  limits the archive's stated purpose to research and explains that it cannot
  grant commercial rights. The printed fourth edition and electronic fifth
  edition have distinct histories. The notice leaves ownership of the latter
  open. This does not establish a universal ban on all other copies.
- The [Debian yale 5.0.95-3 copyright record](https://sources.debian.org/copyright/license/yale/5.0.95-3/)
  preserves a StarPlot maintainer's account of consulting the Astronomical
  Data Center. It distinguishes distributing the original files with credits
  and documentation from redistributing changes without authors' permission.
  StarPlot generated its own format at installation. The record reports that
  ADC confirmed this interpretation. It is historical evidence, not a direct
  grant to orb.js or proof that CDS-corrected files equal the ADC originals.
  [Debian's package listing](https://packages.debian.org/trixie/amd64/yale)
  identifies the edition and package. [Debian #225002](https://bugs.debian.org/cgi-bin/bugreport.cgi?bug=225002)
  documents the analogous XEphem concern.
- The [US Copyright Office, Circular 14](https://www.copyright.gov/circs/circ14.pdf)
  distinguishes underlying facts from original selection and arrangement.
  That distinction alone does not settle reuse of a converted catalogue,
  accompanying text, named-star annotations or a particular set of line figures.

## Release recommendation

Keep the trial ZIP local. Do not include these data in npm, GitHub assets or
the public manual until the relevant terms are clarified. No change to the
3.2.0 candidate is necessary. A data-free converter could read a user's
lawfully obtained local file and preserve attribution. It should not fetch the
catalogue automatically or imply permission to redistribute its output.
Do not assume a smaller tier or an HTML bundle changes the rights question.

Treat figure authorship separately. All 1,158 vertices match catalogue
coordinates. If the figure designs are confirmed original, consider publishing
only independently authored connections keyed by identifiers after checking
the provenance of those identifiers. Some coordinates correspond to multiple
HR entries, so resolve ambiguous joins explicitly.

The [Yale Astronomy contact form](https://astronomy.yale.edu/contact-us)
is a starting point to identify who can authorize the planned use.
Ask for applicable terms in writing before including data. Keep any grant,
attribution obligations and downstream conditions with the release record.

### Unsent inquiry draft

We maintain orb.js, an open-source astronomical calculation library. Could
you identify the rights holder or applicable redistribution terms for the
1991 preliminary fifth edition of the Bright Star Catalogue by Hoffleit and
Warren (VizieR V/50)?

We would like to offer an optional download of selected fields in JSON,
including J2000 coordinates converted to decimal values, identifiers, visual
magnitudes, spectral types and proper motions. We would also like to provide
magnitude-limited subsets and use the coordinates in constellation diagrams.
Could you clarify whether we may distribute these files worldwide, including
in offline applications, and whether downstream users may modify and
redistribute them for educational and commercial use? Please specify any
required credits, notices, restrictions, and whether the terms differ for
the original ADC files and the corrected CDS version. We can keep the data
licence separate from the MIT licence for the code.

## Alternative catalogue trial

The use case is a compact planetarium catalogue with names, positions,
magnitudes, spectral types, proper motions and stable identifiers.
The original BSC formatting and HR identifiers are optional.

The strongest single-file candidate is [HYG 4.2](https://www.astronexus.com/projects/hyg),
released by Astronomy Nexus under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
For a distributed adaptation, preserve credit and source, link the licence,
identify changes and publish the adapted data under the same terms.
Keep the data and its licence separate from the MIT runtime. The
[field and source notes](https://www.astronexus.com/projects/hyg-details)
identify BSC contributions including HR numbers, some radial velocities and
Bayer/Flamsteed identifiers. Omitting these fields reduces reliance on them,
without establishing fully independent provenance. See also the
[licence scope](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en).

Measured [hygdata_v42.csv.gz](https://www.astronexus.com/downloads/catalogs/hygdata_v42.csv.gz)
with SHA-256 `5ca9431ff364c8002a4a3efa91b2b9296746aea1543374db4cb6b4fab049d601`.
Select a nonempty HIP and apply the strict magnitude thresholds below.
In source order, encode an array of objects with fields
`hip hd proper ra dec mag spect ci pmra pmdec` in compact UTF-8 JSON,
using numbers except for names and spectral types and null for blanks.
Gzip level 9. Counts refer to entries and labels, including companion names.

| mag | HIP rows | proper | JSON bytes | gzip bytes |
| --- | ---: | ---: | ---: | ---: |
| < 5 | 1,606 | 343 | 220,667 | 57,535 |
| < 6.1 | 5,534 | 375 | 753,525 | 182,837 |
| < 6.5 | 8,785 | 385 | 1,192,974 | 284,788 |

At the faintest limit all HIP keys were unique. RA, declination, magnitude
and both motion components were finite. Spectral types were populated,
one HD identifier and three color indices absent. Without the HIP filter
there were 8,834 entries and 392 labels. Use HIP as fallback and keep
localized names keyed separately. Do not confuse HYG mas/year with the old
BSC arcsec/year. Spectral types include qualifiers and can be uncertain.

Cross-check only, without exporting BSC fields: map legacy v2.4.1 figure
vertices to all HR candidates by exact legacy RA and declination, then
count matching HYG rows by HR. At mag < 6.5, 1,156 of 1,158 vertices had
a single match. HR 4058 and HR 6485 had none. This does not validate the
identity of every component or grant rights to the figures.

Other options evaluated:

- [ARIHIP](https://dc.zah.uni-heidelberg.de/tableinfo/arihip.main) has
  CC BY 4.0 terms and proper motions. GAVO TAP query
  `SELECT TOP 15000 hipno,raj2000,dej2000,pmra,pmde,mv FROM arihip.main WHERE mv<6.5`
  returned 5,336 rows and missed HIP 32349, 24436 and 27989 among other
  bright stars. It also needs another source of names and classifications.
- [AT-HYG](https://www.astronexus.com/projects/at-hyg) includes Gaia data.
  Its HYG-like file URL returned HTML during this trial. Its stated BY-SA
  terms should be reconciled with [ESA Gaia terms](https://www.cosmos.esa.int/web/gaia-users/license)
  before commercial distribution.
- [IAU WGSN](https://exopla.net/star-names/modern-iau-star-names/) permits
  star names as labels. For Japanese, consider reviewed mappings using
  [Wikidata structured data](https://www.wikidata.org/wiki/Wikidata:Licensing)
  under CC0. Distinguish systems from components.

No catalogue was added to the distribution or to the manual.

## Implementation follow-up · HYG 4.2

The preceding assessment describes the initial trial. The maintainer
confirmed authorship of the figures and requested the HIP migration.
Use the independent [supplement](../../supplement/README.md) in place of
the unpublished BSC draft. Keep the star data, including the editorial
Japanese labels, under CC BY-SA 4.0 and the figures and code under the
repository MIT notice. Do not attach the old BSC trial ZIP. No AT-HYG
data or original BSC rows are included. The npm release stays independent.

The editable source of truth for the artwork is now
[lines.json](../../supplement/constellations/lines.json). The three generated
star arrays use the pinned HYG archive above, sorted by magnitude then HIP.
The initial trial kept fainter endpoints separate. After review, include them
directly so each tier can draw all 88 figures with one catalogue request.
Short adds 28 rows (1,634 total) and mid adds HIP 10826, Mira (5,535 total).
Filter only the star symbols to recover a strict magnitude cut.
Keep the 132 optional Japanese names separate. Prefer HIP identity over a
nearest-coordinate label match, e.g. Atik (17448) and Acrab (78820).

### One-time conversion audit

- Read v2.4.1 commit b3ddcbd89ba8255db7c3a0a00d4db81eb04efb98. Normalize
  trailing commas, look up each vertex by the legacy position, then join
  HR to HYG. The unused Leo index 9 (HR 4058) adds no edge. The used
  Hercules index 10 (HR 6485) maps to the HYG Rho Her system HIP 85112
  (0.7 arcsec from the old coordinate). Both HR components share that HIP
  in the [component cross-check](https://exopla.net/wp-content/uploads/2025/05/NEC.pdf#page=96).
  This is a drawing reference, not a resolved binary model.
- Of 654 input strokes, eight joined identical endpoints (three CrA and
  one each CMa, Del, Mon, Lup and Lyn). Drop them and one repeated
  undirected stroke each in Lup and Vul. Preserve independent components
  in Ser and Cru, and stars shared across constellation boundaries.
- Vul connects the previously unused 1 Vul (94703) to alpha (95771).
  In Del replace the beta–gamma diagonal with beta–alpha–gamma
  (101769–101958–102532) to recover the [four-star diamond](https://www.astronomy.com/astronomy-for-beginners/a-dolphins-tale/).
  Close the Great Square in Peg (113963–113881). The maintainer preferred
  the original open Dipper bowl in UMa, so remove the trial 59774–54061 edge.
  Other figures keep their visible geometry. Check labels against the
  [NAOJ list](https://www.nao.ac.jp/new-info/constellation2.html).
- Result: 88 figures, 647 undirected strokes, 669 distinct HIP endpoints.
  Reviewed all figures in local sky projections. The comparison HTML in
  log/ is a local review artifact, separate from the release ZIP.
- Verified regeneration from the source gzip, offline tests, the extracted
  example against the 3.2.0 candidate, npm test and vsop:check. A fresh
  npm pack matched the saved 3.2.0 tarball byte for byte (SHA-256
  062ea54dfdd0636121da4b32aa6a2a06153476386104f6536fdfb9922d4f82f6).
