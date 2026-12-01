# TQ Shreds 0.1.1 — Post-Stage 16 Compliance Release

> **Date:** 2026-12-01
> **Scope:** licensing, branding, notices, documentation and a signed 0.1.1 APK
> **Stage:** post-Stage 16 compliance work. No new feature stage was started.

## 1. Why this release exists

`docs/LICENSING_AUDIT.md` found that the frozen Stage 16 APK could not be
publicly distributed as it stood:

- the repository had no `LICENSE`, no `NOTICE` and no third-party notice file;
- the launcher icon, splash and in-app logo were Dragon Ball-derived artwork
  with undocumented provenance;
- the README described an internal project rather than a public one.

The 0.1.0 APK stays frozen and byte-identical. 0.1.1 is the first build that
carries a licence, original artwork and complete notices.

## 2. What changed

### 2.1 Licence

- Added `LICENSE`: the canonical Apache License 2.0 text, unmodified
  (11,357 bytes, 201 lines, SHA-256
  `C71D239DF91726FC519C6EB72D318EC65820627232B2F796219E87DCF35D0AB4`).
- Added `NOTICE`: attribution, Apache-2.0 scope, and the brand carve-out.
- Added `docs/BRAND_AND_TRADEMARK_POLICY.md` and
  `docs/BRAND_ASSET_INVENTORY.md`.
- `package.json` now declares `"license": "Apache-2.0"`.

The licence covers the **application source code only**. The name, wordmark,
logo, icons, splash artwork and brand illustrations are reserved and are not
licensed for reuse.

**Copyright holder:** no legal entity is asserted. `NOTICE` uses “Copyright
2026 the TQ Shreds project author (GitHub: Tanishq07778)”. This line must be
confirmed or replaced with the individual's legal name before any commercial
distribution. The project does not claim trademark registration or legal
clearance of the name.

### 2.2 Branding

- New original artwork generated from vector geometry by
  `tools/brand/generate_brand_assets.py`; nothing is traced, embedded or
  derived from existing logos, typefaces, characters or franchise art.
- Palette: cream `#F8EEDB`, ink `#191816`, orange `#F47738` / `#FF8A4C`.
- Assets: master lockup, transparent light and dark variants, 1024×1024 icon,
  adaptive foreground and background, and light/dark splash artwork.
- The 0.1.0 artwork is archived in `archive/brand-0.1.0-dragonball/`, which is
  gitignored and not distributed. The stray root copy (`Final_logo.png`) was
  removed after confirming it was byte-identical to the archived file.
- `AppLogo` reads the real aspect ratio from the bundled asset (820:618).

### 2.3 Notices

- Added `THIRD-PARTY-NOTICES` with:
  - MIT, Apache-2.0 and BSD-3-Clause component lists and full licence texts;
  - the Public Suffix List notice under MPL-2.0 (verbatim);
  - the LLVM exception (verbatim);
  - build-only dependencies listed for transparency;
  - the notices that were already present inside the APK.
- Added the offline **Licences & Notices** screen (`/licences`), reachable from
  Settings → About TQ Shreds and from the About screen.
- The screen is theme-aware, accordion-based, Back-safe (falls back to
  `/settings` when no history exists) and makes no network calls. It reuses
  the shared drawer/logo header and selectable body text.
- `src/constants/apache-2.0.ts` is generated from `LICENSE` by
  `tools/licensing/sync_licence_texts.py`; a test asserts byte equality.

### 2.4 Version

- `app.json`: version `0.1.1`, versionCode `2`.
- `package.json`: version `0.1.1`.
- Package id, signing key, database schema and Stage 16 features are unchanged.

### 2.5 Documentation

- Rewrote `README.md` as a public project README with real emulator
  screenshots, installation, build, data/privacy, licensing and status
  sections.
- Added `docs/ARCHITECTURE.md`, `docs/TECH_STACK.md` and `docs/DATA_FLOW.md`
  (layers, verified versions, Mermaid diagrams for navigation, schema and
  backup/restore).
- Added eleven emulator captures under `docs/screenshots/`.
- Updated `docs/RELEASE_GUIDE.md`, `docs/INSTALLATION_GUIDE.md`,
  `docs/USER_GUIDE.md` and `docs/PROJECT_CONTEXT.md`.
- `docs/LICENSING_AUDIT.md` and `docs/stages/STAGE_16.md` were **not** edited.

## 3. Artefact

| Field | Value |
|---|---|
| File | `release/tq-shreds-0.1.1.apk` |
| Version | `0.1.1` (versionCode `2`) |
| Package | `com.tqshreds.app` |
| Size | 99,686,008 bytes (95.07 MiB) |
| SHA-256 | `9353B1636EFA2898F6F3DA2053C3044872EC807997918DC2A37A34D1B6D3A9B5` |
| Signature | APK Signature Scheme v2 verified; v1 and v3 absent; one signer |
| Signer | `CN=TQ Shreds, OU=Personal, O=TQ Shreds, C=IN` (cert SHA-256 `77a9145843dbe60f4f7a4a595a2404ca0507b59f206d279bbad46c07c8155574`) |
| minSdk / targetSdk | 24 / 36 (compileSdk 37, build-tools 37.0.0) |
| Permissions | `android.permission.VIBRATE`, `com.tqshreds.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` |
| Label | `TQ Shreds` |

The 0.1.0 artefact remains unchanged: `release/tq-shreds-0.1.0.apk`,
SHA-256 `5388AA5897C348EE872C07321FB4E15DD9A93BDB9400835B0D23EE4D2D8FB0FC`.

## 4. Gates

| Check | Result |
|---|---|
| `npm test` | **PASS** — 189 tests in 24 files |
| `npm run typecheck` | **PASS** — 0 errors |
| `npm run lint` | **PASS** — 0 errors, 19 pre-existing `array-type` warnings (not suppressed) |
| `npx expo export --platform android` | **PASS** — Hermes bundle 4.4 MB, 28 assets |
| `assembleRelease` | **PASS** — `BUILD SUCCESSFUL in 20m 53s`, 599 tasks |
| `apksigner verify` | **PASS** — v2 signature valid |
| `aapt2 dump badging` | **PASS** — package, version, SDK levels and permissions as tabled above |
| `dumpsys package` | **PASS** — installed as 0.1.1 (code 2) |

## 5. QA

Performed on 2026-12-01 on the Pixel 6 emulator (Android 14 / API 34), with the
signed APK installed over the existing 0.1.0 installation:

- `adb install -r release/tq-shreds-0.1.1.apk` succeeded over 0.1.0.
- Existing journal data survived the upgrade (local profile, workout history and
  preferences were still present), which confirms that the package id and
  signing key are unchanged.
- Screens inspected and captured for the README: Home (light and dark), Calendar,
  navigation drawer, Workout logger, Nutrition log, Food search, Progress, Stats,
  About and Licences. All rendered correctly with no visible layout breakage.
- Theme switching (Light → Dark) applied immediately and persisted across an app
  restart.
- Licences screen opened from About, rendered offline and returned with Back.

**Not performed in this pass:** the full Stage 16 regression sweep, a fresh
update-over-install re-test from a clean 0.1.0 state, and any physical-device
testing. The single unreproduced Hermes `SIGSEGV` noted in Stage 16 was not
re-tested. These remain open, as stated in §8.

Sample data used for the Workout, Nutrition, Stats and Progress screenshots was
inserted into the emulator's database only; no sample data ships in the APK.

## 6. Repository hygiene

- `signing/`, `release/`, `android/`, `archive/`, `*.apk`, `*.jks` and
  `*.keystore` are gitignored.
- No keystore, credential, database, backup or log file was found in the
  distributable tree.
- `package-lock.json` still records root version `0.1.0`. Editing it was not
  authorised under the dependency rule; this is a follow-up for approval.
- `tsconfig.json` gained Expo's standard `include`/`exclude` blocks when the
  typed-route declarations were regenerated. No compiler option changed.

## 7. GitHub release draft (not published)

**Tag:** `v0.1.1`
**Title:** TQ Shreds 0.1.1 — licensing, original branding, offline notices

**Body:**

```markdown
TQ Shreds 0.1.1 is a compliance release on top of the Stage 16 build. It adds
no features; it makes the project distributable.

## Changes
- Apache-2.0 licence for the application source, with a brand carve-out
- Original TQ Shreds artwork: launcher icon, adaptive icon, splash, logo
- `THIRD-PARTY-NOTICES` plus an offline Licences & Notices screen
- Public README, updated user/installation/release guides
- Version 0.1.1 (version code 2)

## Install
Download `tq-shreds-0.1.1.apk` and open it on an Android 7.0+ device. Installing
over 0.1.0 keeps your data; both APKs are signed with the same key. The app
needs no account and no network.

Package: `com.tqshreds.app`
SHA-256: 9353B1636EFA2898F6F3DA2053C3044872EC807997918DC2A37A34D1B6D3A9B5
```

**Repository metadata recommendations:**

- About: “Offline training and nutrition journal for Android. No account, no
  cloud, no telemetry.”
- Topics: `android`, `react-native`, `expo`, `sqlite`, `fitness`, `nutrition`,
  `offline-first`, `typescript`.
- Social preview: `assets/brand/tq-shreds-logo.png` (900×698; GitHub crops to
  1280×640, so use a padded 2:1 export if a precise preview is wanted).
- Enable Issues; keep Discussions optional.
- Do not upload the keystore, `signing/`, `release/tq-shreds-0.1.0.apk` or the
  archived 0.1.0 artwork.

## 8. Follow-ups

1. Confirm or replace the copyright-holder line in `NOTICE` before commercial
   distribution.
2. Get legal review of the TQ Shreds name if it will be used commercially.
3. Update `package-lock.json` root version when dependency edits are approved.
4. Notification delivery remains unimplemented (Stage 12 PARTIAL).
5. Physical-device testing remains unverified; runtime evidence is emulator
   only.
6. The single unreproduced Hermes `SIGSEGV` from Stage 16 has no confirmed fix.

## 9. Sign-off

- **Build:** signed 0.1.1 APK built from the frozen Stage 16 sources plus the
  licensing, branding and notices work. No feature code changed.
- **Artefact:** verified by `apksigner` (v2), `aapt2 dump badging` and
  `dumpsys package`; hash recorded in §3.
- **Preserved:** package id `com.tqshreds.app`, signing key, database schema v3,
  Stage 16 behaviour, and the byte-identical 0.1.0 APK.
- **Documentation:** README, release/installation/user guides, project context,
  architecture, tech-stack, data-flow and this report updated. `LICENSING_AUDIT.md`
  and `docs/stages/STAGE_16.md` untouched.
- **Screenshots:** eleven real emulator captures in `docs/screenshots/`.
- **Not claimed:** physical-device behaviour, legal clearance of the name,
  copyright-holder identity, notification delivery, or a fix for the unreproduced
  Hermes crash.

Signed off for **review only**. Nothing was committed, pushed or published in
this pass.
