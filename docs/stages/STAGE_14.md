# Stage 14 — Performance, Offline, Backup & Device QA: Completion Report

> **Status:** PASS on the Android emulator for performance measurement, offline operation, backup/restore, database integrity and release-quality checks. Physical Redmi Note 11 SE verification is **PARTIAL**: launch and Home rendering were observed on the real device, but on-device interaction could not be automated because MIUI blocks `adb` input injection. Notification delivery remains unimplemented from Stage 12. No dark mode, muscle map, splash redesign, or unrelated feature was added.
> **Authority:** This is the authoritative Stage 14 evidence, produced 2026-11-23 → 2026-11-25. Do not extend it with unverified claims.

## Stage information

- **Stage:** 14 — Performance, Offline, Backup & Device QA
- **Dates:** 2026-11-23 → 2026-11-25
- **Branch:** `repo/github-setup`
- **HEAD:** `2f2fe9f`
- **Commit created:** No
- **Schema change:** None (`DATABASE_VERSION` remains 3; no migration added)
- **Dependency changes:** `expo-file-system ~58.0.14` and `expo-document-picker ~58.0.5` (approved before installation; used only for backup file I/O). `package.json` and `package-lock.json` were rewritten by `npx expo install`.
- **Status:** PASS (emulator-verified); physical-device interaction and notification delivery outstanding.

## Objective

Make the app reliable for long-term everyday use: measure real performance on a multi-year journal, verify every core screen works with no network, complete the backup/restore workflow with integrity checks and safe failure handling, prove database integrity under repeated init, interrupted writes, restores and historical data, run device QA, run all gates, document, freeze, and stop. Stage 15 was not started.

## Files created

- `src/lib/backup-files.ts` — native backup file layer: app-private directory, atomic write (`.part` → verify → move), SAF export, folder request, document picker, text loading, listing.
- `src/lib/data/backup.ts` — persists `backup_last_completed_at` in the `preferences` table.
- `src/lib/data/integrity.ts` — `PRAGMA integrity_check` + `PRAGMA foreign_key_check` report.
- `tests/database-integrity.test.ts` — interrupted writes, cascade deletes, repeated init, historical isolation.
- `tests/performance.test.ts` — measured three-year dataset benchmark with per-query budgets.
- `docs/stages/STAGE_14.md` — this report.

## Files modified

- `src/lib/backup.ts` — backup metadata (`source`, `exportedAt`, `checksum`, entry counts), FNV-1a 32-bit checksum verification, `summarizeBackup`, `countBackupEntries`, `assertRestoreConsistency`, replace-mode restore (`RestoreOptions { mode: 'empty' | 'replace' }`), `clearUserData`, `insertBackupRows`, `assertForeignKeyIntegrity`, exclusive transaction helper, and the monthly-reminder helpers (`isBackupDue`, `describeBackupAge`, `buildBackupFileName`, `formatBackupTimestamp`).
- `src/app/settings.tsx` — BACKUP & RESTORE section replacing the Stage 13 placeholder: backup status (`BACKUP DUE` / `BACKUP UP TO DATE`), `CREATE BACKUP`, `SAVE COPY TO FOLDER`, `RESTORE FROM FILE`, confirmation dialog with backup metadata, success/error banners, busy states.
- `tests/backup.test.ts` — metadata/checksum, tamper rejection, replace-mode restore, rollback on failure, pre-validation, reminder and filename helpers.
- `tests/sqlite-test-db.ts` — `withExclusiveTransactionAsync` (`BEGIN IMMEDIATE`) matching `expo-sqlite`.
- `src/lib/data/index.ts` — exports for the two new data modules.
- `metro.config.js` — removed the hard-coded `/home/lenovo/TQShreds-linux-install/node_modules` paths left over from the old WSL symlink setup; the project now uses the stock Expo Metro config against its own `node_modules`.
- `package.json`, `package-lock.json` — the two approved dependencies.
- `docs/PROJECT_CONTEXT.md` — Stage 14 status, architecture, evidence, limitations, git state.

## Performance

### Method

`tests/performance.test.ts` builds an isolated in-memory SQLite database, seeds **1,095 days** (three years) of journal data in one transaction — a day per date, one meal with a food item, water, bodyweight every third day, a note every fifth day, and a completed workout with three sets every second day — then times the real data-layer functions used by the screens. Budgets fail the test if any query regresses. Measured on Node 22 / `node:sqlite` inside WSL (server-class CPU, so absolute numbers are optimistic versus a phone; the point is the shape and the budget guard).

### Results

| Operation | Time | Budget |
|---|---|---|
| Migration on an existing 3-year database | 2.2 ms | 500 ms |
| Calendar month | 0.5 ms | 250 ms |
| Day workouts | 0.1 ms | 250 ms |
| Day nutrition totals | 0.1 ms | 250 ms |
| Recent foods | 0.8 ms | 250 ms |
| Food search | 0.5 ms | 250 ms |
| Exercise history sessions | 1.9 ms | 250 ms |
| Exercise history totals | 0.7 ms | 250 ms |
| Exercise history summaries | 0.5 ms | 250 ms |
| Completed workouts in a year | 1.3 ms | 250 ms |
| Nutrition days in a year | 1.7 ms | 250 ms |
| Exercise progress in a year | 0.9 ms | 250 ms |
| Lifetime totals | 1.0 ms | 250 ms |
| Earliest progress date | 0.6 ms | 250 ms |
| Create backup (full journal) | 38.0 ms | 2,000 ms |
| Restore backup (full journal) | 170.5 ms | 5,000 ms |

### Interpretation and changes

- No application query needed optimisation. Every screen-level query is sub-2 ms on three years of data and the indexes added in earlier stages are doing their job; the backup/restore cost is dominated by JSON serialisation and row-by-row inserts inside one transaction.
- Lists are `ScrollView`-rendered with `useMemo` grouping. The largest (129-food library, 62-exercise archive) scrolls smoothly on the emulator; there was no measured jank, so no list rewrite or `FlatList` migration was justified.
- No images or assets are loaded per row; the only images are the static logo assets.
- Startup: first dev bundle takes ~50 s because Metro must transform ~1,700 modules in development. A warm relaunch reaches Home in a few seconds. A release/Hermes build is the meaningful startup number and was not measured this stage; the Android export is the closest available artifact.
- Emulator memory while running the full app (Expo Go dev runtime, not a release build): ~448 MB PSS, ~567 MB RSS. This includes the Expo Go shell, Hermes, the dev bundle and Fast Refresh, so it is an upper bound rather than an app figure.

## Offline verification

Airplane mode was enabled on the emulator (`cmd connectivity airplane-mode enable`; `Active default network: none` confirmed) before the sweep. The JS bundle still arrived through `adb reverse` over the debug transport, which is a development-only path; the app itself made no network calls and every screen rendered from SQLite.

| Area | Result | Evidence |
|---|---|---|
| Launch (cold, airplane mode) | **PASS** | Expo Go → TQ Shreds → Home with `Tuesday, November 24` |
| Calendar | **PASS** | November 2026 grid, activity dots on Nov 19/21, day selection |
| Day Overview / historical data | **PASS** | Nov 21: `4 SESSIONS`, `Stage13VerifyRow 60 kg × 5` |
| Workout logging screen | **PASS** | Workout Logger, `NEW SESSION`, `START WORKOUT` |
| Exercise history | **PASS** | 62 exercises, search, `Stage13VerifyRow 1 SESSION · 300 kg` |
| Food catalogue | **PASS** | `129 foods · built-in and custom · works offline`, categories |
| Food search | **PASS** | `chicken` → 5 results |
| Food details | **PASS** | `Chicken biryani`, 550 kcal, quantity recalculation |
| Nutrition | **PASS** | `NOV 23, 2026`, `0 / 2500`, macro totals |
| Progress | **PASS** | 30-day range, `5 SESSIONS`, `300 kg` volume |
| Stats | **PASS** | `ALL RECORDED`, 5 workouts, 1 set, 300 kg |
| Settings | **PASS** | Units, targets, reminders, database info, backup section |

No network-dependent path was found. The only networking in the project is the Metro dev connection.

## Backup and restore

### Policy and storage

- The monthly policy is a **reminder/status check**, not silent automatic backup: Settings shows `BACKUP DUE` when no backup exists or the last one is 30+ days old (`BACKUP_INTERVAL_DAYS = 30`), and `BACKUP UP TO DATE` otherwise.
- On-device backups are written to `documentDirectory/backups/` (app-private internal storage) and listed newest-first with a file count.
- A second path uses Android's Storage Access Framework (`requestDirectoryPermissionsAsync` + `createFileAsync`) so the user can save a copy to a real folder (for example `Documents/`). Only that exported copy can survive an uninstall, and only while the folder and the platform's behaviour keep it.
- The UI states the limitation explicitly: *"On-device backups live in app storage and are deleted if TQ Shreds is uninstalled — save a copy to a folder to keep one outside the app."*

### Backup format and integrity

- A backup is a versioned JSON document containing only user data: days, workouts, workout exercises, sets, meals, meal items, custom foods, custom exercises, water, bodyweight, notes, preferences. Built-in library rows are not duplicated; restores resolve built-in exercises by key and re-seed them if missing.
- Metadata records `formatVersion`, `appVersion`, `exportedAt`, `source` (`manual` / `pre_restore`), per-table `counts`, and a 32-bit FNV-1a `checksum` over a fixed field order.
- The checksum is an **integrity** check (detects truncation/edits), not a cryptographic signature; it does not authenticate the file.
- Restore validates structure and cross-references **before touching the database**: unsupported version, invalid JSON, checksum mismatch, unknown day/meal/workout references, and unavailable bundled exercises are all rejected with a readable message.

### Safe write and restore

- Writes go to a temporary `.part` file, are read back and compared byte-for-byte, and only then moved over the final name, so an interrupted write cannot replace a usable backup.
- Restore is **replace mode** inside one exclusive transaction: a `pre_restore` safety copy is written first, then user rows are cleared and re-inserted, then `PRAGMA foreign_key_check` must pass. Any failure rolls the transaction back and the existing journal is kept; the UI reports *"Restore failed. Your existing journal was kept."*
- Destructive restore requires explicit confirmation. The dialog names the export time and the entry counts and uses a destructive `REPLACE DATA` action with `CANCEL` alongside.
- Success is reported as *"Restore complete from <file>. A safety copy of your previous data is stored as <file>."*

### Defect found and fixed during device QA

The first restore attempt failed: `expo-document-picker` copies the chosen document into Expo Go's app cache (`file:///data/user/0/host.exp.exponent/cache/DocumentPicker/…`), and `expo-file-system/legacy` refuses to read paths outside the experience sandbox (`IOException: … isn't readable`). Fixed by reading the picked document with the modern `File` API (`new File(uri).text()`) and routing `content://` URIs through `StorageAccessFramework.readAsStringAsync`. After the fix the confirmation dialog and replace restore completed on the emulator, and the journal was byte-identical afterwards.

## Database integrity tests

`tests/database-integrity.test.ts` (isolated `TestSQLiteDatabase` instances; the user's database is never touched):

- Interrupted writes: a throwing transaction leaves zero partial water rows and a clean integrity report.
- Deleting a day cascades to workouts, workout exercises, sets, meals, meal items, water, bodyweight and notes, keeps foreign keys valid, and preserves user library rows (custom exercises and custom foods survive; built-ins are unchanged).
- Repeated initialisation: running `migrateDbIfNeeded` twice more preserves all row counts, keeps `user_version = 3`, and adds no duplicate seeds.
- Historical records stay isolated: a completed January workout keeps its volume and completion time while a newer day logs independently.

`tests/backup.test.ts` additionally covers: user-only contents, round-trip serialisation, checksum tamper rejection, replace-mode restore over a populated journal with bundled data preserved, rollback after a failed restore (dates and water unchanged, integrity clean), pre-validation rejection before any data is touched, monthly reminder boundaries, and filename/timestamp formatting.

Existing suites continue to cover schema upgrades (`database.test.ts`), built-in/custom food duplicate rejection (`food-search.test.ts`), custom-exercise duplicate rejection (`custom-exercises.test.ts`), and foreign-key cascades across all day-owned tables. No user database was opened, reset or cleared by any test; every test builds an isolated `TestSQLiteDatabase`.

## Device QA

### Emulator — Pixel 6 AVD (`Pixel_6_2`)

- Android 14 (API 34), 1080×2400, Expo Go 58.0.5, app served from Metro over `adb reverse`.
- Existing-data install: journal from earlier stages (`Nov 19`, `Nov 21`, 5 workouts, 300 kg volume, water target 3000 ml) loaded unchanged.
- Long scrolling: food library scrolled to the final `OTHER · 16` section with no jank or crash.
- Repeated navigation: three loops of Calendar → Back, Progress → Back, Stats → Back returned to Home each time.
- Background/foreground: Home → Home button → 8 s → deep link resume landed back on the same Day Overview with data intact.
- Force-stop/relaunch: two cold starts both reached Home with the journal intact.
- Airplane mode: full sweep above.
- Storage: 10 GB data partition, 7.9 GB free; database 152 KB; backup file 2.9 KB.
- Notifications: `POST_NOTIFICATION: ignore` (never requested). Reminders are saved locally and the UI says delivery is not active.
- Logcat: no `FATAL EXCEPTION`, no `ReactNativeJS` error, no unhandled rejection during the sweep.

### Physical — Redmi Note 11 SE (`22087RA4DI`)

- Android 11 (SDK 30), Expo Go 58.0.5 already installed, 49 GB data partition with **689 MB free (99 % used)**.
- Launch over USB (`adb reverse` + `exp://127.0.0.1:8081`) **PASS**: Home rendered with the correct date and layout at 1080×2400.
- **NOT VERIFIED on hardware:** in-app navigation, backup create/export/restore, long scrolling, background/foreground, force-stop, airplane mode. MIUI rejects `adb shell input` with `INJECT_EVENTS` (`USB debugging (Security settings)` is off), and no manual tap session was completed.
- Fresh install was not attempted: it would require clearing Expo Go data or installing a build on a phone that is 99 % full and holding the user's own apps.

## Release quality

- **Crashes:** none observed on the emulator; no fatal entries in logcat.
- **Warnings:** lint reports 0 errors and 19 warnings, all pre-existing `@typescript-eslint/array-type` style warnings in data modules; no new warnings were introduced.
- **Logs:** the only console output is the expected dev-mode Expo Go banner and the intentional `console.error` used by error-state handlers.
- **Accessibility/responsiveness:** no regression was introduced this stage; the new backup controls reuse existing button/label styles and text sizes. A dedicated accessibility audit was not performed and remains a follow-up, not a claimed pass.
- **Startup:** see Performance — dev-bundle startup only; release startup not measured.

## Quality gates

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit -p tsconfig.json` | **PASS** |
| Tests | `npm test` | **PASS** — 139 tests, 139 pass, 0 fail (128 top-level) |
| Lint | `npm run lint` | **PASS** — 0 errors, 19 warnings |
| Android export | `npx expo export --platform android` | **PASS** — see artifact note below |
| Emulator QA | manual sweep | **PASS** (offline, backup/restore, navigation, relaunch) |
| Physical QA | Redmi Note 11 SE | **PARTIAL** — launch verified; interaction NOT VERIFIED |

Export artifact: `/tmp/tq-export-stage14` inside WSL — Hermes bytecode `entry-b26549728cdd356de27fa18cf273bab4.hbc` (4.3 MB), total export 4.6 MB, `metadata.json` present. Exit 0.

## Known limitations

- Notification delivery is still not implemented (no `expo-notifications`); Settings says so and never claims delivery.
- App-private backups are lost on uninstall; only SAF-exported copies can outlive the app, and that depends on the folder and platform behaviour.
- Backup files are unencrypted JSON and the checksum is not cryptographic.
- There is no automatic/scheduled backup; the monthly policy is a visible reminder.
- Restore is replace-only; there is no merge mode.
- Progress and Stats still anchor `todayIso` at mount (carried over from Stage 13 and documented there).
- Physical-device interaction, airplane mode on hardware, fresh install, and notification permissions could not be verified.

## Git state

- Branch `repo/github-setup`, HEAD `2f2fe9f`.
- No commit, stage, reset, clean or stash was performed. All Stage 2–14 work remains uncommitted in the working tree, including the pre-existing `.agents/skills/` changes.
- Untracked new files include `src/lib/backup-files.ts`, `src/lib/backup.ts`, `src/lib/data/`, `tests/performance.test.ts`, `tests/database-integrity.test.ts`, `metro.config.js`, and `docs/stages/`.

## Freeze

Stage 14 is frozen at this state: performance is measured and guarded by a budget test, offline operation is verified on the emulator, backup/restore is complete with integrity checks and safe failure handling, database integrity is covered by tests, and all automated gates are green. Physical Redmi items that could not be exercised are recorded as NOT VERIFIED rather than assumed. Stage 15 was not started.
