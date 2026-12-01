# TQ Shreds

<img width="900" height="698" alt="image" src="https://github.com/user-attachments/assets/07a9e700-6e73-41ec-9e78-d7e34ecd3cc4" />


**A personal, offline training and nutrition journal for Android.**

TQ Shreds is a single-user logging app: workouts, food, water, bodyweight and
daily notes in one place, with calendar history, progress charts and lifetime
statistics. Everything lives in a local SQLite database on the phone. There is
no account, no backend and no cloud sync.

`Android 7.0+` · `offline-first` · `no accounts` · `no telemetry` · `Apache-2.0 source`

---

## Overview

TQ Shreds is built for daily use rather than for dashboards. You open it, log
what you did, and close it. Past days stay editable, and every number on screen
comes from data you actually entered — missing days are never estimated and
unlogged nutrition is never shown as zero.

The app is written in TypeScript with Expo and React Native, ships as a
standalone signed APK, and works in airplane mode from first launch.

## Screenshots

All images are real captures from the Android emulator running the signed 0.1.1
build. No mockups.

| Home (light) | Home (dark) |
|---|---|
| <img src="docs/screenshots/home-light.png" width="300" alt="Home screen, light theme"> | <img src="docs/screenshots/home-dark.png" width="300" alt="Home screen, dark theme"> |

| Calendar | Navigation drawer |
|---|---|
| <img src="docs/screenshots/calendar.png" width="300" alt="Calendar month grid with day signals"> | <img src="docs/screenshots/drawer.png" width="300" alt="Navigation drawer"> |

| Workout logger | Nutrition log |
|---|---|
| <img src="docs/screenshots/workout.png" width="300" alt="Workout logger with sets"> | <img src="docs/screenshots/nutrition.png" width="300" alt="Nutrition log with meals and macros"> |

| Food search | Progress |
|---|---|
| <img src="docs/screenshots/food-search.png" width="300" alt="Offline food search"> | <img src="docs/screenshots/progress.png" width="300" alt="Bodyweight progress chart"> |

| Stats | About | Licences & notices |
|---|---|---|
| <img src="docs/screenshots/stats.png" width="240" alt="Lifetime statistics"> | <img src="docs/screenshots/about.png" width="240" alt="About screen with version, licence and repository"> | <img src="docs/screenshots/licences.png" width="240" alt="Offline licences and third-party notices"> |

## What you can do

- **Daily journal** — today's workout status, nutrition and water totals,
  bodyweight and a free-text note, with quick entry.
- **Workout logger** — start or resume one session per day, add exercises from
  the 61-movement built-in library or create your own, log strength sets
  (weight × reps) and cardio sets (duration, distance), mark sets done, edit or
  delete them before finishing.
- **Exercise history** — previous sessions for any exercise, with completed
  sets, volume and cardio totals. Pending sets are excluded.
- **Food catalogue and search** — 129 built-in foods, offline partial search,
  category browsing, real-usage recents, and custom foods with their own
  serving basis and macros.
- **Nutrition log** — four canonical meals plus any meal names you create,
  quantity-accurate entries, per-meal and daily macro totals against your
  targets, and hydration logging.
- **Calendar and Day Overview** — a month grid with activity markers, and a
  full snapshot of any past day. History stays editable.
- **Progress** — bodyweight, workout frequency/volume and nutrition averages
  over `7D` / `30D` / `90D` / `ALL`, using only days you actually logged.
- **Stats** — lifetime and range totals for sessions, sets, volume and cardio,
  per-exercise summaries, and week/month comparisons.
- **Settings** — bodyweight unit (`kg`/`lb`), water and macro targets, theme
  (Light / Dark / System), local display name, storage facts, and backup tools.
- **Backup and restore** — versioned JSON backups with an integrity checksum,
  app-private copies, export through Android's file picker (SAF), and a
  replace-only restore that keeps a safety copy and rolls back on failure.
- **Licences & Notices** — every licence and attribution bundled into the app,
  available offline from Settings and About.

## Architecture

```text
Expo Router screens  →  typed data functions  →  expo-sqlite  →  tq-shreds.db
        │                      │
        ├─ shared UI           └─ pure helpers (dates, totals, stats)
        └─ theme + drawer providers
```

Screens never contain SQL. Each domain has one module in `src/lib/data/`;
calculations that can be tested without a device live in `src/lib/`. The
database is opened once at startup, migrated to schema version 3 and asserted
before the router renders.

| Layer | Responsibility |
|---|---|
| `src/app/` | One file per route, UI only |
| `src/components/` | Header, drawer button, gear, footer, logo |
| `src/lib/data/` | Parameterised SQL, transactions, validation |
| `src/lib/` | Pure helpers, theme, drawer state, backup logic |
| `tests/` | Node tests against a real SQLite file |

Read more: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) ·
[`docs/DATA_FLOW.md`](docs/DATA_FLOW.md)

## Tech stack

| Layer | Choice | Version |
|---|---|---|
| Framework | Expo SDK | 58.0.17 |
| Runtime | React Native + Hermes | 0.88.0 |
| UI | React | 19.3.0 |
| Routing | Expo Router (typed routes) | 58.0.25 |
| Language | TypeScript, `strict` | 6.0.3 |
| Storage | expo-sqlite (SQLite 3.53.3), schema v3 | 58.0.13 |
| Files | expo-file-system / expo-document-picker | 58.0.14 / 58.0.5 |
| Animation | Reanimated | 4.7.1 |
| Charts | Custom `View`-based — no chart library | — |
| Tests | TypeScript + Node's built-in test runner | — |
| Build | Gradle 9.4.1, AGP 9.2.1, JDK 25, NDK 27.1 | compileSdk 37 |

No ORM, state library, UI kit, chart library, analytics SDK or network client is
included. Exact versions and the Android toolchain are listed in
[`docs/TECH_STACK.md`](docs/TECH_STACK.md).

## Offline-first and SQLite

- The journal is one SQLite database, `tq-shreds.db`, in app-private storage.
- Schema version 3: 14 tables with foreign keys, nine indexes and CHECK
  constraints on numeric input.
- Migrations run once at startup, then a schema assertion verifies the expected
  tables and indexes exist.
- Built-in foods and exercises are seeded idempotently, so upgrades never
  duplicate or remove rows.
- Writes spanning tables run in transactions; reads derive totals instead of
  storing duplicated figures.
- `PRAGMA integrity_check` and `PRAGMA foreign_key_check` back the storage
  information shown in Settings.

## Backup and restore

**Settings → Backup & Restore**

1. **CREATE BACKUP** writes a complete JSON copy to the app's private backup
   folder. It does not survive uninstall.
2. **SAVE COPY TO FOLDER** exports the same file through Android's file picker,
   so the copy survives uninstall and can live in Downloads or a cloud folder.
3. **RESTORE FROM FILE** validates format, schema version, checksum and
   per-table counts, previews what the file contains, and asks for
   confirmation. It writes a safety copy of the current database first, replaces
   the data in a single transaction, and rolls back if anything fails.

The checksum is a 32-bit **FNV-1a** hash. It detects accidental corruption; it
is **not encryption**, not authentication, and not a security control. Backup
files are plain JSON — treat them as personal data.

There is no merge mode, no scheduled backup and no cloud upload. See
[`docs/DATA_FLOW.md`](docs/DATA_FLOW.md) for the full sequence.

## Install the APK

The signed 0.1.1 APK is attached to the GitHub Release:
<https://github.com/Tanishq07778/TQShreds/releases/tag/v0.1.1>

| Field | Value |
|---|---|
| File | `tq-shreds-0.1.1.apk` |
| Package | `com.tqshreds.app` |
| Version | 0.1.1 (version code 2) |
| Size | 99,686,008 bytes |
| Signature | APK Signature Scheme v2, one signer |
| SHA-256 | `9353B1636EFA2898F6F3DA2053C3044872EC807997918DC2A37A34D1B6D3A9B5` |

1. Download the APK on the phone.
2. Open it from the file manager and allow installs from that app when Android
   asks.
3. Install and open **TQ Shreds**. It needs no Expo Go, no Metro and no network.

Or over ADB:

```bash
adb install -r tq-shreds-0.1.1.apk
```

Upgrading keeps your data as long as the package id and signing key are
unchanged. MIUI, update behaviour and troubleshooting are covered in
[`docs/INSTALLATION_GUIDE.md`](docs/INSTALLATION_GUIDE.md).

## Build from source

Prerequisites: Node 22, JDK 17+ (the release build used Android Studio's JBR on
JDK 25), Android SDK with build-tools 37.0.0 and NDK `27.1.12297006`, and
Python 3.10+ only if you want to regenerate brand assets or licence text.

```bash
npm ci
npm run typecheck
npm test
npm run lint
npx expo export --platform android
```

`npm ci` installs exactly the locked dependency tree. Use `npm install` instead
if you are intentionally changing dependencies.

Native release build:

```bash
npx expo prebuild --platform android --no-install
cd android
./gradlew assembleRelease
```

Signing is intentionally outside the repository (`signing/` is gitignored). The
Gradle signing block, the Windows CMake path argument and the release-only
manifest overlay are documented in [`docs/RELEASE_GUIDE.md`](docs/RELEASE_GUIDE.md),
because `expo prebuild --clean` regenerates `android/`.

## Testing

| Check | Command | Last result |
|---|---|---|
| TypeScript | `npm run typecheck` | 0 errors |
| Tests | `npm test` | 189 tests, 24 files, all pass |
| Lint | `npm run lint` | 0 errors, 19 pre-existing `array-type` warnings |
| Android bundle | `npx expo export --platform android` | Hermes bundle, ~4.4 MB |
| Release build | `./gradlew assembleRelease` | signed APK, verified with `apksigner` |

Tests cover the data layer, migrations, backup and restore, integrity checks,
calendar and range maths, nutrition scaling, progress/stats aggregation,
settings, licence-text equality with `LICENSE`, and UI copy. They run against a
real SQLite file, not mocks. Automated tests do not prove runtime layout or
touch behaviour; screens were verified by running the app.

## Project structure

```text
app.json                 Expo config (version 0.1.1, versionCode 2)
src/app/                 Routes
src/components/          Shared components
src/constants/           Theme tokens, copy, bundled licence texts
src/lib/data/            SQLite access by domain
src/lib/                 Pure helpers and providers
tests/                   Node test files
tools/                   Reproducible asset and licence-text generators
assets/brand/            Original brand artwork
docs/                    Specs, reports and guides
LICENSE                  Apache-2.0
NOTICE                   Attribution and brand carve-out
THIRD-PARTY-NOTICES      Bundled dependency notices
```

## Licence and notices

The application **source code** is licensed under the **Apache License, Version
2.0**. The complete, unmodified text is in [`LICENSE`](LICENSE) and is also shown
inside the app.

The name, wordmark, logo, launcher icon, splash art and brand illustrations are
original TQ Shreds artwork and are **not** covered by the Apache-2.0 grant. See
[`docs/BRAND_AND_TRADEMARK_POLICY.md`](docs/BRAND_AND_TRADEMARK_POLICY.md) and
[`docs/BRAND_ASSET_INVENTORY.md`](docs/BRAND_ASSET_INVENTORY.md).

[`THIRD-PARTY-NOTICES`](THIRD-PARTY-NOTICES) lists every bundled component and
reproduces the required MIT, BSD-3-Clause and Apache-2.0 texts, the Public
Suffix List notice under MPL-2.0, and the LLVM exception. The same content ships
offline in the app under **About → Licences and third-party notices**.

Copyright 2026 the TQ Shreds project author
(GitHub: [Tanishq07778](https://github.com/Tanishq07778)). No company, legal
entity or registered trademark is claimed.

## Known limitations

- **No notifications.** Reminder switches store your preference; delivery is not
  implemented, and the Settings screen says so.
- **No automatic or scheduled backup.** Backups are manual; the app only tells
  you when one is due.
- **Replace-only restore.** There is no merge, and app-private backups do not
  survive uninstall.
- **Backup integrity is a checksum, not security.** No encryption, no password.
- **No cloud sync, accounts, backend, Health Connect, wearables or social
  features.**
- **Not on Google Play.** The APK is sideloaded from GitHub Releases; there is no
  AAB or Play App Signing.
- **No physical-device verification.** Runtime checks were done on an Android 14
  emulator. A Redmi Note 11 SE was only checked for launch/render, so
  physical-device behaviour is **not claimed**.
- **One unreproduced native crash** (`SIGSEGV` in `libhermesvm.so`) was seen once
  during rapid theme switching on 0.1.0. It has not been reproduced in 0.1.1 and
  no fix is claimed.
- **Portrait only**, Android only.

## Documentation

| Document | Contents |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layers, startup, navigation, data layer |
| [`docs/TECH_STACK.md`](docs/TECH_STACK.md) | Verified versions and Android toolchain |
| [`docs/DATA_FLOW.md`](docs/DATA_FLOW.md) | Logging, schema, backup and restore flows |
| [`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md) | Verified schema, routes and stage status |
| [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md) | Feature-by-feature guide |
| [`docs/INSTALLATION_GUIDE.md`](docs/INSTALLATION_GUIDE.md) | Install, update, MIUI notes |
| [`docs/RELEASE_GUIDE.md`](docs/RELEASE_GUIDE.md) | Signing, building, releasing |
| [`docs/LICENSING_AUDIT.md`](docs/LICENSING_AUDIT.md) | Licence and provenance audit |
| [`docs/POST_STAGE_16_RELEASE.md`](docs/POST_STAGE_16_RELEASE.md) | 0.1.1 release report |

## Status

- **Version 0.1.1** (version code 2) — Stage 16 feature set plus licensing,
  original branding and offline notices.
- Verified on a Pixel 6 emulator (Android 14 / API 34). **No physical-device
  verification.**
- Notification delivery, cloud sync, accounts, scheduled backups and Play Store
  distribution are **not implemented**.

## Contributing

This is a personal project, but issues and pull requests are welcome. Please
open an issue before a large change. Do not include journal data, backups,
keystores or credentials in reports.

## Version history

| Version | Code | Notes |
|---|---|---|
| 0.1.1 | 2 | Apache-2.0 licensing, original branding, offline notices, public README |
| 0.1.0 | 1 | Stage 16 standalone signed release (retired branding) |
