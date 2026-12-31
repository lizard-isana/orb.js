# orb.js v3.2.1 — 使い方

orb.js は実行時依存ライブラリなしで天文計算を提供します。v3.2.1 には、既存アプリ
ケーション向けの互換パッケージルート API と、座標系・中心・単位・時刻系・補正・
出典を明示するための追加の構造化 ES module サブパスがあります。

開発中の機能は末尾の[3.3 プレビュー](#33-プレビュー)にまとめています。

## インストールと読み込み

```sh
npm install @lizard-isana/orb
```

```js
// 互換 CommonJS API
const Orb = require('@lizard-isana/orb');

// 互換 ES module API
import * as Orb from '@lizard-isana/orb';

// 構造化 ES module サブパス
import { AstroInstant } from '@lizard-isana/orb/time';
import { createObserver } from '@lizard-isana/orb/observer';
```

ブラウザでは `dist/orb.js` を読み込みます。完全版 UMD ビルドは `window.Orb` を
定義します。CDN を使う場合は正確なパッケージバージョンを固定してください。

```html
<script src="https://unpkg.com/@lizard-isana/orb@3.2.1/dist/orb.js"></script>
```

本体を読む前に未対応環境を通知したい場合は、クラシックスクリプトの事前チェックを
先に読み、成功した場合だけ orb.js を追加します。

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

パッケージルートと専用サブパスからも同じチェックを利用できます。

```js
import { checkCompatibility } from '@lizard-isana/orb/compatibility';

const report = checkCompatibility();
// { supported, baseline, scope, syntaxChecked, checked, missing, failed, message }
```

チェッカーは `Map`、`Set`、型付き配列ファクトリ、数値判定、数学関数、
`Object.entries`、`Object.values`、`Array.prototype.flatMap`、
`Array.prototype.at`、文字列パディング、ISO 日付書式など、orb.js が使う境界的な
組み込みAPIを検査します。ユーザーエージェント判定、グローバルの変更、自動ログ出力、
ポリフィル追加は行いません。構文判定のための動的コード生成は Content Security
Policy と衝突し得るため、`syntaxChecked` は意図的に `false` です。構文互換性は宣言した
ブラウザ基準と実ブラウザテストで確認します。

Node.js 18 以降が必要です。構造化サブパスは ES module です。

対応ブラウザは Chrome / Edge 92 以降、Firefox 90 以降、Safari / iOS Safari
15.4 以降、Chrome for Android 92 以降、Firefox for Android 90 以降です。
ポリフィルは同梱しません。IE 11、EdgeHTML、Opera Mini、KaiOS 2.5 とそれ以前の
ブラウザは対象外で、組み込み WebView は個別には保証しません。

UMD ビルドが公開するのは互換 `Orb.*` API と互換性診断です。ブラウザで構造化計算サブパスを
使う場合はパッケージを解決できるバンドラーを使用してください。ブラウザの bare
import には import map または URL マッピングが必要で、CDN から構造化 ESM
サブパスを直接読む経路は現時点では対応対象に含めません。

## 互換 API と構造化 API の選択

互換 API は従来の `Orb.*` コンストラクタ、同期メソッド、JavaScript の `Date`
入力、角度の度または時、各結果で定義された au または km を維持します。v2 や
v3.0 からの最短のアップグレード経路です。

構造化 API は次の規約を使います。

- 計算境界では `Date` の代わりに `AstroInstant`
- 角度はラジアン
- 状態ベクトル計算は km、km/s、秒
- 明示的な `frame` と `center` タグ
- 明示的な補正スイッチと任意のメタデータ

`/frames` が公開するアダプタを使って両者を組み合わせられます。構造化 API が互換
クラスの既定値を暗黙に変更することはありません。

### 太陽の計算方法を選ぶ

- 地球中心から見た赤経（時）・赤緯（度）・距離（au）には `new Orb.Sun().radec(date)` を使います。
- 地心の位置（km）・速度（km/s）には `sunEpv00.state(instant)` を使います。EPV00の適用期間は1900〜2100年です。
- 観測地点での方位角・仰角（ラジアン）には `site.observe(sunEpv00, instant)` を使います。既定は幾何学的な方向です。光行時間と年周光行差は `lightTime` と `aberration` をそれぞれ `true` にして有効にします。大気差は別に指定します。

## 互換パッケージルート API

### 太陽・月・惑星

```js
const date = new Date('2026-07-18T12:00:00Z');

const sun = new Orb.Sun().radec(date);
// ra: 時、dec: 度、distance: au

const moon = new Orb.Luna().radec(date); // Orb.Moon は別名
// ra: 時、dec: 度、distance: km

const mars = new Orb.Mars();
mars.radec(date); // 地心の赤経赤緯、当日分点
mars.xyz(date);   // 太陽中心・黄道 J2000、au
```

惑星コンストラクタは `Mercury`、`Venus`、`Earth`、`Mars`、`Jupiter`、
`Saturn`、`Uranus`、`Neptune` です。既定の惑星データはルートバンドルに含まれる
短縮版 VSOP87A テーブルです。別途読み込む完全版係数は「任意の完全版 VSOP87A
データ」を参照してください。

`Luna.latlng(date)` は当日分点の黄経・黄緯を度で、距離を km で返します。
`Luna.xyz(date)` は当日分点の地心黄道直交座標を km で返します。
`Luna.parallax(date)` は地平視差を度で、`Luna.phase(date)` は指定時刻以前で
直近となる計算上の新月からの経過日数を返します。

### 惑星の見かけの方向の補正

3.2.1 以降、惑星の生成時に補正と係数表の指定を読み取ります。渡したオプションを後から変更しても、生成済みの惑星には反映されません。設定を変えるには新しいインスタンスを作ります。

水星・金星・火星・木星・土星・天王星・海王星には、以下の2つのオプションを
個別に指定できます。どちらも真偽値で、既定は `false` です。

- `lightTime` は地球を受光時の位置に固定し、光が出た時刻の惑星位置を求めます。
  地心から見た方向と距離の両方が変わります。
- `aberration` は受光時の地球の公転速度で年周光行差を一次近似します。
  地心距離は維持します。

```js
import * as Orb from '@lizard-isana/orb';

const date = new Date('2026-07-18T12:00:00Z');
const mars = new Orb.Mars({ lightTime: true, aberration: true });
const { ra, dec, distance } = mars.radec(date);
const observer = { latitude: 35.658, longitude: 139.741, altitude: 0.025 };
const { azimuth, elevation } = new Orb.Observation({ observer, target: mars }).azel(date);
console.log(ra, dec, distance, azimuth, elevation);
```

`radec(date)` と `radecOfDate(date)` は観測日の分点を基準に、地心の赤経を時、
赤緯を度、距離をauで返します。惑星を `Observation` の対象にすると、同じ補正が
`azel(date)` にも反映されます。赤経・赤緯の数値を直接渡した場合は再補正しません。
`xyz(date)` は両方を有効にしても、観測時刻の太陽中心・黄道J2000の幾何学的位置を返します。

惑星の `vsop87a`、地球の `earthVsop87a` と併用できます。地球の速度は選択した
地球の係数を時間微分して求めます。光行時間の反復計算が収束しない場合は例外に
なります。日周光行差・重力による光の偏向・大気差はこの2つの補正に含まれません。
構造化APIの惑星アダプターは `xyz()` を使うので、補正は `observe()` に指定します。

### 互換 Kepler 軌道

```js
const comet = new Orb.Kepler({
  eccentricity: 0.85,
  periapsis_distance: 0.9,
  inclination: 30,
  argument_of_periapsis: 120,
  longitude_of_ascending_node: 45,
  time_of_periapsis: 2460700.5
});

comet.xyz(date);   // au、au/日
comet.radec(date); // 時、度、au
```

互換軌道要素は度、au、TT のユリウス日を使います。`semi_major_axis` または
`periapsis_distance` の一方と、`time_of_periapsis` または `mean_anomaly` と
`epoch` の組を指定します。`Orb.CartesianToKeplerian` は互換形式の状態を軌道
要素へ逆変換します。

UTC の日時から元期を求めるには `new Orb.Time(date).jd_tt()` を使います。
3.1.2 までの挙動に合わせて `jd()` を使っていた場合は切り替えてください。
すでに TT で与えられた元期はそのまま使えます。軌道上の位置の指定は必須です。
両方を指定した場合、楕円では元期と平均近点角の組を、放物線・双曲線では
近点通過時刻を優先します。放物線・双曲線の平均近点角は符号付きの度数で、
360 度で折り返しません。放物線には近点距離が必要です。放物線の平均近点角は
ラジアンで `M = D + D³/3`（`D = tan(真近点角/2)`）と定義します。
逆変換で返す放物線の長半径は `Infinity` なので、保存には近点距離を使ってください。

### 互換 SGP4

```js
const iss = new Orb.SGP4({
  first_line: '1 25544U 98067A   20014.52632156  .00016717  00000-0  10270-3 0  9015',
  second_line: '2 25544  51.6423  33.7380 0004871 130.9389 229.2183 15.49556564  8038'
});

iss.xyz(date);    // TEME の位置・速度、km・km/s
iss.latlng(date); // WGS-84 の緯度・経度（度）、高度（km）
```

`Orb.Satellite` は別名です。TLE オブジェクトと CCSDS OMM オブジェクトを受け
付けます。近地球・深宇宙の伝播には Vallado の SGP4/SDP4 実装を使います。伝播は
WGS-72 重力定数、測地出力は WGS-84 を使います。モデルの契約と制約は「構造化
SGP4 の意味」を参照してください。

SGP4 が軌道崩壊（エラー 6）を報告すると、有限の座標が得られた場合でも、
互換 API・構造化 API ともに例外を投げます。

### 互換観測

```js
const observation = new Orb.Observation({
  observer: { latitude: 35.658, longitude: 139.741, altitude: 0.025 },
  target: new Orb.Luna()
});

const result = observation.azel(date);
// azimuth/elevation/atmospheric_refraction: 度
// distance: 距離既知の場合は km
```

方位角は北 = 0 度、東 = 90 度です。観測地点の緯度・経度は度、高度は WGS-84
上の km です。対象には対応済みの orb.js 天体、その天体が返した座標オブジェクト、
または恒星方向を表す単純な `{ ra, dec }`（時・度）を指定できます。距離既知の対象は
測心化され、赤経赤緯だけの方向は無限遠として扱われます。
`distance` または直交座標を渡す場合、`unit_keywords` に距離単位の
`km` か `au` を明記してください。速度単位だけでは距離を判定できません。

互換結果は `atmospheric_refraction` を返しますが、`elevation` には加算しません。
未対応または曖昧な座標・単位の組み合わせは、推測せず説明的なエラーになります。

### 互換時刻・座標ヘルパー

`new Orb.Time(date)` は次を提供します。

| メソッド | 意味 |
|---|---|
| `jd()` | UTC 基準のユリウス日 |
| `jd_tt()` | TT のユリウス日 |
| `tt_minus_utc()` | TT−UTC（秒） |
| `delta_t()` | TT−UT1 の推定値（秒） |
| `gast()` | グリニッジ視恒星時（時） |
| `gmst82()` | IAU 1982 グリニッジ平均恒星時（時） |
| `gmst()` | `gast()` の非推奨エイリアス |
| `doy()` | UTC の小数付き年初通日（数値） |

互換 API のユリウス日計算は、1582 年 10 月 4 日の翌日を同月 15 日とする
暦を使います。省略された日付を指定すると RangeError になります。
構造化 API の `AstroInstant` の時間軸は従来どおりです。J2000 の座標面変換は
固定の平均黄道傾斜角を使います。月の位置と月齢は内部で TT に換算するため、
どちらにも元の UTC 日時を渡してください。

座標ヘルパーには `RadecToXYZ`、`XYZtoRadec`、
`EclipticToEquatorial`、`EquatorialToEcliptic`、`EclipticJ2000ToDate`、
`Nutation`、`Obliquity`、`MeanObliquity` があります。互換結果は従来の
`coordinate_keywords` と `unit_keywords` を維持します。ルート API の全結果を
同じ単位だと仮定せず、これらを確認してください。

`Luna.xyz()` は地球中心ベクトルであり、`center_keywords: 'earth'` も返します。
黄道→赤道変換ヘルパーは、入力に `center: 'earth'`、
`center_keywords: 'earth'`、または `origin: 'geocentric'` が明記されていれば、
地球の太陽中心位置を減算せず座標面だけを回転します。座標面の回転ではこれらの中心情報を
維持するため、続く逆変換でも同じ原点が使われます。中心が明記されない従来形式の黄道入力は、
互換性のため太陽中心入力として扱い、地心化してから回転します。

## 構造化された時刻・座標系・測地系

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

`AstroInstant.from` は `AstroInstant`、`Date`、ISO 文字列、Unix ミリ秒を受け付けます。
`fromJD` と `fromJD2` は明示的な `utc`、`ut1`、`tt` 時刻系を受け付けます。
内部では2分割した TT ユリウス日を保持し、オブジェクトは不変です。`dut1` の既定値は
0 で、指定する場合は -0.9〜+0.9 秒の範囲でなければなりません。
`AstroInstant` は orb.js 独自の天文時刻クラスであり、`Temporal.Instant` では
ありません。ブラウザの Temporal API にも依存しません。

`addSeconds()` と `differenceSeconds()` は同じ Unix／JavaScript `Date` の時間軸を
使うため、UTC のうるう秒境界でも互いに逆の継続時間演算になります。JavaScript
`Date` は ISO の `23:59:60` を独立した時刻として表現できず、orb.js もこのラベルを
別の瞬間として公開しません。TT 座標値の差（うるう秒オフセットの段差を含む）が必要な
場合は `differenceTtSeconds()` を使います。`addDays()` の1日は、この Unix 的な秒の
正確な86,400秒です。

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

状態の位置と速度は km と km/s です。座標系語彙には赤道・黄道 J2000、当日の平均・
真赤道、当日黄道、TEME、ECEF、ENU、地平、WGS-84 測地コンテキストが含まれます。
IAU 2006 歳差、IAU 2000B 章動、必要箇所の IAU 1982 恒星時回転、角度定数、
ベクトル・行列ヘルパー、従来天体アダプタも公開します。未知の座標系や未対応の変換経路は
エラーになります。

2天体を基準にした共回転座標変換は[3.3 プレビュー](#33-プレビュー)を参照してください。

### `@lizard-isana/orb/geodesy`

このサブパスには純粋な WGS-84 測地/ECEF/ENU 変換があります。地点は緯度・経度を
ラジアン、`height` を km で指定します。ECEF と ENU ベクトルは km、地平方位角と
仰角はラジアンです。

`@lizard-isana/orb/vocab` は量、単位、座標系、中心、補正、効果、出典の統制名と
検証ヘルパーを公開します。構造化メタデータの保存や交換にはこのトークンを使って
ください。

## 構造化 Kepler 伝播

`@lizard-isana/orb/kepler` は `propagateTwoBody`（別名 `propagateKepler`）、
`elementsToState`、
`stateToElements`、`stumpffC`、`stumpffS`、一般的な `GM` 値を公開します。

```js
import { GM, propagateTwoBody } from '@lizard-isana/orb/kepler';

const next = propagateTwoBody(
  [7000, 0, 0],
  [0, 7.5, 1],
  600,
  GM.earth
);
```

構造化ソルバーは km、km/s、秒、ラジアン、km³/s² を使います。楕円・放物線・双曲線
運動を、上限付きの一つの universal variable 経路で扱います。物理的に不正な入力や
非収束はエラーになります。これは摂動なしの二体伝播であり、地球衛星の力学モデルでは
ありません。

状態と軌道要素の往復には、構造化 `stateToElements()` を推奨します。円軌道・赤道軌道
の特異点では `raan` や `argumentOfPeriapsis` を0とし、残る角に物理的な経度を持たせる
規約を定義しています。互換 `Orb.Cartesian` も同じ規約を使い、角度を度で返します。

## 構造化 Earth/Sun と observer

`@lizard-isana/orb/models/earth-epv00` は `earthEpv00` と `sunEpv00` を公開
します。このモデルは JPL DE405 に適合した ERFA EPV00 調和級数に基づき、
1900〜2100 年の有効範囲と約1秒角の出典精度を保持します。任意のモデルであり、ルート
API の従来 Earth/Sun モデルを置き換えません。

緯度・経度はラジアン、WGS-84 楕円体からの高さは `height` に km で指定します。

`v3` ブランチのリポジトリ直下で `node supplement/sky-and-iss.mjs` を実行すると、
リゲルの方向と観測地点から見た ISS の相対位置を、同じ東・北・上（ENU）座標系で比較できます。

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

`observe` の第3引数は省略できます。省略時は正確に次と同じです。

```js
{
  frameModel: 'iau2006-2000b',
  lightTime: false,
  aberration: false,
  refraction: false,
  meta: false
}
```

したがって既定値は現代的な座標変換と測心ベクトル差を使いますが、幾何学的かつ
大気差なしです。光行時間、年周光行差、大気差はそれぞれ明示的に有効化します。大気差
の気圧は hPa、気温は摂氏です。補正式の係数を正に保つため、気温には
−273 °C より大きい値を指定してください。

観測角はラジアン、距離は km です。`range` は観測者から対象まで、
`geocentricDistance` は地心から対象までの距離です。`meta: true` では量、単位、
座標系、中心、適用した補正、モデル出典、モデルが提供する精度、無視した効果を記述
します。このパイプラインは日周光行差、重力による光の偏向、極運動を実装しません。

## 構造化イベント

`@lizard-isana/orb/events` は上限付き探索、出・没・南中、月の離角・主要位相・月齢、
衛星パスを提供します。すべての時刻入力とイベント時刻は `AstroInstant`、公開角度は
ラジアンです。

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

出没の既定値は、0 ラジアンの地平線を天体中心が幾何学的に通過する時刻です。衛星
パスも最小仰角 0 が既定値です。標準大気差、太陽・月の平均視半径、慣用地平線は
`HORIZON_CONSTANTS` で公開しますが、いずれも暗黙には選びません。合成済みの慣用
地平線と、同じ大気差または視半径補正を重ねて指定しないでください。

`transit` は測心時角が0になる上方の子午線通過です。移動天体では時刻がずれることの
ある仰角最大を「南中」とは定義しません。衛星パスの `culmination` は引き続き、その
パス区間内の最大仰角です。

探索関数は `stepSeconds`、`toleranceSeconds`、`maxIterations`、
`maxEvaluations` を受け付けます。step は粗い区間分割、tolerance は絞り込み後に許す
時間幅です。評価回数の上限超過や、反復上限までに許容幅へ収束しない場合は、未収束値を
正常結果にせず例外を投げます。交差探索の端点規則は `(from, to]`、`findMaximum()` は
両端を含み、端点に隣接する候補も含めて、検出したすべてのピークを絞り込んで
比較します。標本化と全候補の絞り込みで評価回数の上限を共有します。区間内の標本が閾値と
ちょうど等しい場合は、その両側にある最も近い非ゼロ標本の符号が異なるときだけ交差です。
閾値に接するだけならイベント区間を分割しません。衛星パスは探索許容幅より長い正の
継続時間を必要とするため、`to` ちょうどの出現は長さ0のパスとして返しません。
`from` ですでに閾値より上なら、出現側をクリップしたパスとして返します。

`findLocalMaxima()` は最初・最後の標本区間内も含め、探索区間内部の局所的な極大を
返します。単調な区間の端点は局所極大として扱いません。イベント検出は標本化に基づく
ため、1回の粗い刻みの中に複数の交差や極大が含まれる場合は分離できないことがあります。
検出すべき最も短い現象よりも `stepSeconds` を短く指定してください。

パス結果は仰角を `geometric` または `refracted` と表示します。
`opticalVisibility` と `sunlight` は `not-computed` です。幾何学的なパスは衛星が
照明されている、または目視できるという意味ではありません。

## 構造化 SGP4 の意味

`@lizard-isana/orb/sgp4` は純粋な TLE/OMM パーサーと `createSatellite` を公開
します。

```js
import { createSatellite } from '@lizard-isana/orb/sgp4';

const satellite = createSatellite({
  line1: '1 25544U 98067A   20014.52632156  .00016717  00000-0  10270-3 0  9015',
  line2: '2 25544  51.6423  33.7380 0004871 130.9389 229.2183 15.49556564  8038'
});
const state = satellite.state(AstroInstant.fromISO('2020-01-14T12:37:54Z'));
const subpoint = satellite.geodetic(AstroInstant.fromISO('2020-01-14T12:37:54Z'));
```

`state()` は地球中心 TEME の状態を km と km/s で返します。`geodetic()` は SGP4
で必要な TEME→ECEF 経路を使い、WGS-84 の緯度・経度・高さをラジアン・ラジアン・
km で返します。

TLE の値は SGP4 平均軌道要素であり、瞬時の接触軌道要素ではありません。伝播には、
要素がそのモデルに適合されているため WGS-72 重力定数を使い、WGS-84 は測地変換に
だけ使います。`B*` は SGP4 の抗力項であり、物理的な弾道係数ではありません。TLE は
固定幅の数字形式と Alpha-5 形式、OMM は最大9桁の整数カタログ番号に対応します。
`createSatellite()` と `parseOmm()` は、OMM の要素名を使いつつ
`CCSDS_OMM_VERS`、`CENTER_NAME`、`REF_FRAME`、`TIME_SYSTEM`、
`MEAN_ELEMENT_THEORY` を省略することのある CelesTrak GP JSON も受け付け、
Earth／TEME／UTC／SGP4 の規約を補います。それ以外の不完全な OMM 風入力は検証で
拒否します。TLE 2行は同一物体を示す必要があり、不正な欄は説明的なエラーになります。
チェックサムは既定では任意です。`{ validateChecksum: true }`
で有効化するか、チェックサム関数を直接呼び出してください。

SGP4 の経過分は参照実装の UTC 的なユリウス日規約に従い、TT 座標差ではなく
`AstroInstant.differenceSeconds()` と同じ Unix 的な経過秒を使います。移植元
python-sgp4 の MIT 通知は `src/sgp4/LICENSE-python-sgp4` に同梱し、単独配布可能な
ビルド済みバンドルにも表示します。

SGP4 の誤差は要素の経過時間と軌道条件により増大します。新しい要素を使い、その元期を
保持し、運用状況に合わせて予測を検証してください。orb.js はすべてに共通する
「N日間有効」という期間を定めません。

## 任意の完全版 VSOP87A データ

既定 UMD バンドルを小さく保つため、完全版の惑星係数モジュールは別に公開します。
必要な天体だけを import して登録します。

```js
import * as Orb from '@lizard-isana/orb';
import { MARS_FULL_COEF } from '@lizard-isana/orb/vsop87a/mars';

Orb.registerVSOP87A('Mars', MARS_FULL_COEF);
const mars = new Orb.Mars({ vsop87a: 'full' });
```

Mercury、Venus、Earth、Mars、Jupiter、Saturn、Uranus、Neptune のモジュールが
あります。係数の一次データはリポジトリ内に保持し、生成の再現性を検証しています。
完全版は級数の打ち切りによる誤差を減らします。光行時間と年周光行差の補正は別に指定します。

完全版の登録確認には `hasVSOP87A(name, 'full')` を使います。3.2 では内部で係数を
グループ化しています。`resolveVSOP87ACoefficients(name)` で短縮版を取得すると、その天体の
係数を従来の5列の配列に展開します。配列の編集を反映するため、作成済みのインスタンスも
以後は展開した表を使い、計算速度が下がる場合があります。完全版は登録した配列をそのまま返します。

### 完全版でどこまで精度が上がるか

[VSOP87](https://github.com/ctdk/vsop87/blob/master/vsop87.txt#L254-L280)
は JPL の惑星暦 DE200 に合わせて軌道定数を決めています。全項を使ってもこの定数は同じです。
地球と対象惑星を完全版にし、両補正を有効にして、2000年1月から2030年1月まで
30か月ごとの13時点で地心距離を比較しました。Horizons の DE441 との絶対差は
天王星で最大約6,900 km、海王星で最大約10,100 km でした。これは標本内の最大値で、
誤差の上限を保証する値ではありません。それぞれ差が最大になった日の同時刻の幾何距離を
調べると、差の大部分は DE200 と DE441 の間にすでにありました。

惑星軌道を俯瞰する場合は表示縮尺に応じて係数表を選べます。フライバイを拡大表示する場合は、
ミッション提供の軌道データや [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) で
探査機と対象天体の時刻・中心・座標系・時刻系・補正条件をそろえます。

## 方向の精度と検証期間

JPL HorizonsのDE441を基準に、二つの方向の角距離を秒角で示します。RMSはその二乗平均平方根、最大は標本中の最大値です。表の期間は最初と最後の標本の日付です。期間内の全時刻での誤差上限は保証していません。

### 地心の幾何学的方向

地球と対象の両方に短縮版VSOP87Aを使い、同じTDBで黄道J2000の位置の差を求めました。光行時間と年周光行差は含みません。1500〜2500年は係数の選定に使った期間です。

| 天体 | 検証期間 | 標本数 | RMS（秒角） | 最大（秒角） |
|---|---|---:|---:|---:|
| 水星 | 1990-01-17 – 2040-01-17 | 201 | 0.083 | 0.097 |
| 火星 | 2000-01-01 – 2026-12-01 | 324 | 0.097 | 0.205 |
| 木星 | 1990-01-17 – 2040-01-17 | 201 | 0.267 | 0.383 |

### 地心の視方向

短縮版VSOP87Aの惑星とEPV00の地球を使い、`geocentricState` で光行時間と年周光行差を有効にしました。当日赤道・当日分点で、30か月ごとに12時UTCの方向を比較しました。

| 天体 | 検証期間 | 標本数 | RMS（秒角） | 最大（秒角） |
|---|---|---:|---:|---:|
| 水星 | 2000-01-01 – 2030-01-01 | 13 | 0.061 | 0.105 |
| 金星 | 2000-01-01 – 2030-01-01 | 13 | 0.092 | 0.158 |
| 火星 | 2000-01-01 – 2030-01-01 | 13 | 0.135 | 0.247 |
| 木星 | 2000-01-01 – 2030-01-01 | 13 | 0.315 | 0.413 |
| 土星 | 2000-01-01 – 2030-01-01 | 13 | 0.292 | 0.434 |
| 天王星 | 2000-01-01 – 2030-01-01 | 13 | 0.666 | 1.263 |
| 海王星 | 2000-01-01 – 2030-01-01 | 13 | 1.229 | 1.606 |

### 東京での方位角・仰角から求めた方向

北緯35.658度、東経139.741度、高度25 mで、18日0時から19日0時まで6時間ごと（UTC）に比較しました。`observe` に太陽は `sunEpv00`、月は `adaptLegacyMoon(new Orb.Luna())` を渡し、光行時間と年周光行差を有効にしました。大気差は含みません。この1日の結果から他の季節や地点の精度は判断できません。

| 天体 | 検証期間 | 標本数 | RMS（秒角） | 最大（秒角） |
|---|---|---:|---:|---:|
| 太陽 | 2026-07-18 – 2026-07-19 | 5 | 0.199 | 0.215 |
| 月 | 2026-07-18 – 2026-07-19 | 5 | 7.982 | 8.403 |

## モデル・精度・省略する効果

精度は係数表だけでなく、計算パイプライン全体で決まります。次の記述はモデルの範囲を
示すもので、すべての年代・配置に一つの誤差上限を保証するものではありません。

- 互換 Sun と Moon は従来の orb.js/Meeus 系モデルを使います。Moon の級数は
  打ち切り版で、互換章動は短い近似です。
- 互換惑星は既定で短縮版 VSOP87A を使い、完全版テーブルは任意です。互換の赤経赤緯
  は従来の視位置規約を使い、現代的な補正をすべて含むわけではありません。
- 構造化 observer は IAU 2006 歳差、IAU 2000B 章動、必要箇所の IAU 1982
  地球回転、WGS-84 観測地点形状を使います。光行時間、年周光行差、大気差は明示的な
  スイッチです。
- EPV00 は出典、有効範囲、出典上のおよその精度を保持します。有効範囲外への外挿は
  新たな精度保証にはなりません。
- SGP4/SDP4 は参照ベクトルで検証していますが、実際の予測誤差は要素セットと元期からの
  経過時間に強く依存します。

結果に明記されない限り、orb.js は極運動、日周光行差、重力による光の偏向、大気減光、
光害、地形の地平線、衛星の可視性をモデル化しません。

## v3.0 から v3.1 への移行

v3.1 はパッケージルート API を維持し、`/time`、`/frames`、`/geodesy`、
`/vocab`、`/kepler`、`/models/earth-epv00`、`/observer`、`/events`、
`/sgp4` サブパスを追加します。任意の完全版 VSOP モジュールと、堅牢化した TLE/OMM
パーサーも追加します。

互換経路の意図的な修正には、WGS-84 観測地点高度の扱いと、未対応または曖昧な観測入力
に対する明示的なエラーがあります。正当な従来入力形式はテストで維持しています。非常に
大きい観測地点高度を使うアプリケーションでは観測結果を見直してください。通常の地表
付近では修正量は小さいものです。

互換呼び出しに構造化補正オプションが暗黙に有効化されることはありません。v2 からの
移行では、配布、時刻処理、歳差、距離単位、測心観測の意味も異なるため、独立した
[v2.4.1→v3.1 移行ガイド](migration-v2-to-v3.1.ja.md) を参照してください。

## エラーと再現性

構造化 API は有限値、統制語彙、物理範囲、未知のオプション、変換経路、探索上限を
検証します。投げられたエラーを、推測値へ置き換えず、不正入力または未対応モデルの通知
として扱ってください。

再現可能な作業では、パッケージバージョン、UTC 時刻と関連する時刻系入力、座標系、
中心、単位、モデルオプション、観測地点、補正、TLE/OMM 元期を記録してください。
現在時刻に依存するテストは避けてください。

## 3.2 — 暦の補間と平均軌道要素

3.2 で追加した ES モジュールです。以下は基準面の極を指定した合成データの例です。
Horizonsを使う場合は惑星中心の幾何学的なデータを選び、同じ出典のGMを使います。
角度は平均運動の分子も含めて度からラジアンに変換します。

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

位置・速度が短い間隔で並んでいるときは三次エルミート補間を使います。
速度は補間した位置の時間微分です。接触軌道要素の場合は前後の状態を指定時刻まで
二体伝播して余弦の重みで合成し、速度には重みの時間微分も含めます。
返り値は `{ jd, center, frame, timeScale, units, r, v }` です。

時刻は昇順のユリウス日で、`tt` か `tdb` に統一します。中心は共通とし、
座標系は `ecliptic-j2000` または `equatorial-j2000`、角度はradを使います。
`KM-S` の入力はkm、秒、km³/s²、rad/s、`AU-D` はau、日、au³/日²、rad/日です。
出力はKM-Sです。`jd` と任意の `periapsisJD` はどちらも日のままです。
`mu` には中心天体の重力パラメータを渡します。

標本時刻では状態のコピーを返し、範囲外では例外を投げます。軌道変更の直後の行に
`breakBefore: true` を指定するか、`maxGapSeconds` で間隔の上限を決めると、
その区間内の照会を拒否します。無指定なら隣接する全行を結びます。速度が急変する
区間では1時間の間隔でも大きな誤差が出ます。原点を変える場合は時刻、時刻系、軸、
単位をそろえます。例えば日心の火星と火星中心のフォボスの `r` 同士、`v` 同士を
成分ごとに足すと日心のフォボスになります。

光行時間補正でTTの状態ベクトルを補間するとき、絶対ユリウス日を一つの数値に丸めると
反復が収束しないことがあります。回避策として、標本と照会の両方で
`const [a, b] = time.jd2parts('tt')` から `(a - 2451545) + b` を計算し、
補間器の内部だけでJ2000からの日数を使えます。`time.jd('tt') - 2451545` では
失った桁は戻りません。返す状態の `t` には元の `AstroInstant` を使い、放射時刻まで
標本を用意します。観測日付近を原点にすると、丸めで `maxGapSeconds` ちょうどの
区間が欠測と判定される場合があります。

描画用の平均要素には、指定した推定期間内で少なくとも1公転を覆う、連続した
楕円軌道の接触要素を8件以上渡します。各行の `meanMotion` または共通の
`meanMotionPrior` を入力単位で指定し、標本間の公転回数を決めます。疎な標本では
事前値によって周回数を誤るため、別の時刻でも確認します。`pole` は入力座標系での
極方向です。省略時は実効的な極を推定します。逆行軌道を区別するには極の向きを
指定してください。極と `fixed: true` を指定すると楕円の向きを固定します。

形式バージョン1のモデルは先頭のJD、単位極ベクトル、基準軸、一定の形状と傾斜、
初期角と各角速度（rad/s）を保持します。局所x軸は `referenceAxis` で選ぶ
座標軸（0、1、2）と極の外積を正規化した方向、y軸は極とx軸の外積です。
`fit.rmsKm`、`fit.maxKm` と `fit.warnings` を確認してください。短い期間では
極の推定が不安定です。円軌道や赤道面内の軌道では個別の角度が一意に決まりません。
反復上限 `maxIterations` は既定120回、指定範囲は1〜400回です。不正な値、
周回数の曖昧さを検出した場合、非収束時は例外になります。収束しても将来の精度は
保証されません。

衛星の位置 `r` はkmです。一つの `ellipse` に対して離心近点角をradで一周させると
軌道線を描けます。表示時刻を変えたら向きも更新します。推定期間外は明示的に
`{ extrapolate: true }` を指定し、`extrapolated` を確認します。
SGP4の平均要素とは別の描画用モデルです。

### 3.1.3 からの移行

- `@lizard-isana/orb/kepler` の推奨名は `propagateTwoBody` です。
  `propagateKepler` は同じ関数を参照し、診断用の名前も維持します。
- `Orb.Kepler.xyz` には元のUTCのDateをそのまま渡します。TTの元期には
  `new Orb.Time(date).jd_tt()` を使います。TDBの表ではTDB同士の差を取ります。
  TTでTDBを近似すると周期的な差を無視します。汎用のTT・TDB変換は提供していません。
- 短縮版VSOP87Aは1500〜2500年を対象に項数を保って再選定したため数値が変わります。
  地球の完全版を登録後、`new Orb.Mars({ earthVsop87a: 'full' })` で赤経・赤緯の
  地球だけを完全版にできます。火星も完全版にする場合は登録して `vsop87a: 'full'`
  も指定します。J2000では `Orb.EclipticToEquatorialJ2000({date, ecliptic: mars.xyz(date), earthVsop87a: 'full'})`
  を使います。未登録時は例外となり、既定はどちらも短縮版です。

## 3.3 プレビュー

以下の例には `v3` ブランチの開発版が必要です。公開版 3.2.1 には含まれません。
開発版のリポジトリ直下に例を `rotating.mjs` として保存し、`node rotating.mjs` で実行できます。

### 2天体の共回転座標系

`/frames` の `createRotatingFrame()` は、2天体の位置と相対運動から時刻ごとに
共回転座標系を作ります。`/vocab` の `FRAMES` にも `rotating` が加わります。
変換には作成したフレームの `transform()` と `inverseTransform()` を使います。

太陽を原点にして、地球をほぼ `[1, 0, 0]` に置く例です。
正規化した地球の位置、日心座標に戻した地球の位置（km）、太陽と地球の中点の
日心座標（km）を順に出力します。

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

- `origin` は `'earth'` などの中心名、または `name` と `state(instant)` を持つ天体です。
  `reference` は原点から見た状態、または原点天体と同じ中心からの状態を返す天体です。
  変換対象は名前付きの基準天体を中心にした状態でも指定できます。
  各天体には同じ時刻の幾何学的な状態を km と km/s で与えます。天体名の自動検索は行いません。
- +X は原点から基準天体へ、+Z は相対角運動量の方向へ向け、右手系になるように +Y を決めます。
  相対速度が得られない場合は、前後30秒の位置を赤道 J2000 にそろえて差分を取ります。
  前後の秒数は `differenceSeconds` で指定できます。両時刻の位置が必要です。
  2天体が同じ位置にある場合や純粋な動径運動の場合は軸を決定できません。
- `frame.transform(state)` は `state.t` を使います。戻り値は `r`、`t`、`center`、
  `frame: 'rotating'` を持ち、既定の単位は `unit: 'kilometer'` です。
  `normalizeDistance: true` ではその時刻の天体間距離で割り、`unit: 'dimensionless'` とします。
  正逆ともに位置だけを変換します（`v: null`）。同じフレームの `inverseTransform(position)` で
  元の中心と軸に戻せます。`{ t, r }` を直接与えた場合は設定した尺度で解釈し、
  指定した原点を中心とする赤道 J2000 の状態を km で返します。
- 同一時刻の複数の位置には `frame.at(instant)` を再利用できます。
  その `transform` と `inverseTransform` は時刻が固定され、逆変換の入力は `{ r }` だけでも使えます。
  時刻を明示した場合は入力と一致する必要があります。`axes.distanceKm` は天体間距離、
  `axes.matrix` は原点からの赤道 J2000 ベクトルを共回転軸に移す回転行列です。
  行列には原点の移動や距離の正規化を含みません。

## ライセンス

MIT — [MIT-LICENSE](MIT-LICENSE) を参照してください。
