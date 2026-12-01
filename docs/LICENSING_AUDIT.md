# TQ Shreds — Software Licensing & Third-Party Attribution Audit

**Document type:** Audit and recommendation (proposal only — nothing applied)
**Audit date:** 2026-11-30
**Repository:** `C:\AI-Tools\TQShreds`
**Branch / HEAD:** `repo/github-setup` / `2f2fe9f`
**Artifact under audit:** `release/tq-shreds-0.1.0.apk` (Stage 16, frozen)
**Status:** PROPOSAL — no `LICENSE` file created, no README change, no rebuild, no commit.

Findings are tagged:

- **VERIFIED** — directly observed in the repository, the installed package metadata, the Gradle cache, or the APK bytes.
- **LIKELY** — consistent with several independent observations but not proven to the byte.
- **UNCERTAIN** — requires the owner's input or professional legal advice.
- **BLOCKER** — prevents lawful public APK distribution until resolved.

---

## 1. Executive summary

**The software is clean; the artwork is not; the notices are missing.**

1. **No copyleft code ships in the APK (VERIFIED).** All 757 JavaScript packages and all 149 Maven coordinates in `releaseRuntimeClasspath` are permissive (MIT, ISC, BSD-2/3-Clause, Apache-2.0, BlueOak-1.0.0, Unlicense, 0BSD, Python-2.0, plus two MIT/CC0 and one MIT/Apache-2.0 disjunctions) or permissive-with-a-file-level-copyleft data file (the Public Suffix List, MPL-2.0). There is **no GPL-only, no LGPL and no AGPL component** anywhere in the dependency graph.
2. **The single GPL-looking package is a false alarm (VERIFIED).** `node-forge@1.4.0` is dual-licensed `(BSD-3-Clause OR GPL-2.0)`, is a build-time dependency of `@expo/cli`, and does **not** appear in the release bundle (0 byte-level hits in the 3.59 MB Hermes bundle).
3. **MPL-2.0 data does ship (VERIFIED).** `okhttp3/internal/publicsuffix/publicsuffixes.gz` plus its `NOTICE` are inside the APK. MPL-2.0 is file-level copyleft: it constrains that data file, not the application.
4. **The APK currently ships no aggregated third-party notices (VERIFIED).** MIT requires the copyright + permission notice to accompany copies; Apache-2.0 requires a copy of the licence and NOTICE retention; BSD-3 requires the notice in binary-distribution materials. The only licence texts inside the APK today are `META-INF/androidx/annotation/annotation/LICENSE.txt` and the OkHttp public-suffix `NOTICE`. **Redistributing this APK as-is is a compliance gap — a BLOCKER for public distribution, though a mechanically fixable one.**
5. **The logo is a rights problem, not a licence problem (VERIFIED visual, UNCERTAIN legal).** The mark places a four-star Dragon Ball inside the "O" of "TQ" and uses a Dragon Ball Z-style wordmark. The repository documents no origin, creator, commission or licence for `Final_logo.png`. It is used as the launcher icon, the adaptive icon, both splash images and the in-app header. **Shipping this branding in a public APK is a BLOCKER until provenance is documented or the mark is cleared/replaced.**
6. **The repository has no licence at all today (VERIFIED).** No `LICENSE`, `NOTICE`, `COPYING` or `THIRD-PARTY` file exists at HEAD or in the working tree (outside `node_modules/`). `package.json` has no `"license"` field and sets `"private": true`. Absent a licence, default copyright applies: others may view the public GitHub repository but have no right to copy, modify or redistribute it.

**Recommendation (not applied):** **Apache License 2.0 for the source code**, with the brand assets explicitly carved out, and a shipped `THIRD-PARTY-NOTICES` file plus an in-app Licences screen. Rationale in §10. The logo must be resolved **before** any public APK release, whichever code licence is chosen.

| Metric | Count |
|---|---|
| JavaScript packages installed (`node_modules`, name@version records) | **757** |
| Distinct names reachable from production dependencies | **491** (498 name@version rows) |
| Names reachable only from dev/build dependencies | **266** |
| Direct production dependencies declared | **17** |
| Direct dev dependencies declared | **4** |
| Maven coordinates in `releaseRuntimeClasspath` | **149** |
| Total dependency records audited | **906** |
| Bundled image assets authored for this app | **8 files** |
| GPL-only / LGPL / AGPL findings | **0** |
| Dual-licensed packages offering a GPL option | **1** (`node-forge`, build-only, not shipped) |
| MPL-2.0 components | **4** (3 build-only, 1 data file shipped) |
| APK compliance blockers identified | **2** (missing notices; logo provenance) |

---

## 2. Repository and audit scope

### 2.1 Repository state at audit time (VERIFIED)

```
HEAD        2f2fe9f    branch repo/github-setup
staged      0 files
uncommitted Stage 2–16 work, unchanged by this audit
```

Nothing was staged, committed, stashed, reset or cleaned. The only file this audit creates is `docs/LICENSING_AUDIT.md`.

`signing/tq-shreds-release.jks` and `signing/keystore.properties` were **not** read, printed, copied or modified. Signing material is irrelevant to copyright licensing; it matters only for update continuity and is already covered by `docs/RELEASE_GUIDE.md`.

### 2.2 What is tracked and what is generated

| Path | Tracking | Relevance to licensing |
|---|---|---|
| `src/`, `assets/`, `app.json`, `package.json` | Untracked working-tree changes / tracked as noted in `docs/PROJECT_CONTEXT.md` §6 | The copyrightable work and its declared dependencies |
| `android/` | **Gitignored** (prebuild-generated) | Generated Gradle project; not part of the source distribution as-is |
| `release/` | **Gitignored** | The distributed binary |
| `signing/` | **Gitignored** | Secrets; out of scope |
| `dist/` | **Gitignored** (`.gitignore:4`) | `expo export` output used for bundle inspection |
| `docs/` | Untracked | Project knowledge base |

### 2.3 Method

1. Recursive metadata + licence-file sweep of every directory under `node_modules` (757 records).
2. `npm ls --omit=dev --all --json` to establish the production graph (491 names / 498 rows).
3. `./gradlew app:dependencies --configuration releaseRuntimeClasspath` for the Android runtime graph (149 coordinates).
4. For each Maven coordinate: extract `LICENSE`/`COPYING`/`NOTICE` from the cached `.aar`/`.jar`, and fall back to the `.pom` `<licenses>` block when the archive carries no licence file.
5. Direct inspection of `release/tq-shreds-0.1.0.apk` as a ZIP: `classes.dex` (5,775,480 bytes), `lib/<abi>/*.so`, `assets/index.android.bundle` (3,590,904 bytes), `res/` (949 entries), `META-INF/`.
6. Byte-level presence/absence scanning of the Hermes bundle and `classes.dex` for package-name, class-path and licence markers.
7. Reading of `android/gradle.properties` and `android/app/build.gradle` to establish R8/shrinking behaviour.
8. Visual inspection of `Final_logo.png` and all derived brand assets; PNG chunk/metadata analysis; SHA-256 comparison.
9. Upstream licence confirmation for the metadata-ambiguous packages (Hermes, Brotli, Bolts, OkHttp public-suffix list, Expo Router).

### 2.4 Coverage limits

- No full Metro module-graph dump was produced. Bundle membership is established from (a) the imports actually present in `src/`, (b) the native libraries physically in the APK, and (c) byte-level **absence** proofs for every copyleft/permissive-odd package. Absence proofs are conclusive; presence inferences are labelled **LIKELY** unless a class path or licence text was found in the APK.
- R8 stripped unused Java/Kotlin classes (see §7.2). Obligations are assessed against what the APK physically contains, with a conservative overlay for anything that could return on a future build.
- This audit is not legal advice and does not constitute a legal opinion (§12).

---

## 3. Direct dependency licence inventory

### 3.1 Application dependencies (`dependencies`, 17 declared)

All 17 are **MIT** except TypeScript in dev. Every licence below was read from the installed package's own `LICENSE` file.

| Package | Installed | Licence | Licence source | In APK? |
|---|---|---|---|---|
| `expo` | 58.0.17 | MIT | `node_modules/expo/LICENSE` | Yes — native shell + JS runtime |
| `expo-constants` | 58.0.13 | MIT | package `LICENSE` | Yes |
| `expo-document-picker` | 58.0.5 | MIT | package `LICENSE` | Yes (SAF backup import) |
| `expo-file-system` | 58.0.14 | MIT | package `LICENSE` | Yes |
| `expo-linking` | 58.0.14 | MIT | package `LICENSE` | Yes |
| `expo-navigation-bar` | 58.0.4 | MIT | package `LICENSE` | Yes |
| `expo-router` | 58.0.25 | MIT | **package ships no LICENSE file**; upstream `expo/expo` `packages/expo-router/LICENSE` confirms MIT | Yes |
| `expo-splash-screen` | 58.0.15 | MIT | package `LICENSE` | Yes |
| `expo-sqlite` | 58.0.13 | MIT | package `LICENSE` | Yes + `libexpo-sqlite.so` |
| `expo-system-ui` | 58.0.7 | MIT | package `LICENSE` | Yes |
| `react` | 19.3.0 | MIT | package `LICENSE` | Yes |
| `react-dom` | 19.3.0 | MIT | package `LICENSE` | No — declared but never imported by `src/` (**LIKELY** absent) |
| `react-native` | 0.88.0 | MIT | package `LICENSE` | Yes — `libreactnative.so` + dex |
| `react-native-reanimated` | 4.7.1 | MIT | package `LICENSE` | Yes — `libreanimated.so` |
| `react-native-safe-area-context` | 5.10.1 | MIT | package `LICENSE` | Yes |
| `react-native-screens` | 4.30.0 | MIT | package `LICENSE` | Yes — `librnscreens.so` |
| `react-native-worklets` | 0.13.0 | MIT | package `LICENSE` | Yes — `libworklets.so` |

**Attribution requirement:** MIT — reproduce the copyright notice and permission notice in copies/substantial portions. No source-disclosure obligation.

### 3.2 Development dependencies (`devDependencies`, 4 declared)

| Package | Installed | Licence | Source | In APK? |
|---|---|---|---|---|
| `@types/react` | 19.3.0 | MIT | package `LICENSE` | No (types only) |
| `eslint` | 9.39.5 | MIT | package `LICENSE` | No |
| `eslint-config-expo` | 58.0.4 | MIT | package `LICENSE` | No |
| `typescript` | 6.0.3 | Apache-2.0 | package `LICENSE.txt` | No (compiler only) |

### 3.3 Expo configuration

`app.json` contains no `license`, `author` or `owner` field (VERIFIED). `package.json` contains **no** `"license"` field and sets `"private": true` (VERIFIED). `"private": true` is npm publish protection, **not** a licence.

---

## 4. Transitive dependency findings

### 4.1 JavaScript graph — 757 installed records

| Licence | All 757 | Production 498 |
|---|---|---|
| MIT | 665 | 443 |
| (MIT OR CC0-1.0) | 2 | 2 |
| ISC | 39 | 23 |
| Apache-2.0 | 20 | 6 |
| (MIT OR Apache-2.0) | 1 | 1 |
| BSD-3-Clause | 7 | 6 |
| BSD-2-Clause | 8 | 2 |
| BlueOak-1.0.0 | 6 | 6 |
| MPL-2.0 | 3 | 3 |
| Unlicense | 2 | 2 |
| 0BSD | 1 | 1 |
| CC-BY-4.0 | 1 | 1 |
| Python-2.0 | 1 | 1 |
| (BSD-3-Clause OR GPL-2.0) | 1 | 1 |
| **Total** | **757** | **498** |

No package lacks a `license` field (VERIFIED — the "no licence field" query returned zero rows).

### 4.2 Production packages outside MIT/ISC/BSD

| Package | Version | Licence | Scope | In APK? |
|---|---|---|---|---|
| `argparse` | 2.0.1 | Python-2.0 | build-only (via `@expo/cli`) | **No** — 0 hits |
| `big-integer` | 1.6.52 | Unlicense | build-only | **No** — 0 hits |
| `caniuse-lite` | 1.0.30001819 | CC-BY-4.0 | build-only (`browserslist` via `@expo/metro-config`) | **No** — 0 hits |
| `glob` | 13.0.6 | BlueOak-1.0.0 | build-only | **No** (the 179 "glob" hits in the bundle are the substring "global") |
| `lightningcss` (+ `-linux-x64-gnu`, `-linux-x64-musl`) | 1.33.0 | MPL-2.0 | build-only (`@expo/metro-config`) | **No** — 0 hits |
| `lru-cache`, `minimatch`, `minipass`, `path-scurry`, `sax` | 11.5.3 / 10.2.6 / 7.1.3 / 2.0.2 / 1.6.1 | BlueOak-1.0.0 | build-only | **No** — 0 hits |
| `node-forge` | 1.4.0 | (BSD-3-Clause OR GPL-2.0) | build-only (`@expo/cli`, `@expo/code-signing-certificates`) | **No** — 0 hits |
| `stream-buffers` | 2.2.0 | Unlicense | build-only | **No** — 0 hits |
| `detect-libc`, `exponential-backoff`, `baseline-browser-mapping` | 2.1.2 / 3.1.3 / 2.11.31 | Apache-2.0 | build-only | No |
| `jsc-safe-url` | 0.2.4 | 0BSD | build-only | No |
| `fb-dotslash` | 0.5.8 | (MIT OR Apache-2.0) | build-only | No |

"Build-only" here means *reachable from `dependencies` but executed only by the Node CLI or Metro during the build*; none of these package names occurs anywhere in the shipped Hermes bundle.

**Licence text check on the ambiguous ones:**

- `node-forge/LICENSE` (read in place): *"You may use the Forge project under the terms of either the BSD License or the GNU General Public License (GPL) Version 2… The BSD License is recommended for most projects."* — a genuine disjunction, and BSD-3-Clause is the applicable arm here.
- `lightningcss/LICENSE` is MPL-2.0 (build tool; never redistributed).
- `caniuse-lite` CC-BY-4.0 applies to the browser-support dataset, which is not shipped.

### 4.3 Runtime packages that are actually shipped (LIKELY unless marked)

Confirmed by native library, class path or licence text inside the APK:

`expo`, `expo-constants`, `expo-file-system`, `expo-linking`, `expo-modules-core` 58.0.24, `expo-router`, `react`, `react-native`, `react-native-reanimated`, `react-native-safe-area-context`, `react-native-screens`, `react-native-worklets`, `@react-native-masked-view/masked-view` 0.3.2 — all **MIT**.

All other production packages are Metro/build tooling that never reaches the device.

### 4.4 Maven graph — 149 coordinates in `releaseRuntimeClasspath`

| Licence | Coordinates |
|---|---|
| Apache-2.0 | 96 |
| MIT | 52 |
| POM says "BSD License" (upstream is MIT) | 1 |
| **Total** | **149** |

**17 coordinates carry no POM `<licenses>` block.** Each was resolved from the artifact or upstream (VERIFIED):

| Coordinate | Resolved licence | Evidence |
|---|---|---|
| `com.facebook.react:react-native` | MIT | `facebook/react-native` `LICENSE` |
| `com.facebook.react:hermes-android` | MIT | `facebook/hermes` `LICENSE` (fetched: "MIT License, Copyright (c) Meta Platforms, Inc. and affiliates") |
| `expo.modules.asset:expo.modules.asset` | MIT | `expo/expo` packages |
| `expo.modules.router:expo.modules.router` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.documentpicker` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.filesystem` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.font` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.keepawake` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.linking` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.navigationbar` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.splashscreen` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.sqlite` | MIT | `expo/expo` packages |
| `host.exp.exponent:expo.modules.systemui` | MIT | `expo/expo` packages |
| `com.google.guava:listenablefuture` | Apache-2.0 | `google/guava` |
| `commons-codec:commons-codec` 1.10 | Apache-2.0 | ASF project; `META-INF/NOTICE.txt` present |
| `commons-io:commons-io` 1.4 | Apache-2.0 | ASF project; `META-INF/NOTICE.txt` present |
| `org.brotli:dec` 0.1.2 | MIT | `google/brotli` `LICENSE` (fetched: "Copyright (c) 2009, 2010, 2013-2016 by the Brotli Authors") |

**One metadata correction (VERIFIED):** `com.parse.bolts:bolts-tasks:1.4.0` declares `BSD License` in its POM, but the upstream `BoltsFramework/Bolts-Android/LICENSE` is **MIT**. Treat as MIT.

**Notable non-Apache/MIT coordinates:**

| Coordinate | Version | Licence |
|---|---|---|
| `com.squareup.zstd:zstd-kmp`, `-android`, `-okio`, `-okio-android` | 0.4.0 | Apache-2.0 (Square wrapper); the bundled Zstandard core is BSD-3-Clause |
| `org.brotli:dec` | 0.1.2 | MIT |
| `com.parse.bolts:bolts-tasks` | 1.4.0 | MIT (POM says BSD in error) |
| `io.github.expo.kolibri:kolibri-android`, `:runtime` | 0.2.3 | MIT |
| `com.facebook.fbjni:fbjni` | 0.7.0 | Apache-2.0 |
| `com.facebook.soloader:*` | 0.11–0.12 | Apache-2.0 |
| `com.facebook.fresco:*` (31 artifacts) | 3.7.0 | MIT |
| `com.facebook.yoga:proguard-annotations` | 1.19.0 | MIT |
| `com.facebook.infer.annotation:infer-annotation` | 0.18.0 | MIT |
| `com.squareup.okhttp3:okhttp` | 4.12.0 | Apache-2.0 **+ MPL-2.0 public-suffix data** |
| `org.jetbrains.kotlin:kotlin-stdlib*` | 2.2.20 | Apache-2.0 |
| `org.jetbrains:annotations` | 23.0.0 | Apache-2.0 |
| `org.jspecify:jspecify` | 1.0.0 | Apache-2.0 |
| `androidx.*`, `com.google.android.material` | — | Apache-2.0 (The Android Open Source Project) |

### 4.5 Native libraries physically in the APK (per ABI)

`libappmodules.so`, `libc++_shared.so`, `libexpo-modules-core.so`, `libexpo-modules-jsi.so`, `libexpo-modules-v2.so`, `libexpo-modules-worklets.so`, `libexpo-sqlite.so`, `libfbjni.so`, `libgesturehandler.so`, `libgifimage.so`, `libhermestooling.so`, `libhermesvm.so`, `libimagepipeline.so`, `libjsi.so`, `libnative-filters.so`, `libnative-imagetranscoder.so`, `libreact_codegen_rngesturehandler_codegen.so`, `libreact_codegen_rnscreens.so`, `libreact_codegen_safeareacontext.so`, `libreactnative.so`, `libreanimated.so`, `librnscreens.so`, `libstatic-webp.so`, `libworklets.so`, `libzstd-kmp.so` — for `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`.

Licence mapping: MIT (React Native, Hermes, Expo modules, Reanimated/Worklets, Screens, Gesture Handler, Safe Area, JSI), Apache-2.0 (fbjni, zstd-kmp wrapper, `libc++_shared` **with the LLVM exception**), BSD-3-Clause (Zstandard core inside `libzstd-kmp.so`), MIT (Fresco native transcoders).

### 4.6 Notice-bearing artifacts

A `NOTICE` file exists in only three of the 149 cached Maven artifacts: `okhttp` (public-suffix list), `commons-codec`, `commons-io`. Only the OkHttp one survives into the APK (see §7.3). On the JS side, only `xcode@4.0.0` (a dev-only `expo-splash-screen` dependency) ships a `NOTICE`, and it is not distributed.

---

## 5. Asset and branding inventory

### 5.1 Images authored for the project

| File | Dimensions | Size | SHA-256 (prefix) | Use in app | Provenance |
|---|---|---|---|---|---|
| `Final_logo.png` (repo root) | 1672×941 | 808,370 B | `a34c23a1ea71fe2f` | None (source of truth) | **UNCERTAIN** — untracked, no origin record |
| `assets/brand/tq-shreds-logo.png` | 1672×941 | 808,370 B | `a34c23a1ea71fe2f` | None (byte-identical duplicate — **VERIFIED**) | Same as above |
| `assets/brand/tq-shreds-logo-transparent.png` | 1134×767 | 307,637 B | `78cd47164c19cbb1` | Light-mode header logo | Derived in UI-polish pass; black field removed |
| `assets/brand/tq-shreds-logo-dark.png` | 1134×767 | 270,435 B | `a2af1fe280b9bf01` | Dark-mode header logo | Derived in Stage 15; neutral dark pixels recoloured white; orange artwork pixel-identical |
| `assets/brand/icon.png` | 1024×1024 | 198,134 B | `4ab3eb773dcf4c39` | Launcher icon | Generated in Stage 16 from the logo, cream field `#F8EEDB` |
| `assets/brand/adaptive-icon.png` | 1024×1024 | 151,073 B | `cb62798020d2b3a2` | Adaptive icon foreground | Generated in Stage 16, transparent, 58 % width inside safe zone |
| `assets/brand/splash-logo.png` | 1024×1024 | 250,250 B | `57b1fcf8ff4789a5` | Splash (light) | Generated in Stage 16 |
| `assets/brand/splash-logo-dark.png` | 1024×1024 | 225,980 B | `afff699f6d31df6e` | Splash (dark) | Generated in Stage 16 |

PNG chunk analysis found **no `tEXt`/`iTXt`/`zTXt` metadata** in any of the eight files — no embedded author, software or copyright string (VERIFIED).

**Visual content (VERIFIED by direct inspection):** a stylised "TQ" where the counter of the **Q** is filled with an orange sphere containing **four red stars**, arranged like a Dragon Ball; the "SHREDS" wordmark below uses a jagged manga/anime logotype treatment with an orange swoosh.

| Finding | Class |
|---|---|
| The mark depicts a four-star Dragon Ball and a Dragon Ball Z-style logotype | **VERIFIED** (visual) |
| This is a recognisable element of a third-party franchise (Dragon Ball — Bird Studio / Shueisha / Toei Animation) | **UNCERTAIN** — a legal characterisation requiring professional advice |
| The repository records no creator, commission, licence or purchase for the artwork | **VERIFIED** |
| Distributing the APK publicly with this icon/logo carries trademark and copyright exposure | **BLOCKER** for public distribution until resolved |
| Using it privately, on the owner's own device, is materially lower risk | **LIKELY** |

The wordmark's lettering appears to be either custom lettering or a stylised typeface. **No font file is bundled** (VERIFIED: zero `.ttf`/`.otf`/`.woff` entries in the APK), so there is no font *redistribution* obligation — but the *typeface* itself may be a licensed display face. **UNCERTAIN.**

### 5.2 Fonts and icons

- **Bundled font files: none (VERIFIED).** The app renders text with the platform font; the wordmark is rasterised artwork.
- **Icon fonts: none (VERIFIED).** `@expo/vector-icons` is absent from `src/` and no icon font ships. Screen icons are drawn with `View`/`Text` primitives.
- **SVGs: none.** No `.svg` files exist outside `node_modules`, and no SVG renderer is installed.

### 5.3 Library resources inside the APK

`res/` holds **949 entries**, including **222 `.png`/`.webp` images**. These are resources compiled from AndroidX, Material Components, Fresco, Expo and React Native libraries — covered by those libraries' licences, not by this project's brand licence. The project authors no `res/` content beyond the generated launcher/splash bitmaps produced by `expo prebuild`.

### 5.4 Ownership statement

Ownership of the **code** is established by authorship (the Stage 1–16 work in this repository). Ownership of the **brand artwork** is **not** established anywhere in the repository, and the artwork itself contains a third-party franchise element. No asset in this repository should be described as "original" without the owner confirming its creation.

---

## 6. GPL-family findings

### 6.1 Verified facts

| Question | Answer | Evidence |
|---|---|---|
| Any GPL-3.0-only / GPL-2.0-only package? | **No** | All 757 JS `license` fields + 149 POM blocks scanned; only GPL hit is the `node-forge` disjunction |
| Any LGPL package? | **No** | Same scan |
| Any AGPL package? | **No** | Same scan |
| Any GPL in the shipped APK? | **No** | No GPL marker in `assets/index.android.bundle`, `classes.dex`, the native libraries or the POM set |
| Any MPL-2.0 in the shipped APK? | **Yes — one data file** | `okhttp3/internal/publicsuffix/publicsuffixes.gz` + its `NOTICE` |
| Any MPL-2.0 build tool? | **Yes — 3 packages** | `lightningcss` + 2 platform binaries; not redistributed |

### 6.2 `node-forge@1.4.0` — the only GPL-adjacent package

- **Licence (VERIFIED):** `(BSD-3-Clause OR GPL-2.0)`, dual. The bundled `LICENSE` file explains the choice and recommends BSD.
- **Position in the graph (VERIFIED):** `expo@58.0.17 → @expo/cli@58.1.14 → { node-forge, @expo/code-signing-certificates → node-forge }`. It is a Node.js build/CLI dependency used for code-signing certificates during export.
- **Distribution (VERIFIED):** absent from the APK. 0 byte-level occurrences in the 3.59 MB Hermes bundle; no JavaScript build tooling is packaged for Android.
- **Obligations:** if it were redistributed, selecting the **BSD-3-Clause** arm would apply. Because it is not conveyed, **no GPL obligation arises and no BSD notice is strictly required**. Including it in a build-tool notice list is harmless and recommended for completeness.

**Interpretation (not legal advice):** a dual-licensed dependency cannot force the application into GPL when the distributor elects the permissive arm, and this package is in any case not part of the distributed artifact.

### 6.3 MPL-2.0 components

1. **`lightningcss@1.33.0`** (+ `linux-x64-gnu`, `linux-x64-musl`) — MPL-2.0, build-only CSS transformer pulled by `@expo/metro-config`. **Not distributed** (0 bundle hits, absent from APK). No obligation.
2. **Public Suffix List data** — `okhttp3/internal/publicsuffix/publicsuffixes.gz`, shipped in the APK, accompanied by `okhttp3/internal/publicsuffix/NOTICE`, which reads:

   > *"Note that publicsuffixes.gz is compiled from The Public Suffix List … It is subject to the terms of the Mozilla Public License, v. 2.0."*

   MPL-2.0 is **file-level** copyleft: it attaches to the MPL-covered file, not to the larger application. The data file is **unmodified** (it is the stock OkHttp build artifact), so there is no source-disclosure trigger beyond keeping the notice. **The notice is already present in the APK (VERIFIED).**

3. **MPL scope interpretation (not legal advice):** the presence of an MPL-2.0 data file does not make TQ Shreds MPL, and does not require disclosing the app's TypeScript source. It does mean (a) the notice must not be stripped, and (b) if the data file were ever modified, its modified source would have to be made available.

### 6.4 `libc++_shared.so`

Android NDK runtime, **Apache-2.0 with the LLVM exception** — the exception removes the Apache-2.0 notice-propagation burden for compiled binaries, but the Apache-2.0 terms still apply to the runtime itself. Ship it in the notice list for completeness.

### 6.5 What this means for the project licence

**Nothing in the dependency graph constrains the choice.** Every shipped component is permissive or file-level-copyleft-on-data; none is viral over the application. TQ Shreds may therefore be released under MIT, Apache-2.0, GPLv3, AGPLv3 or a proprietary licence without a dependency-driven conflict. The choice is a **product decision**, not a legal constraint.

---

## 7. Android distribution implications

### 7.1 What "distribution" means here

An APK on a public GitHub Release, or handed to another person, is a **binary distribution** of the application plus all bundled third-party code. Downloading the source from GitHub is a separate act. The obligations below attach to the **APK**, even though the app requires no network, has no `INTERNET` permission and collects no data. Being offline and permission-minimal reduces privacy exposure; it does **not** reduce copyright obligations.

### 7.2 R8 changed what actually ships (VERIFIED)

`android/gradle.properties` sets `android.enableMinifyInReleaseBuilds=true`, and `android/app/build.gradle` applies `proguard-android-optimize.txt`. `shrinkResources` remains `false`.

Consequence, measured in `classes.dex`:

| Component | In dex? | In APK otherwise? |
|---|---|---|
| `com/facebook/react/**` (React Native + codegen) | **Yes** (737 hits) | + `libreactnative.so` |
| `expo/modules/kotlin/**` | **Yes** (132 hits) | + expo `.so` files |
| `kotlin/**` stdlib | **Yes** (426 hits) | — |
| `com/swmansion/reanimated`, `rnscreens`, `safeareacontext` | **Yes** | + their `.so` files |
| `okhttp3` | **Yes** | + `publicsuffixes.gz` + `NOTICE` |
| `com/facebook/soloader`, `com/facebook/yoga` | **Yes** | — |
| `com/facebook/drawee` (Fresco Java) | **No** — stripped | Fresco **native** libs + drawables remain |
| `okio` | **No** — stripped | — |
| `commons-codec`, `commons-io` | **No** — stripped | — |
| `com/google/common/.../ListenableFuture` | **No** — stripped | — |
| `org/brotli` | **No** — stripped | — |
| `com/facebook/bolts` | **No** — stripped | — |

**Practical reading:** the shipped surface is smaller than the Gradle graph, but Fresco native libraries and AndroidX/Material resources still ship, and R8 keep rules can change between builds. A notice file should cover the **declared runtime set**, not only what survived one particular R8 run — that is both safer and stable across releases.

### 7.3 Licence texts inside the APK today (VERIFIED)

| Path | Content |
|---|---|
| `META-INF/androidx/annotation/annotation/LICENSE.txt` | Apache-2.0 text (incidental, from the annotation artifact) |
| `okhttp3/internal/publicsuffix/NOTICE` | MPL-2.0 notice for the Public Suffix List |

That is **all**. No MIT notice for React Native, React, Expo or any Expo module. No Apache-2.0 licence copy for AndroidX/Material/Kotlin/OkHttp. No BSD-3 text for Zstandard.

### 7.4 Obligations that currently attach but are unmet

| Licence | Obligation | Met? |
|---|---|---|
| MIT (React, React Native, Expo family, Reanimated, Screens, Gesture Handler, Safe Area, Masked View, Fresco, Kolibri, Yoga, Brotli) | Include copyright + permission notice in copies | **No** |
| Apache-2.0 (AndroidX, Material, Kotlin, OkHttp/Okio, fbjni, soloader, zstd-kmp, jspecify, annotations) | Give recipients a copy of the licence; retain copyright/attribution notices; include NOTICE contents where present | **No** (partial: one incidental Apache text) |
| BSD-3-Clause (Zstandard core) | Reproduce copyright notice, conditions and disclaimer in binary-distribution materials | **No** |
| MPL-2.0 (Public Suffix List data) | Keep the notice; make MPL file source available if modified | **Yes** |

**This is the first distribution blocker:** the APK is being distributed without the notices its permissive dependencies require. It is a **documentation/packaging gap, not a legal impossibility** — adding a notices file and an in-app Licences screen resolves it.

### 7.5 Where notices should live

Three complementary locations, all standard practice:

1. `THIRD-PARTY-NOTICES.md` in the repository (human-readable, versioned with the source).
2. `assets/licenses/THIRD-PARTY-NOTICES.txt` bundled into the APK, so the text travels with the binary.
3. An in-app **Settings → About → Licences** screen (or a static route) rendering the bundled text — the option users can actually reach on a phone.

Option 2 alone is defensible for MIT/Apache/BSD; option 3 is what most Android apps do and is the strongest evidence of compliance. Implementing option 3 is a **code change** and therefore outside this audit's scope (§11 schedules it).

### 7.6 Signing, packaging and the Play question

- APK **signing** (`CN=TQ Shreds`, v2 scheme) has no licensing effect; it establishes update identity, nothing more.
- **AAB/Play Store distribution** is not claimed by this project and adds nothing to the licence analysis, but Play's policy layer would additionally require a privacy policy and data-safety declaration (already true of the current app: none collected).
- Splitting the APK per ABI or using Android App Bundles does not change which components are conveyed.

---

## 8. Missing or uncertain provenance

| # | Item | Status | Detail |
|---|---|---|---|
| 1 | No `LICENSE` file at HEAD or in the working tree | **VERIFIED** | `git ls-tree -r HEAD` and a recursive filesystem scan both return nothing outside `node_modules/` |
| 2 | `package.json` has no `license` field; `private: true` | **VERIFIED** | npm metadata only |
| 3 | `app.json` has no `author`/`owner`/`license` | **VERIFIED** | — |
| 4 | App renders no licence line | **VERIFIED** | `APP_LICENSE_LABEL = null`; `AppFooter` returns `null`; About and Settings hide the row |
| 5 | No creator attribution is rendered | **VERIFIED** | No "Created by"/"Made by" string in `src/`; matches the Stage 16 requirement |
| 6 | Logo origin undocumented | **UNCERTAIN** | No creator, commission, purchase or licence record anywhere in `docs/` |
| 7 | Logo contains a third-party franchise element | **VERIFIED** (visual) / **UNCERTAIN** (legal) | Four-star Dragon Ball in the "Q"; DBZ-style logotype |
| 8 | Wordmark typeface licence unknown | **UNCERTAIN** | Artwork is rasterised; no font file ships, so no redistribution obligation, but the lettering itself may be a licensed face |
| 9 | Duplicate logo files | **VERIFIED** | `Final_logo.png` and `assets/brand/tq-shreds-logo.png` are byte-identical and unused by the app |
| 10 | `docs/PROJECT_CONTEXT.md` says the icons were "generated from the existing logo" | **VERIFIED** | Records the derivation, not the original's provenance |
| 11 | Stage 16 APK built and signed before any licence decision | **VERIFIED** | No notice file was included in that build |
| 12 | GitHub repository is public-facing | **VERIFIED** | About screen links to `https://github.com/Tanishq07778/TQShreds` |
| 13 | `expo-router` package tarball ships no `LICENSE` file | **VERIFIED** | Upstream repository licence is MIT; a notices file must not rely on the tarball |
| 14 | `bolts-tasks` POM mislabels MIT as "BSD License" | **VERIFIED** | Upstream `LICENSE` is MIT |
| 15 | `fb-dotslash` declares a licence but ships no licence file | **VERIFIED** | Dual MIT/Apache-2.0; build-only |

---

## 9. Licence options comparison

### 9.1 The five options against the six practical questions

| Question | A. MIT | B. Apache-2.0 | C. GPLv3 | D. AGPLv3 | E. Proprietary |
|---|---|---|---|---|---|
| Can others redistribute the app? | Yes, freely | Yes, freely | Yes | Yes | No (unless separately licensed) |
| Can others modify it? | Yes | Yes | Yes | Yes | No |
| Must modified source be disclosed? | **No** | **No** | **Yes**, if they distribute | **Yes**, if they distribute **or offer network use** | N/A |
| Can it be incorporated into proprietary products? | Yes | Yes | **No** (whole derivative must be GPLv3) | **No** | Only by the owner |
| Obligations when distributing the APK | Keep MIT notice | Keep licence copy, notices, state changes; NOTICE if present; no extra restrictions | Provide Corresponding Source; keep notices; no added restrictions | GPLv3 + source to network users | None from the project; third-party notices still apply |
| Effect on future public GitHub releases | Lower friction, maximum reuse | Slight extra ceremony (NOTICE), **explicit patent grant** | Forks must stay open; contributors cannot relicense | Strongest copyleft; awkward for mobile | Repo may stay public for viewing, but reuse is prohibited |

### 9.2 Option-specific notes for *this* project

**A. MIT** — Cheapest to comply with; matches the Expo/React Native ecosystem. Weaknesses: no patent grant, no trademark clause, and a fork may ship a closed, rebranded version of your app with no obligation to disclose. For a personal app you may not care.

**B. Apache-2.0** — Permissive like MIT, plus an **express patent grant** (useful if you ever add novel health/algorithm code), a **trademark carve-out** (§6) that keeps "TQ Shreds" and the logo yours even when the code is reused, and a NOTICE mechanism that fits the sizeable Apache-2.0 share of the dependency graph. Cost: a `NOTICE` file and "state changes" discipline — trivial for a solo project.

**C. GPLv3** — Prevents closed-source forks: anyone shipping a modified TQ Shreds must publish their source. Real cost on Android: GPLv3 §6's anti-tivoisation "Installation Information" provisions are written for devices shipped with the software; distributing a downloadable APK does not normally trigger them, and users can build and self-sign modified versions, so **GPLv3 is not incompatible with Android** — but the friction is real for anyone wanting to fork. It would also block you from later taking the code proprietary without owning all contributions (you would need a CLA or to keep sole authorship).

**D. AGPLv3** — Adds the network-use clause. TQ Shreds is offline-first, has **no `INTERNET` permission in the release manifest**, no server and no sync. The clause would protect against nothing today while adding the heaviest compliance surface of the five. Only sensible if a hosted service appears later.

**E. Proprietary / all-rights-reserved** — Maximum control: no one may copy, modify or redistribute. Works with a public GitHub repo (people can read, not reuse) but blocks community contributions and forks, and makes the "public GitHub project" framing slightly contradictory. Third-party notices are **still required** — this is the option people most often get wrong.

### 9.3 Compatibility check (applies to all five)

All shipped components are MIT / ISC / BSD / Apache-2.0 / BlueOak / Unlicense / 0BSD, plus one MPL-2.0 data file. **Every one of the five options is licence-compatible with this dependency set.** No option is excluded on technical grounds.

---

## 10. Recommended licensing strategy

### 10.1 Recommendation

**Apache License 2.0 for the source code, with the brand assets carved out, plus a shipped third-party notice file and an in-app Licences screen.**

Concretely, once approved:

1. `LICENSE` at the repository root containing the unmodified Apache-2.0 text.
2. `NOTICE` (Apache-2.0 §4(d)) recording the project name, copyright line and any required attributions.
3. Brand carve-out, e.g. a `TRADEMARKS.md` stating that the Apache-2.0 licence covers **code only** and that the TQ Shreds name, logo and icon are **not** licensed — no derivative may use them without permission.
4. `THIRD-PARTY-NOTICES.md`, generated from Appendix A, mirrored into the APK and shown in-app.
5. `"license": "Apache-2.0"` in `package.json`; `"private": true` retained (it is npm metadata, not a licence statement).

### 10.2 Why Apache-2.0 over MIT

- **Patent grant** — a fitness/nutrition app that may grow algorithmic features benefits from an explicit patent licence from contributors, and grants one to users.
- **Trademark clause** — the licence explicitly does not grant rights to the project's names or logos, which is exactly the protection needed given the branding sensitivity in §5.
- **NOTICE discipline** — the project already has to ship notices for AndroidX/Kotlin/OkHttp; Apache-2.0 makes that a first-class part of the licence rather than an afterthought.
- **Ecosystem fit** — Android/Expo's Apache-2.0 majority makes the notice file feel native, not bolted on.
- **Still permissive** — anyone can fork, learn from, or reuse it, which matches "publish it and let people benefit".

### 10.3 Why not the others

| Option | Verdict |
|---|---|
| MIT | **Viable second choice** if you want the absolute minimum ceremony. Choose it if you value simplicity over the patent/trademark clauses. |
| GPLv3 | **Viable if your goal is "forks must stay open."** Choose it only if preventing closed derivatives matters more than adoption. Note the CLA implication if you ever want to relicense. |
| AGPLv3 | **Not justified.** No server, no network, no `INTERNET` permission. |
| Proprietary | **Viable if you want to keep control and never accept contributions.** Still requires third-party notices. Incompatible with "public GitHub project" expectations. |

### 10.4 The branding decision is separate and comes first

The code licence cannot cure the logo issue. Two acceptable paths, both requiring your decision:

- **Path 1 (clear it):** document that you created the artwork yourself (and that the Dragon Ball element is your own homage), accepting the residual risk of a franchise claim; or obtain permission.
- **Path 2 (replace it):** commission or draw an original mark before the public APK release, and regenerate `icon.png` / `adaptive-icon.png` / both splash images from it.

Until one path is chosen, "public APK release" should stay on hold, regardless of code licence.

### 10.5 What happens to the Stage 16 APK

Nothing. `release/tq-shreds-0.1.0.apk` stays byte-identical and frozen. Its missing notices only matter when it is **publicly distributed**; if it stays on this machine, there is no compliance issue. The first APK that carries notices will be the next build.

---

## 11. Required compliance actions before public APK distribution

Ordered by severity. None is performed by this audit.

| # | Action | Severity | Notes |
|---|---|---|---|
| 1 | Resolve the logo's provenance, or replace the mark | **BLOCKER** | Applies to launcher icon, adaptive icon, both splash images and the in-app header |
| 2 | Ship a third-party notice file with the APK | **BLOCKER** | MIT/Apache-2.0/BSD obligations currently unmet |
| 3 | Add the chosen `LICENSE` file after approval | Required | Apache-2.0 recommended |
| 4 | Add `NOTICE` with the project copyright line | Required (Apache-2.0) | §4(d) |
| 5 | Add `THIRD-PARTY-NOTICES.md` from Appendix A | Required | Repository + APK asset |
| 6 | Add an in-app **Licences** screen | Recommended | Code change; schedule as a separate task |
| 7 | Set `"license"` in `package.json` and add a README licence section | Recommended | Metadata consistency |
| 8 | Publish a brand/trademark carve-out document | Recommended | Protects name and logo when code is reused |
| 9 | Keep `okhttp3/internal/publicsuffix/NOTICE` intact in future builds | Required (MPL-2.0) | Already present; do not strip |
| 10 | Keep the AndroidX annotation `LICENSE.txt` | Incidental | Already present |
| 11 | Record the logo's origin in `docs/PROJECT_CONTEXT.md` | Recommended | Closes finding #6 in §8 |
| 12 | Delete or archive the duplicate `Final_logo.png` / `tq-shreds-logo.png` pair | Housekeeping | Byte-identical, unused |
| 13 | Decide whether the source will be published alongside the APK | Policy | GPLv3 would make this mandatory for binaries |
| 14 | Re-run the four gates and rebuild after any notice/licence change | Process | Existing Stage 16 gate discipline |

---

## 12. Explicit limitations and legal uncertainties

1. **This is not legal advice.** No attorney reviewed these findings. Copyright, trademark and contract questions — especially the franchise-element question in §5 — require a qualified professional in the relevant jurisdiction.
2. **The Dragon Ball determination is a characterisation, not a legal ruling.** The visual facts are verified; whether they constitute infringement, fair use, or a de minimis homage is a legal question.
3. **Trademark vs copyright are different regimes.** A trademark search (name/logo registrability) was not performed and is outside a software-licensing audit.
4. **POM metadata is self-declared.** Where a POM disagrees with the upstream `LICENSE` (Bolts), the upstream text was preferred. Two artifacts (`guava:listenablefuture`, `org.brotli:dec`) carry no licence file at all and were resolved from upstream repositories.
5. **R8 output varies by build.** Notice coverage is recommended for the declared runtime set, not the post-shrink set, because keep rules and library updates can reintroduce classes.
6. **`releaseRuntimeClasspath` is the release configuration as built.** Debug-only, test-only and annotation-processor dependencies were excluded; none of them ship.
7. **"Distribution" is not defined identically in every jurisdiction.** Installing on your own device is generally not distribution; sending an APK to another person generally is.
8. **CC-BY-4.0, BlueOak-1.0.0, Unlicense and 0BSD** components are all build-only here; if any later becomes bundled, attribution text must be added.
9. **GitHub's own terms** (public repository, forks, releases) sit alongside the project licence and are not analysed here.
10. **The audit reflects `release/tq-shreds-0.1.0.apk` exactly.** A future build must be re-audited for new dependencies.

---

## Appendix A — Proposed third-party notice inventory

Ready-to-generate content for `THIRD-PARTY-NOTICES.md`. Group by licence, one entry per component family, with the copyright line the licence requires.

### A.1 MIT

| Component | Version | Copyright line |
|---|---|---|
| React, React DOM | 19.3.0 | Copyright (c) Meta Platforms, Inc. and affiliates |
| React Native | 0.88.0 | Copyright (c) Meta Platforms, Inc. and affiliates |
| Hermes | 260318099.0.4 | Copyright (c) Meta Platforms, Inc. and affiliates |
| Fresco (31 artifacts) | 3.7.0 | Copyright (c) Meta Platforms, Inc. and affiliates |
| Yoga annotations | 1.19.0 | Copyright (c) Meta Platforms, Inc. and affiliates |
| Bolts Tasks | 1.4.0 | Copyright (c) Facebook, Inc. and its affiliates |
| Infer annotation | 0.18.0 | Copyright (c) Meta Platforms, Inc. and affiliates |
| Expo, Expo Modules, Expo Router, Expo Constants, Expo File System, Expo SQLite, Expo Document Picker, Expo Linking, Expo Navigation Bar, Expo Splash Screen, Expo System UI | 58.x | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| React Native Reanimated | 4.7.1 | Copyright (c) 2016 Software Mansion |
| React Native Worklets | 0.13.0 | Copyright (c) 2024 Software Mansion |
| React Native Screens | 4.30.0 | Copyright (c) 2018 Software Mansion |
| React Native Gesture Handler | — | Copyright (c) 2016 Software Mansion |
| React Native Safe Area Context | 5.10.1 | Copyright (c) 2017 th3rdwave |
| React Native Masked View | 0.3.2 | Copyright (c) React Native Masked View contributors |
| Kolibri (`io.github.expo.kolibri`) | 0.2.3 | Copyright (c) Expo |
| Brotli decoder (`org.brotli:dec`) | 0.1.2 | Copyright (c) 2009, 2010, 2013-2016 by the Brotli Authors |
| JSI | — | Copyright (c) Meta Platforms, Inc. and affiliates |

### A.2 Apache-2.0

| Component | Version | Copyright line |
|---|---|---|
| AndroidX (64 artifacts, 35 groups), Material Components | — | Copyright (C) The Android Open Source Project |
| Kotlin standard library, kotlin-annotations-jvm | 2.2.20 / 1.3.72 | Copyright 2010-2022 JetBrains s.r.o. and Kotlin Programming Language contributors |
| JetBrains annotations | 23.0.0 | Copyright 2000-2023 JetBrains s.r.o. |
| OkHttp, Okio | 4.12.0 / 3.16.0 | Copyright 2019 Square, Inc. |
| zstd-kmp (Kotlin wrapper) | 0.4.0 | Copyright 2024 Square, Inc. |
| fbjni | 0.7.0 | Copyright (c) Meta Platforms, Inc. and affiliates |
| SoLoader | 0.12.1 | Copyright (c) Meta Platforms, Inc. and affiliates |
| jspecify | 1.0.0 | Copyright 2024 The JSpecify Authors |
| error_prone_annotations | 2.15.0 | Copyright 2015 The Error Prone Authors |
| libc++ (`libc++_shared.so`) | NDK | Copyright (c) The LLVM Project — Apache-2.0 **with LLVM exception** |

### A.3 BSD-3-Clause

| Component | Version | Copyright line |
|---|---|---|
| Zstandard core (inside `libzstd-kmp.so`) | — | Copyright (c) Meta Platforms, Inc. and affiliates. All rights reserved. |

### A.4 MPL-2.0 (data file, shipped)

| Component | Path in APK | Notice |
|---|---|---|
| Public Suffix List data | `okhttp3/internal/publicsuffix/publicsuffixes.gz` | Already accompanied by `okhttp3/internal/publicsuffix/NOTICE` — retain verbatim |

### A.5 Build-only components (not shipped; include for transparency)

| Component | Version | Licence |
|---|---|---|
| node-forge | 1.4.0 | BSD-3-Clause **or** GPL-2.0 (BSD elected) |
| lightningcss (+ 2 platform binaries) | 1.33.0 | MPL-2.0 |
| caniuse-lite | 1.0.30001819 | CC-BY-4.0 |
| glob, minimatch, minipass, lru-cache, path-scurry, sax | — | BlueOak-1.0.0 |
| argparse | 2.0.1 | Python-2.0 |
| big-integer, stream-buffers | — | Unlicense |
| jsc-safe-url | 0.2.4 | 0BSD |
| TypeScript | 6.0.3 | Apache-2.0 |
| ESLint, eslint-config-expo, @types/react | — | MIT |

**Generation note:** every licence text needed for A.1–A.4 is already present verbatim in `node_modules/<pkg>/LICENSE` (or `LICENSE.txt`), and the Apache-2.0 text can be reused from `META-INF/androidx/annotation/annotation/LICENSE.txt`. A notice file can therefore be assembled offline with no new dependency.

---

## Appendix B — Evidence and reproduction

Artifacts of this audit (temporary, outside the repository):

- `C:\Users\Lenovo\AppData\Local\Temp\opencode\licenses.json` — all 757 package records (name, version, licence, licence files, path).
- `…\prod-tree.json`, `…\prod-licenses.json` — production graph and per-row licence mapping.
- `…\gradle-deps.txt` — `releaseRuntimeClasspath` tree.
- `…\coords.txt`, `…\gradle-poms.json` — 149 coordinates with POM `<licenses>`.
- `…\bundle-final.py`, `…\dex-check.py`, `…\apk-names.py`, `…\notice-scan.py`, `…\png-info.py` — APK and asset inspection scripts.

Key measurements referenced above:

| Measurement | Value |
|---|---|
| APK entries | 1,264 |
| `classes.dex` | 5,775,480 bytes |
| `assets/index.android.bundle` | 3,590,904 bytes |
| `res/` entries | 949 |
| `res/` images (png/webp) | 222 |
| Bundled font files | 0 |
| Licence texts in APK | 2 |
| `node-forge` hits in bundle | 0 |
| `lightningcss` hits in bundle | 0 |
| `caniuse` hits in bundle | 0 |

Reproduction commands (WSL, from the repository root): `npm ls --omit=dev --all --json`; `cd android && ./gradlew app:dependencies --configuration releaseRuntimeClasspath`; unzip `release/tq-shreds-0.1.0.apk` and inspect `assets/index.android.bundle`, `classes.dex`, `lib/`, `res/`, `META-INF/`.

---

## Appendix C — Findings index

| # | Finding | Class |
|---|---|---|
| 1 | No `LICENSE`/`NOTICE`/`COPYING` file anywhere in the repository | VERIFIED |
| 2 | `package.json` has no `license` field; `private: true` | VERIFIED |
| 3 | 757 JS packages, 149 Maven coordinates, 906 records total | VERIFIED |
| 4 | Zero GPL-only, LGPL or AGPL components in the shipped app | VERIFIED |
| 5 | `node-forge` is dual BSD-3-Clause/GPL-2.0, build-only, absent from the APK | VERIFIED |
| 6 | `lightningcss` (MPL-2.0) is build-only and absent from the APK | VERIFIED |
| 7 | Public Suffix List data (MPL-2.0) ships in the APK with its notice | VERIFIED |
| 8 | APK contains no aggregated MIT/Apache/BSD notices | VERIFIED |
| 9 | APK ships no font files and no icon fonts | VERIFIED |
| 10 | R8 strips commons-codec, commons-io, listenablefuture, brotli, okio, Fresco Java classes | VERIFIED |
| 11 | Fresco native libraries and AndroidX/Material resources still ship | VERIFIED |
| 12 | Logo depicts a four-star Dragon Ball and a DBZ-style wordmark | VERIFIED (visual) |
| 13 | Logo provenance is undocumented in the repository | VERIFIED |
| 14 | Logo IP exposure for public distribution | UNCERTAIN (legal) |
| 15 | Public APK distribution blocked by logo rights | BLOCKER |
| 16 | Public APK distribution blocked by missing notices | BLOCKER |
| 17 | `Final_logo.png` and `assets/brand/tq-shreds-logo.png` are byte-identical and unused | VERIFIED |
| 18 | `bolts-tasks` POM mislabels MIT as BSD | VERIFIED |
| 19 | `expo-router` tarball ships no LICENSE file (upstream MIT) | VERIFIED |
| 20 | All dependencies are compatible with every candidate project licence | VERIFIED |
| 21 | Apache-2.0 is the recommended project licence | RECOMMENDATION |
| 22 | `react-dom` is declared but unused (likely unbundled) | LIKELY |

---

*End of audit. No licence applied, no source or APK modified. Awaiting explicit approval before implementing a licensing strategy.*
