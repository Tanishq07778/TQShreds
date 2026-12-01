# TQ Shreds — Architecture

> Verified against the working tree on 2026-12-01. Everything below describes
> the code that ships in `release/tq-shreds-0.1.1.apk`. See
> [`TECH_STACK.md`](TECH_STACK.md) for exact versions and
> [`DATA_FLOW.md`](DATA_FLOW.md) for the backup and restore internals.

## 1. Shape of the app

TQ Shreds is a single-user, offline Android app. There is no server, no network
client and no account. All state lives in one SQLite database inside the app's
private storage, and every screen reads and writes through a typed data layer.

```mermaid
flowchart TD
    A["Expo Router screens<br/>src/app/*.tsx"] --> B["Shared UI<br/>src/components"]
    A --> C["Typed data access<br/>src/lib/data/*"]
    A --> D["Pure helpers<br/>src/lib/*.ts"]
    B --> E["Theme + drawer providers<br/>src/lib/theme.tsx, drawer.tsx"]
    C --> F["expo-sqlite"]
    F --> G[("tq-shreds.db<br/>schema v3")]
    A --> H["Backup files<br/>src/lib/backup-files.ts"]
    H --> I["expo-file-system<br/>app-private folder"]
    H --> J["expo-document-picker<br/>SAF export / import"]
```

The rule enforced by the codebase: **screens never contain SQL**. Screens call
named functions in `src/lib/data/`, and calculations that can be tested without
a device live in framework-free modules under `src/lib/`.

## 2. Startup sequence

1. `SQLiteProvider` opens `tq-shreds.db` and runs `migrateDbIfNeeded`
   (`src/lib/database.ts`).
2. Migrations bring the schema to version 3, then a schema assertion checks that
   the expected tables and indexes exist.
3. Built-in foods (129) and exercises (61) are seeded idempotently, so an update
   never duplicates or removes rows the user owns.
4. `ThemeProvider` restores the saved Light / Dark / System preference.
5. `DrawerProvider` mounts the shared navigation drawer and its host overlay.
6. The Expo Router `Stack` renders the current route. Every route hides the
   native header and draws the app's own header row.

Failure to initialise is surfaced in-app; the app does not silently continue on
a half-migrated database.

## 3. Provider stack

`src/app/_layout.tsx` composes four layers, outermost first:

| Layer | Responsibility |
|---|---|
| `SQLiteProvider` | Opens the database once and exposes it to data modules |
| `ThemeProvider` | Semantic colour tokens, persisted appearance mode |
| `DrawerProvider` | Open/closed state and the animated drawer surface |
| `Stack` | File-based routing from `src/app/` |

Theme values are semantic (`background`, `surface`, `text`, `accent`, …), not
raw hex values, so a screen never hard-codes a palette. The drawer's open/closed
reducer is a pure function in `src/lib/drawer-state.ts` and is unit tested.

## 4. Navigation

Routes are files. Day-scoped screens take a `dayId` param; the drawer supplies
today's id when a destination needs one.

```mermaid
flowchart LR
    S["/ splash"] --> F["/foundation"]
    S --> H["/home"]
    H --> C["/calendar"]
    H --> D["/day-overview"]
    H --> W["/workout"]
    H --> N["/nutrition"]
    H --> P["/progress"]
    H --> ST["/stats"]
    C --> D
    D --> W
    D --> N
    W --> EP["/exercise-picker"]
    W --> EC["/exercise-create"]
    W --> EH["/exercise-history"]
    N --> FS["/food-search"]
    FS --> FD["/food-details"]
    N --> ME["/meal-entry"]
    SE["/settings"] --> AB["/about"]
    AB --> L["/licences"]
    SE --> L
```

The drawer is the primary way to move between the six journal destinations
(Home, Calendar, Workout, Nutrition, Progress, Stats) and three preferences
(Measurement units, Appearance, Backup & restore) plus About. Back navigation is
route-safe: a screen opened directly falls back to a sensible parent instead of
exiting the app.

Full route table with parameters:
[`PROJECT_CONTEXT.md` §6](PROJECT_CONTEXT.md).

## 5. Data layer

`src/lib/data/` holds one module per domain, re-exported by a barrel:

| Module | Owns |
|---|---|
| `days.ts` | Day rows and day lookup |
| `workouts.ts` | Workouts, exercises in a session, sets, templates, history |
| `exercises.ts` | Built-in and custom exercises |
| `nutrition.ts` | Foods, meals, meal items, totals, water |
| `food-catalogue.ts` | Built-in food seed data and serving maths |
| `food-serving.ts` | Serving-basis parsing and scaling |
| `tracking.ts` | Bodyweight and notes |
| `progress.ts` | Range aggregation for the Progress screen |
| `stats.ts` | Lifetime and range totals |
| `calendar.ts`, `day-overview.ts` | Month grid signals and one-day snapshot |
| `settings.ts` | Preferences, targets, storage facts |
| `backup.ts`, `integrity.ts` | Backup document, checksums, integrity checks |
| `validation.ts` | Shared input validation and error types |

All queries are parameterised. Multi-table writes run inside transactions.
Foreign keys are enabled, and `PRAGMA integrity_check` / `PRAGMA foreign_key_check`
are available for user-facing storage checks.

The as-built schema (14 tables, indexes and constraints) is documented in
[`PROJECT_CONTEXT.md` §5](PROJECT_CONTEXT.md). `DATA_MODEL.md` is an earlier
planning document and is not the authority for the shipped tables.

## 6. Android integration

- **Release manifest overlay** (`android/app/src/release/AndroidManifest.xml`)
  removes `INTERNET`, `SYSTEM_ALERT_WINDOW` and storage permissions from the
  release build. The shipped permissions are `VIBRATE` and an app-scoped
  dynamic-receiver permission.
- **Signing** lives in `android/app/build.gradle` and reads an ignored
  `signing/keystore.properties`. No credential is in version control.
- **Splash and icon** are generated by `expo-splash-screen` and the adaptive
  icon config in `app.json`; both point at `assets/brand/`.
- **System bars** follow the theme: `StatusBar` and `NavigationBar` are driven
  from the active theme inside `AppNavigator`.

## 7. Testing boundaries

| Tested in Node | Not testable off-device |
|---|---|
| Migrations, schema assertions, seeds | Layout, scrolling, touch targets |
| Every data module against SQLite | Animation timing and gesture feel |
| Backup/restore round trip and integrity | File-picker / SAF dialogs |
| Calendar, range, progress and stats maths | System dark mode, status bar contrast |
| Licence text equality with `LICENSE` | App startup on a real device |

24 test files run through `tsc` and Node's built-in runner against a
`node:sqlite` adapter. There is no Jest, no mocking library and no UI snapshot
testing.

## 8. Deliberate constraints

- **Single user, single device.** No merge, sync or multi-profile model.
- **Manual backups only.** The app can tell you a backup is due; it cannot run
  one in the background.
- **Replace-only restore.** Restoring never merges into existing data.
- **No network code.** The About screen's repository link hands off to the
  browser; nothing else leaves the app.
- **No chart library.** Charts are composed from `View`s so the visual language
  stays consistent and the bundle stays small.
