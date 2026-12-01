# TQ Shreds — Project Context

> **Inspection date:** 2026-12-01 (documentation/README pass). Code, schema and route facts were last re-verified by direct inspection on 2026-11-29.
> **Authority:** The repository is the authority. This document summarizes facts verified by direct source inspection on the date above. It must be updated whenever architecture, schema, routes, stage status, or the development environment changes.
> **Evidence legend:**
> - **[VERIFIED]** — directly inspected, read, or executed in this repository.
> - **[HISTORICAL]** — prior-session claim recorded in conversation, **not** re-verified against runtime evidence.
> - **[PLANNED]** — present only in specifications or design documents, not implemented.
>
> Do not treat [HISTORICAL] or [PLANNED] as verified. In particular: Stages 1–3 are **not** PASS; Stage 12 is **PARTIAL**; Stages 13–16 are PASS on the emulator only; physical Redmi Note 11 SE evidence is limited to launch/render.
>
> **Change note (2026-12-01, README & architecture documentation):** No application code, schema, dependency or artefact changed. `README.md` was revised as the public project README: real screenshot gallery, verified tech-stack table, architecture and offline/SQLite summaries, APK facts (size, SHA-256, v2 signer), corrected facts (61 built-in exercises, build-tools 37.0.0, compileSdk 37), and explicit limitations (notifications not implemented, no backend/cloud, FNV-1a checksum is integrity-only, physical device NOT TESTED). Ten real emulator screenshots were captured into `docs/screenshots/` (Home light/dark, Calendar, drawer, Workout, Nutrition, Food search, Progress, Stats, About, Licences), plus one dark-drawer capture that was not used. New documents: `docs/ARCHITECTURE.md`, `docs/TECH_STACK.md`, `docs/DATA_FLOW.md`, each with Mermaid diagrams where useful. `docs/POST_STAGE_16_RELEASE.md` was completed with the verified 0.1.1 artefact values, gate results and QA status. `docs/LICENSING_AUDIT.md` and `docs/stages/STAGE_16.md` were not edited.
>
> **Change note (2026-11-29, Stage 16):** Stage 16 (Release Audit & Standalone Production Build) was completed and frozen. The app now builds, signs and installs as a standalone production APK that needs neither Expo Go nor Metro. Two approved dependencies were added (`expo-system-ui ~58.0.7`, `expo-splash-screen ~58.0.15`); `app.json` gained `versionCode: 1`, `allowBackup: false`, the generated launcher/adaptive icons and the light/dark splash configuration, and the existing logo was reused without redesign (`assets/brand/icon.png`, `adaptive-icon.png`, `splash-logo.png`, `splash-logo-dark.png`). A new local release key was generated at `signing/tq-shreds-release.jks` with `signing/keystore.properties` (both gitignored, password never documented); `android/app/build.gradle` reads it with no debug fallback, and `android/app/src/release/AndroidManifest.xml` strips `INTERNET`, `SYSTEM_ALERT_WINDOW` and external-storage permissions from production. The native project is prebuild-generated and gitignored, so the signing block, the `-DCMAKE_OBJECT_PATH_MAX=250` argument and the manifest overlay must be re-applied after `expo prebuild --clean` (all documented in `docs/RELEASE_GUIDE.md`). Artifact: `release/tq-shreds-0.1.0.apk`, 96.58 MB, SHA-256 `5388AA5897C348EE872C07321FB4E15DD9A93BDB9400835B0D23EE4D2D8FB0FC`, APK Signature Scheme v2, signer `CN=TQ Shreds`, package `com.tqshreds.app`, minSdk 24 / targetSdk 36, permissions `VIBRATE` only. Verified on the Pixel 6 emulator in airplane mode: clean install, standalone cold launch (2180 ms first, 628–1929 ms later, 160 ms hot), Home, Calendar, Day Overview, Workout, Exercise History, Food Search, Food Details, Nutrition (entry added), Progress, Stats, Settings, About, drawer open/backdrop/Back/highlight, profile persistence across force-stop, kg↔lb, Light/Dark/System with a live night-mode toggle on the same PID, backup creation, both SAF pickers, and update-over-install preserving data. Scrolling: 199 frames, 3.52 % janky, 50th 17 ms / 99th 32 ms, 0 missed vsync; PSS ≈ 96.9 MB. **One unreproduced native crash** (`SIGSEGV` in `libhermesvm.so`, GWP-ASan invalid free) occurred once during rapid theme switching and did not recur across 6+ launches, repeated switches and an 18-tap stress pass, so runtime stability is recorded as **PARTIAL**. Notifications remain unimplemented (Stage 12 PARTIAL, stated in-app), physical Redmi Note 11 SE is **NOT TESTED**, and Play/AAB distribution is **NOT CLAIMED**. Gates: typecheck PASS, **176/176 tests**, lint **0 errors / 19 pre-existing warnings**, Android export PASS. No schema change (`DATABASE_VERSION` remains 3), no feature change, no commit. Docs added: `docs/RELEASE_GUIDE.md`, `docs/INSTALLATION_GUIDE.md`, `docs/USER_GUIDE.md`. Evidence: `docs/stages/STAGE_16.md`. Sections 2, 3, 7, 8, 9, 11, 12 and 13 were updated.
>
> **Change note (2026-11-28, Stage 15):** Stage 15 (persistent Light/Dark/System theme plus the supplemental navigation drawer) was completed and frozen as **PASS on the Android emulator**. The theme is now driven by one semantic `ThemeColors` contract in `src/constants/theme.ts` (light: beige/cream/orange/black; dark: charcoal/warm orange/warm white, not an inversion); screens read tokens through `useThemeStyles`, and `src/lib/theme.tsx` owns the persisted `theme_mode` preference in the existing `app_preferences` table, so no migration was needed. `expo-navigation-bar ~58.0.4` was approved and added; `app.json` gained `userInterfaceStyle: "automatic"`, which is what makes `useColorScheme` report Android's appearance at all — before that change System stayed light while the emulator was dark. Toggling the emulator's night mode while the app stayed open switched the whole UI and logo with no restart and no white flash. A dark logo variant (`assets/brand/tq-shreds-logo-dark.png`, white `TQ`, unchanged orange `SHREDS`) is selected by `AppLogo`. Creator attribution was removed from the footer, Settings and About; `AppFooter` now renders only a confirmed license and is therefore empty because no license exists. The supplemental drawer is a single `DrawerProvider`/`DrawerHost` in the root layout with a hamburger in every screen header (Home, Calendar, Day Overview, Workout, Exercise Picker, Custom Exercise, Exercise History, Food Search, Food Details, Nutrition, Meal Entry, Progress, Stats, Settings, About). It marks the current destination with an accent bar plus `CURRENT`, closes on backdrop tap, Android Back and selection, and links Measurement Units / Appearance / Backup & Restore to `/settings` sections and About to the new `/about` route. The drawer header holds the logo, a local display name (default `Your Name`, validated, inline-editable, persisted), and an initials avatar; it is explicitly not an account and never presented as creator/owner. `/about` shows the real version from Expo config (`0.1.0`), a build row only when a `versionCode` exists, the real GitHub URL, and offline-first copy. A dark-mode contrast regression was found on Home's cyan workout band (cream text on cyan) and fixed with `onSecondary`. Gates: typecheck PASS, **176/176 tests** (37 new), lint **0 errors / 19 pre-existing warnings**, Android export PASS. No schema change, no commit. Physical Redmi Note 11 SE was **not** verified this stage. Evidence: `docs/stages/STAGE_15.md`. Sections 3, 4.2, 6, 7, 8, 9 and 12 were updated.
>
> **Change note (2026-11-25, Stage 14):** Stage 14 (Performance, Offline, Backup & Device QA) was completed and frozen as **PASS on the Android emulator**, with physical Redmi Note 11 SE evidence **PARTIAL** (launch and Home render observed; on-device taps could not be automated because MIUI blocks `adb` input injection). Performance was measured against a synthetic three-year journal (1,095 days): every screen query ≤ 2.2 ms, full backup 38.0 ms, full restore 170.5 ms, now guarded by `tests/performance.test.ts`. A full airplane-mode sweep verified launch, Calendar, Day Overview, Workout, Exercise History, food catalogue/search/details, Nutrition, Progress, Stats and Settings with no network dependency. Backup/restore is complete: monthly reminder policy (`BACKUP_INTERVAL_DAYS = 30`), app-private `documentDirectory/backups/` with atomic `.part` writes, SAF folder export, versioned JSON with FNV-1a checksum and per-table counts, pre-restore safety copy, replace-mode restore in one exclusive transaction, rollback on failure, and readable success/error states. Two dependencies were approved and added (`expo-file-system ~58.0.14`, `expo-document-picker ~58.0.5`); `package.json`/`package-lock.json` changed and `node_modules` is now a real directory on the Windows drive. `metro.config.js` was reduced to the stock Expo config after the old WSL-specific paths broke resolution. A restore defect (DocumentPicker cache path rejected by the legacy FS) was fixed with the modern `File` API plus SAF reads. Gates: typecheck PASS, **139/139 tests**, lint **0 errors / 19 pre-existing warnings**, Android export PASS. No schema change (`DATABASE_VERSION` remains 3), no commit. Notification delivery is still absent (Stage 12 remains PARTIAL). Evidence: `docs/stages/STAGE_14.md`. Sections 2, 3, 4.4, 6, 7, 8, 9, 11, 12 and 13 were updated.
>
> **Prior change note (2026-11-21, Stage 13):** Stage 13 (Final Application Integration) was audited and frozen as **PASS on the Android emulator**. Every transition between the 14 screens was walked, including historical days, workout completion, custom exercises, food add/edit/delete, and settings persistence. Five genuine integration defects were fixed with minimal changes: Calendar/Home captured "today" at mount (now read at press/load time), Calendar could open a stale day after month browsing (now resolves `selectedDate` via `getOrCreateDay` and keeps selection inside the visible month), Workout completion left the finished logger in the Back stack and could duplicate Day Overview (now `router.dismissTo`), Day Overview listed empty persisted meal rows after the last food entry was deleted (now ignored, matching the Nutrition Log), and Calendar lacked retry/back actions. Gates: typecheck PASS, **128/128 tests** (one new `isIsoDateInMonth` regression test), lint **0 errors / 19 pre-existing warnings**, Android export PASS. No schema migration (`DATABASE_VERSION` remains 3), no dependency or `package-lock.json` change, no commit. Physical Redmi Note 11 SE was **not** connected; reminder delivery is still absent (Stage 12 remains PARTIAL). Evidence: `docs/stages/STAGE_13.md`. Sections 3, 7, 8, 11, 12, and 13 were updated.
>
> **Prior change note (2026-11-19, Stage 12):** Stage 12 (Settings & Preferences) was implemented and emulator-verified but is reported **PARTIAL**. A new `/settings` route opens from a 48 dp `Open settings` gear in the Home, Nutrition Log, and Stats headers, with Preferences (bodyweight `kg`/`lb`, water target, macro targets), Reminders (three independent switches), Data & Storage (real `tq-shreds.db` name, `page_count × page_size` size, schema `v3`, offline-first mode), and About (logo, name, real version `0.1.0`, `Created by Tanishq`, license omitted because none is confirmed). Bodyweight stays canonical in kilograms; `src/lib/units.ts` converts only for display/input with the exact avoirdupois pound, and the preference is `unit_bodyweight` in the existing `app_preferences` table. **Notification delivery was not implemented:** `expo-notifications` is absent and adding a dependency was prohibited, so the reminder switches persist but clearly state delivery is not active. No schema migration was required (`DATABASE_VERSION` remains 3) and no dependency changed. Tests rose to **127**, lint stayed at **0 errors / 19 warnings**, and the Android export succeeded. The transparent brand logo was replaced with the user-supplied mark (black `TQ`, orange `SHREDS`, `1134 × 767`). Physical Redmi Note 11 SE testing was **not** performed. Evidence: `docs/stages/STAGE_12.md`. Sections 3, 4.2, 4.5, 5.3, 6, 7, 8, 11, 12, and 13 were updated.
>
> **Prior change note (2026-11-18, Stage 11):** Stage 11 (Fitness & Nutrition Statistics) was implemented, verified on the Android emulator, and frozen. A new `/stats` route derives every figure from SQLite: lifetime completed workouts/sets/exercises/strength volume, range-scoped sessions/active days/volume, a completed-session frequency chart, cardio duration and distance where recorded, nutrition averages for genuinely logged days, logging consistency, per-movement summaries, and calendar week/month comparisons. Ranges `7D`/`30D`/`90D`/`ALL` appear only when the recorded history spans them (`ALL` always available); comparisons use Monday weeks and calendar months and show `NO PRIOR DATA` rather than inventing a delta. Incomplete workouts and pending sets are excluded, missing nutrition days are blank rather than zero, and no PRs/goals/projections are produced. The data layer gained read-only `getLifetimeWorkoutTotals` and `getCardioTotalsInRange`; the pure helper module `src/lib/stats.ts` holds ranges, periods, aggregation, and formatting, while Stage 10's range queries and `src/lib/progress.ts` are reused unchanged. Home's single `PROGRESS` band became a `PROGRESS` / `STATS` two-band row. No schema migration was required (`DATABASE_VERSION` remains 3) and no dependency changed. Tests rose to **112**, lint stayed at **0 errors / 19 warnings**, and the Android export succeeded. Stage 12 has **not** started. Physical Redmi Note 11 SE testing still has **not** been performed. Evidence: `docs/stages/STAGE_11.md`. Sections 3, 4.2, 4.5, 5.3, 6, 7, 8, 11, 12, and 13 were updated.
>
> **Prior change note (2026-11-17, Stage 10):** Stage 10 (Progress Tracking) was implemented, verified on the Android emulator, and frozen. A new `/progress` route turns recorded history into three honest trends: bodyweight (metrics, chart, history, inline log with validation), workout frequency and completed-session summaries, per-exercise progress from completed sets, and nutrition averages/calorie/macro trends. Ranges `7D`/`30D`/`90D`/`ALL` switch the whole screen; `ALL` spans the earliest recorded activity. Missing days are never estimated: bodyweight connects only recorded measurements, workout days without a session render no bar, and nutrition averages include only days with logged food while a logged zero stays a real `0`. Data layer gained `getBodyweightSeries`, `getCompletedWorkoutSummaries`, `getNutritionDaysInRange`, `getExerciseProgressInRange`, and `getEarliestProgressDate` (all read-only and range-bounded), plus the pure helper module `src/lib/progress.ts`. Home gained a full-width `PROGRESS` band below the `NUTRITION` / `DAY OVERVIEW` action row, and exercise rows link to `/exercise-history?exerciseId=`. No schema migration was required (`DATABASE_VERSION` remains 3) and no dependency changed. Tests rose to **102**, lint stayed at **0 errors / 19 warnings**, and the Android export succeeded. Stage 11 has **not** started. Physical Redmi Note 11 SE testing still has **not** been performed. Evidence: `docs/stages/STAGE_10.md`. Sections 3, 5.3, 6, 7, 8, 11, 12, and 13 were updated.
>
> **Prior change note (2026-11-16, Stage 9):** Stage 9 (Complete Nutrition Log) was implemented, verified on an Android emulator, and frozen. `/nutrition` is now a day-scoped diary (`?dayId=`; today when absent) with four canonical meal sections, per-entry rows, per-meal macros, daily totals with target progress, silent refresh on focus, and loading / error+retry / `DAY NOT FOUND` states. A new `/meal-entry?itemId=` route edits one entry: quantity stepper + direct entry with live recalculation through the Stage 8 domain module, meal reassignment, save, and delete with confirmation. The selected day now propagates `nutrition → /food-search?dayId= → /food-details?dayId=`, Day Overview gained `OPEN NUTRITION LOG`, and Home passes today's `dayId`. Data layer gained `getMealItemById`, `getMealById`, and `updateMealItem({ mealId, quantity })`, which writes only `meal_id` and `quantity` so historical values are never rewritten. No schema migration was required (`DATABASE_VERSION` remains 3) and no dependency changed. Tests rose to **90**, lint stayed at **0 errors / 19 warnings**, and the Android export succeeded. Stage 10 has **not** started. Physical Redmi Note 11 SE testing still has **not** been performed. Evidence: `docs/stages/STAGE_9.md`. Sections 3, 4.2, 4.5, 5.3, 6, 7, 8, 11, 12, and 13 were updated.
>
> **Prior change note (2026-11-16, UI polish pass — not a stage):** A focused UI-polish/feature-completion pass was implemented and verified on the Android emulator. The Nutrition Log was rebuilt on `react-native-safe-area-context` with a `ScrollView`, shared padding, a compact hierarchy, and percent-based macro fills (fixing the Android status-bar overlap). Custom exercises were added through a new `/exercise-create?workoutId=` route with canonical categories, case-insensitive duplicate rejection, and strength/cardio logging derived from category (no schema change). The real brand logo is now rendered from a derived transparent PNG (`assets/brand/tq-shreds-logo-transparent.png`, 1046×626) with no black field and no blend modes. A restrained `Created by Tanishq` footer and one unique motivational line per primary screen were added. Tests rose to **78**, lint stayed at **0 errors / 19 warnings**, and the Android export succeeded. Stage 9 had **not** started at that point. Physical Redmi Note 11 SE testing still has **not** been performed. Evidence: `docs/stages/UI_POLISH_AUDIT.md`.
>
> **Prior change note (2026-11-15, Stage 8):** Stage 8 (Food Details & Macro Estimate) was implemented, verified on an Android emulator, and frozen. A new `/food-details?foodId=&dayId=` route shows food identity/provenance, base nutrition, a unit-aware quantity editor, live proportional macro recalculation, meal selection, and a guarded quantity-accurate add-to-meal that returns to `/nutrition`. A new domain module `src/lib/data/food-serving.ts` is the single authority for serving-basis parsing, stepper steps, amount↔quantity conversion, quantity validation, and scaling. Food Search rows now open details (its one-serving quick-add is preserved behind a `+` control). No schema migration was required (`DATABASE_VERSION` remains 3) and no dependency changed. Sections 3, 4.2, 4.5, 5.3, 6, 7, 8, 11, 12, and 13 were updated. Its completion evidence is persisted in `docs/stages/STAGE_8.md`. Stage 9 has **not** started. Redmi Note 11 SE hardware testing still has **not** been performed.
>
> **Prior change note (2026-11-14, Stage 7):** Stage 7 (Food Search & Food Database) was implemented, verified on an Android emulator, and frozen. A 129-entry built-in food catalogue now seeds idempotently on every install, and a new `/food-search` route provides search, category browsing, recents, custom-food creation, and single-serving add-to-meal. Sections 3, 4.2, 4.5, 5.2, 5.3, 6, 7, 8, 11, 12, and 13 were updated. Its completion evidence is persisted in `docs/stages/STAGE_7.md`. No schema migration was required (`DATABASE_VERSION` remains 3) and no dependency changed. Stage 8 has **not** started. Redmi Note 11 SE hardware testing still has **not** been performed.
>
> **Prior change note (2026-11-13, Stage 6):** Stage 6 (Exercise History) was implemented, verified on an Android emulator, and frozen. Sections 4.2, 4.5, 5.3, 6, 7, 8, and 13 were updated. Its completion evidence is persisted in `docs/stages/STAGE_6.md`. No schema migration was required (`DATABASE_VERSION` remains 3) and no dependency changed.
>
> **Prior change note (2026-11-13, Stage 5):** Stage 5 (Workout / Exercise Logger) was implemented, verified on an Android emulator, and frozen. Its completion evidence is persisted in `docs/stages/STAGE_5.md`.
>
> **Prior change note (2026-11-12, Stage 4):** Stage 4 (Day Overview) was implemented, verified on an Android emulator, and frozen. Evidence: `docs/stages/STAGE_4.md`.

---

## 1. Product Purpose & Constraints

TQ Shreds is a **personal, Android-only, portrait-only, offline-first fitness and nutrition journal**. It is a daily logging companion, not a SaaS dashboard. It tracks workouts (exercises, sets, weight/reps, cardio duration/distance), food and macros, water, bodyweight, daily notes, and fitness goals, with calendar history and progress/stats.

### Hard constraints (from `CLAUDE.md`, `docs/PRODUCT_SPEC.md`, ADR-0001, ADR-0003) **[VERIFIED]**

- Android only; portrait only.
- React Native + Expo + TypeScript; Expo Router; Hermes.
- Local SQLite via `expo-sqlite` is the **sole source of truth**.
- No backend, account, cloud sync, Health Connect, wearables, or social features.
- No network dependency required for core use.
- User journal data stays on-device; backup is selective and local-only.
- Priority order: **reliability → responsiveness → logging speed → visual polish → useful analytics → feature breadth**.
- Do not replace SQLite, add a backend, add authentication, or introduce a remote database.

### Visual identity **[VERIFIED]**

Original TQ Shreds identity: cream `#F8EEDB`, ink `#191816` and orange `#F47738`/`#FF8A4C`; an italic heavy `TQ` monogram over an orange speed bar with a custom `SHREDS` wordmark. Strong condensed display typography, flat sections with strong dividers, restrained radius, purposeful motion. All brand artwork was regenerated for 0.1.1 by the original, dependency-free generator `tools/brand/generate_brand_assets.py`; the 0.1.0 Dragon Ball-derived artwork is retired and archived outside the published repository (see `docs/BRAND_AND_TRADEMARK_POLICY.md`).

---

## 2. Verified Technology Stack

Verified from `package.json`, `package-lock.json`, and `npm ls --depth=0` (exit 0). **[VERIFIED]**

| Technology | Version | Responsibility |
|---|---|---|
| Expo | ~58.0.17 | SDK, config, lint command, export |
| expo-router | ~58.0.25 | File-based routing, typed routes |
| expo-sqlite | ~58.0.13 | Local SQLite, `SQLiteProvider`, `useSQLiteContext` |
| expo-constants | ~58.0.13 | App constants |
| expo-document-picker | ~58.0.5 | Backup restore file picker (Stage 14) |
| expo-file-system | ~58.0.14 | Backup file writes, SAF export, reads (Stage 14) |
| expo-linking | ~58.0.14 | URL/scheme linking |
| expo-navigation-bar | ~58.0.4 | Android system-bar icon contrast (Stage 15) |
| expo-splash-screen | ~58.0.15 | Native splash configuration (Stage 16) |
| expo-system-ui | ~58.0.7 | Background colour / UI style bridge for the native build (Stage 16) |
| react | 19.3.0 | UI runtime |
| react-native | 0.88.0 | Native framework (Hermes) |
| react-native-reanimated | 4.7.1 | Splash/character motion |
| react-native-worklets | 0.13.0 | Reanimated 4 worklet runtime |
| react-native-safe-area-context | ~5.10.1 | Safe area handling |
| react-native-screens | ~4.30.0 | Native screen containers |
| typescript | ~6.0.3 | Type checking |
| eslint | ^9.0.0 (9.39.5 installed) | Lint |
| eslint-config-expo | ~58.0.4 | Expo flat ESLint config |
| Node (WSL) | v22.23.3 | Build/test runtime (nvm) |
| npm (WSL) | 10.9.9 | Package management |

**Notes:**
- No `babel.config.js` is present. `babel-preset-expo` (nested at `node_modules/expo/node_modules/babel-preset-expo`) automatically injects `react-native-worklets/plugin` when `react-native-worklets` is installed. **[VERIFIED]**
- No backend, auth, cloud, or AI service is present. **[VERIFIED]**
- `app.json` enables `experiments.typedRoutes` and plugins `expo-router`, `expo-sqlite` and `expo-splash-screen`. **[VERIFIED]**
- `expo-file-system` and `expo-document-picker` were added in Stage 14 after explicit approval, solely for local backup file I/O. No network library exists. **[VERIFIED]**
- `expo-system-ui` and `expo-splash-screen` were added in Stage 16 after explicit approval, solely for the native splash/background configuration. The release APK requests no network permission. **[VERIFIED]**
- Release build toolchain: JDK from Android Studio JBR, Gradle 9.4.1 via the wrapper, Android build-tools 37.0.0, compileSdk 37, targetSdk 36, minSdk 24, NDK 27.1.12297006. **[VERIFIED]**

---

## 3. Repository Structure

Root: `C:\AI-Tools\TQShreds` (Windows) / `/mnt/c/AI-Tools/TQShreds` (WSL).
Branch: `repo/github-setup`; `HEAD = main = origin/main = 2f2fe9f` ("feat: implement splash brand experience"). Remote: `https://github.com/Tanishq07778/TQShreds.git`. **[VERIFIED]**

### Documentation & configuration **[VERIFIED]**

| Path | Responsibility |
|---|---|
| `CLAUDE.md` | Repository constitution / authority order / stage gates |
| `AGENTS.md` | OpenCode entry point: mandatory reading order (`CLAUDE.md` → `docs/PROJECT_CONTEXT.md`) |
| `README.md` | Public project README: features, screenshots, install, build, data/privacy, licensing |
| `LICENSE` | Canonical, unmodified Apache-2.0 text (11,357 bytes, 201 lines) |
| `NOTICE` | Project attribution, Apache-2.0 scope, brand carve-out |
| `THIRD-PARTY-NOTICES` | Bundled dependency notices, PSL/MPL-2.0 notice, LLVM exception, build-only list |
| `docs/LICENSING_AUDIT.md` | Licence/provenance audit of the 0.1.0 tree (evidence; not edited) |
| `docs/BRAND_AND_TRADEMARK_POLICY.md` | Code vs brand licensing layers, reserved assets, permitted/prohibited use |
| `docs/BRAND_ASSET_INVENTORY.md` | Brand palette, asset table, safe-zone measurements, regeneration steps |
| `docs/POST_STAGE_16_RELEASE.md` | 0.1.1 compliance-release report and verification evidence |
| `docs/PRODUCT_SPEC.md` | Product requirements and scope |
| `docs/DESIGN_SPEC.md` | Visual/motion design constitution |
| `docs/UX_RULES.md` | 24 UX rules |
| `docs/AGENT_HARNESS.md` | Execution guide subordinate to `CLAUDE.md` |
| `docs/DEVELOPMENT.md` | Development workflow and gates |
| `docs/DATA_MODEL.md` | Suggested data model (**not** an as-built schema) |
| `docs/UI_SCREEN_MAP.md` | 12 planned screens and important states |
| `docs/decisions/0001–0003` | Accepted ADRs (local-first, page-by-page, selective backup) |
| `docs/PROJECT_CONTEXT.md` | This document |
| `docs/stages/STAGE_4.md` | Stage 4 completion report — authoritative verification evidence |
| `docs/stages/STAGE_5.md` | Stage 5 completion report — authoritative verification evidence |
| `docs/stages/STAGE_6.md` | Stage 6 completion report — authoritative verification evidence |
| `docs/stages/STAGE_7.md` | Stage 7 completion report — authoritative verification evidence |
| `docs/stages/STAGE_8.md` | Stage 8 completion report — authoritative verification evidence |
| `docs/stages/STAGE_9.md` | Stage 9 completion report — authoritative verification evidence |
| `docs/stages/STAGE_10.md` | Stage 10 completion report — authoritative verification evidence |
| `docs/stages/STAGE_11.md` | Stage 11 completion report — authoritative verification evidence |
| `docs/stages/STAGE_12.md` | Stage 12 completion report — authoritative verification evidence (PARTIAL) |
| `docs/stages/STAGE_13.md` | Stage 13 completion report — authoritative verification evidence |
| `docs/stages/STAGE_14.md` | Stage 14 completion report — authoritative verification evidence (physical device PARTIAL) |
| `docs/stages/STAGE_15.md` | Stage 15 completion report — theme system and navigation drawer |
| `docs/stages/STAGE_16.md` | Stage 16 completion report — release audit and standalone production build |
| `docs/ARCHITECTURE.md` | Layered architecture, startup order, provider stack, navigation, data layer, testing boundaries |
| `docs/TECH_STACK.md` | Verified application, persistence, build and Android toolchain versions |
| `docs/DATA_FLOW.md` | Logging, schema, backup and restore flows with Mermaid diagrams |
| `docs/RELEASE_GUIDE.md` | Build, signing, versioning, AAB and prebuild-survival instructions (Stage 16) |
| `docs/INSTALLATION_GUIDE.md` | Installing and updating the standalone APK (Stage 16) |
| `docs/USER_GUIDE.md` | End-user feature guide (Stage 16) |
| `docs/stages/UI_POLISH_AUDIT.md` | UI-polish pass evidence (not a stage) |
| `.agents/skills/` | 22 local skills with `SKILL.md` + `README.md` registry |
| `app.json` | Expo config (name, slug, version `0.1.1`, versionCode `2`, `allowBackup: false`, `userInterfaceStyle: "automatic"`, icon/adaptive-icon/splash, plugins) |
| `package.json` | Scripts and dependencies |
| `tsconfig.json` | TypeScript config (`strict: true`, includes `.expo/types`) |
| `eslint.config.js` | Expo flat ESLint config |
| `metro.config.js` | Stock Expo Metro config (`getDefaultConfig(__dirname)`); the old WSL-specific paths were removed in Stage 14 |
| `.gitignore` | Ignores `node_modules`, `.expo`, `dist`, `.test-dist`, `android/`, `signing/`, `release/`, `*.apk`, `*.jks`, `*.keystore`, etc. |
| `signing/` (gitignored) | `tq-shreds-release.jks` + `keystore.properties` — local release key, must be backed up (Stage 16) |
| `release/` (gitignored) | Installable production APKs: `tq-shreds-0.1.0.apk` (frozen) and `tq-shreds-0.1.1.apk` (current, post-Stage 16) |
| `tools/brand/generate_brand_assets.py` | Original, dependency-free brand artwork generator (Python 3.10+) |
| `tools/licensing/sync_licence_texts.py` | Regenerates `src/constants/apache-2.0.ts` from `LICENSE` |
| `archive/` (gitignored) | Retired 0.1.0 brand artwork, kept locally for audit only; never distributed |
| `android/` (gitignored) | Prebuild-generated native project; re-apply signing block, CMake path argument and release manifest overlay after `prebuild --clean` (Stage 16) |

### Source tree **[VERIFIED]**

| Path | Responsibility |
|---|---|
| `src/app/` | Expo Router routes (see §6) |
| `src/components/brand/` | `AnimatedCharacter.tsx`, `TemporaryCharacterArtwork.tsx`, `AppLogo.tsx` |
| `src/components/GearButton.tsx` | Header gear action with `Open settings` label (Stage 12) |
| `src/components/DrawerButton.tsx` | Hamburger trigger for the shared navigation drawer (Stage 15) |
| `src/components/AppFooter.tsx` | Optional license footer; renders nothing while no license is confirmed, creator attribution removed (Stage 15) |
| `src/constants/theme.ts` | Semantic `ThemeColors` contract, light/dark palettes, mode resolution, contrast helper (Stage 15) |
| `src/constants/app.ts` | About copy, GitHub URL, version/build resolvers, optional license label (Stage 15) |
| `src/lib/theme.tsx` | `ThemeProvider`, `useTheme`, `useThemeStyles`; follows Android while open (Stage 15) |
| `src/lib/drawer.tsx` | Drawer provider/host, backdrop, Back handling, profile card, navigation and preference entries (Stage 15) |
| `src/lib/drawer-state.ts` | Pure drawer open/close reducer and destination/active-route helpers (Stage 15) |
| `src/lib/profile.ts` | Local display name validation, persistence in `app_preferences`, avatar initials (Stage 15) |
| `src/lib/database.ts` | DB name/version, schema DDL, migration, schema assertion, exercise and food seeds |
| `src/lib/data/` | Data access by domain (`index.ts` barrel) |
| `src/lib/data/days.ts` | Day get/create/delete |
| `src/lib/data/workouts.ts` | Workouts, exercises, sets, templates, history, volume |
| `src/lib/data/nutrition.ts` | Foods (search, library, seeding, custom creation), meals, meal items (read/insert/edit/delete), totals, macro targets |
| `src/lib/data/food-catalogue.ts` | 129-entry typed built-in food dataset, categories, category helpers |
| `src/lib/data/food-serving.ts` | Serving-basis parsing, quantity steps/conversion/validation, scaled nutrition (Stage 8) |
| `src/lib/data/tracking.ts` | Water, bodyweight, notes, preferences, units |
| `src/lib/data/exercises.ts` | Exercise library + built-in seed (61 exercises) |
| `src/lib/data/day-overview.ts` | `getDaySnapshot` — hydrates one day for the Day Overview screen |
| `src/lib/data/calendar.ts` | Calendar month activity aggregation |
| `src/lib/data/progress.ts` | Read-only range-bounded progress queries (bodyweight, completed workouts, nutrition days, exercise progress, earliest activity) |
| `src/lib/data/stats.ts` | Read-only lifetime workout totals and completed cardio range totals (Stage 11) |
| `src/lib/data/settings.ts` | Settings preference persistence, safe reads, and real SQLite storage counters (Stage 12) |
| `src/lib/data/backup.ts` | `backup_last_completed_at` preference persistence (Stage 14) |
| `src/lib/data/integrity.ts` | `PRAGMA integrity_check` + `PRAGMA foreign_key_check` report (Stage 14) |
| `src/lib/data/validation.ts` | `ValidationError` + `assert*` input guards |
| `src/lib/calendar.ts` | Pure date/grid helpers |
| `src/lib/progress.ts` | Pure progress helpers: ranges/bounds, daily & weekly buckets, aggregation, weight change, validation |
| `src/lib/stats.ts` | Pure stats helpers: range availability/default, Monday weeks, calendar periods, filtering, summaries, deltas, formatting |
| `src/lib/settings.ts` | Pure settings defaults, reminder types, stored-boolean parsing, target validation, byte formatting (Stage 12) |
| `src/lib/units.ts` | Bodyweight kg↔lb conversion, display/input formatting, unit-aware parsing (Stage 12) |
| `src/lib/format.ts` | Date/number/duration/distance/set/quantity formatters |
| `src/lib/home.ts` | `getTargetPercent` |
| `src/lib/backup.ts` | Versioned user-data backup: metadata/checksum, validation, replace-mode restore, reminder helpers (Stage 14) |
| `src/lib/backup-files.ts` | Native backup file layer: app-private directory, atomic write, SAF export, document picker, reads (Stage 14) |
| `src/app/licences.tsx` | Offline Licences & Notices screen (accordion, theme-aware, Back-safe) |
| `src/constants/licences.ts` | Bundled notice texts, copyright line, section model for the Licences screen |
| `src/constants/apache-2.0.ts` | Generated Apache-2.0 text (byte-equal to `LICENSE`; do not hand-edit) |
| `tests/` | 24 test files (189 tests) + `sqlite-test-db.ts` (Node `node:sqlite` in-memory/file adapter) |
| `dist/` | Prior Android JS export (gitignored) |
| `assets/brand/tq-shreds-logo.png` | Master lockup, 900 × 698, ink/orange on cream (README, press) |
| `assets/brand/tq-shreds-logo-transparent.png` | In-app light-theme logo, 820 × 618, transparent |
| `assets/brand/tq-shreds-logo-dark.png` | In-app dark-theme logo, 820 × 618, cream/orange |
| `assets/brand/icon.png` | Legacy launcher icon, 1024 × 1024 on cream |
| `assets/brand/adaptive-icon.png` | Adaptive foreground, transparent, content inside the 66 dp safe circle |
| `assets/brand/adaptive-icon-background.png` | Adaptive background reference field (`#F8EEDB`) |
| `assets/brand/splash-logo.png` / `splash-logo-dark.png` | Splash artwork for light and dark |

### Git state on 2026-12-01 **[VERIFIED]**

- **Committed baseline:** Stage 0 foundation (DB v1) + an earlier Stage 1 splash. `HEAD = 2f2fe9f`.
- **Uncommitted working tree:** all Stage 2–16 work, the data layer, backup, theme, drawer, tests, `metro.config.js`, release configuration, licensing files, brand assets, screenshots and release docs. Nothing after `2f2fe9f` has been committed.
- Modified tracked files: `.gitignore`, `app.json` (Stage 15 `userInterfaceStyle`, Stage 16 versionCode/icons/splash/allowBackup, 0.1.1 version), `eslint.config.js`, `package.json`, `package-lock.json` (Stage 14, 15 and 16 dependencies), `tsconfig.json`, `src/app/_layout.tsx`, `src/app/foundation.tsx`, `src/app/index.tsx`, `src/lib/database.ts`.
- Untracked: `.claude/`, `AGENTS.md`, `LICENSE`, `NOTICE`, `THIRD-PARTY-NOTICES`, `assets/`, `docs/ARCHITECTURE.md`, `docs/TECH_STACK.md`, `docs/DATA_FLOW.md`, `docs/POST_STAGE_16_RELEASE.md`, `docs/PROJECT_CONTEXT.md`, `docs/RELEASE_GUIDE.md`, `docs/INSTALLATION_GUIDE.md`, `docs/USER_GUIDE.md`, `docs/LICENSING_AUDIT.md`, `docs/BRAND_AND_TRADEMARK_POLICY.md`, `docs/BRAND_ASSET_INVENTORY.md`, `docs/screenshots/`, `docs/stages/`, `metro.config.js`, `src/app/*` screens (including `about.tsx` and `licences.tsx`), `src/components/`, `src/constants/`, `src/lib/backup.ts`, `src/lib/backup-files.ts`, `src/lib/calendar.ts`, `src/lib/data/`, `src/lib/drawer.tsx`, `src/lib/drawer-state.ts`, `src/lib/format.ts`, `src/lib/home.ts`, `src/lib/profile.ts`, `src/lib/progress.ts`, `src/lib/settings.ts`, `src/lib/stats.ts`, `src/lib/theme.tsx`, `src/lib/units.ts`, `src/types/`, `tests/`, `tools/`.
- Ignored, never committed: `android/`, `signing/`, `release/`, `archive/`, `*.apk`, `*.jks`, `*.keystore`.
- Also uncommitted, but pre-existing and **not** authored or modified by Stages 2–15: changes under `.agents/skills/`.
- `node_modules` is now a real directory inside the project (494 entries) rather than a Windows junction to the old WSL install; `metro.config.js` was reduced to the stock Expo config accordingly.

---

## 4. Architecture

### 4.1 Application startup **[VERIFIED]**

1. Expo Router loads `src/app/_layout.tsx`.
2. `SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}` opens `tq-shreds.db` and runs migration before children render.
3. `migrateDbIfNeeded` (`src/lib/database.ts`) sets `PRAGMA journal_mode = 'wal'` and `PRAGMA foreign_keys = ON`, reads `PRAGMA user_version`, migrates if behind, asserts the schema, and seeds built-in exercises.
4. The root `Stack` (headers hidden) renders `/` (splash).
5. Splash (`index.tsx`) animates, then `router.replace('/foundation')`.
6. Foundation (`foundation.tsx`) shows a transitional brand screen, then `router.replace('/home')`.
7. Home calls `getTodayDayId(db)` (creating today's `days` row), then loads workouts, nutrition totals, water, water target, bodyweight, macro targets, and note in parallel via `Promise.all`.

### 4.2 Navigation **[VERIFIED]**

File-based Expo Router with typed routes. Registered routes (from `.expo/types/router.d.ts`):

| Route | File | Purpose |
|---|---|---|
| `/` | `src/app/index.tsx` | Splash / brand |
| `/foundation` | `src/app/foundation.tsx` | Transitional brand screen |
| `/home` | `src/app/home.tsx` | Daily journal |
| `/calendar` | `src/app/calendar.tsx` | Calendar |
| `/day-overview` | `src/app/day-overview.tsx` | Day snapshot |
| `/workout` | `src/app/workout.tsx` | Workout / exercise logger (`?dayId=`) |
| `/exercise-picker` | `src/app/exercise-picker.tsx` | Exercise search and selection (`?workoutId=`) |
| `/exercise-history` | `src/app/exercise-history.tsx` | Exercise history and exercise selector (`?exerciseId=`) |
| `/exercise-create` | `src/app/exercise-create.tsx` | Custom exercise creation (`?workoutId=`) |
| `/nutrition` | `src/app/nutrition.tsx` | Nutrition log / daily diary (`?dayId=`; today when absent) |
| `/meal-entry` | `src/app/meal-entry.tsx` | Edit one logged entry — quantity, meal, delete (`?itemId=`) |
| `/food-search` | `src/app/food-search.tsx` | Food search, categories, recents, custom food, add-to-meal (`?dayId=`) |
| `/food-details` | `src/app/food-details.tsx` | Food details, quantity editor, scaled macros, add-to-meal (`?foodId=&dayId=`) |
| `/stats` | `src/app/stats.tsx` | Fitness and nutrition statistics with gated ranges and comparisons |
| `/settings` | `src/app/settings.tsx` | Preferences, reminders, local data information, and About (Stage 12); supports `?section=units|appearance|backup` scroll targets from the drawer (Stage 15) |
| `/about` | `src/app/about.tsx` | About TQ Shreds: logo, offline-first description, installed version, optional build, GitHub repository link (Stage 15) |
| `/_sitemap` | (generated) | Expo Router sitemap |

Navigation graph: splash → foundation → home; home → calendar / day-overview / nutrition (passing today's `dayId`) / workout / progress / stats; calendar → day-overview (resolving the selected date with `getOrCreateDay` and passing `dayId`); day-overview → workout or nutrition (for the selected day); nutrition → food-search (`FIND FOOD`, passing `dayId`) and → meal-entry (tapping an entry, passing `itemId`); meal-entry → nutrition for the same day on save/delete/back; food-search → nutrition (`‹ BACK`, preserving `dayId`, with focus refresh); food-search → food-details (result row, passing `foodId` and the resolved `dayId`); food-details → nutrition after a successful add (`router.replace` when the target day is the latest, otherwise `router.back()`, both preserving `dayId`); workout → exercise-picker (workout ID only); workout → exercise-create; workout → exercise-history (from an exercise card, or the start-panel archive entry); exercise-history → itself via `router.setParams` when switching exercises; workout completion → day-overview for the same day via `router.dismissTo`, which removes the finished logger and reuses an existing overview instead of stacking a duplicate. Home, Nutrition Log, and Stats each expose an `Open settings` gear that pushes `/settings`; Settings returns with `router.back()` (falling back to `/home`).

**Shared drawer (Stage 15) [VERIFIED]:** `DrawerProvider`/`DrawerHost` are mounted once in `src/app/_layout.tsx`, above the router stack. Every main screen (Home, Calendar, Day Overview, Workout, Exercise Picker, Custom Exercise, Exercise History, Food Search, Food Details, Nutrition, Meal Entry, Progress, Stats, Settings, About) puts the same `DrawerButton` hamburger in its existing header, so no screen owns a private drawer. The drawer closes on backdrop tap, Android Back, and after any entry is chosen; the destination matching the current path is marked with an accent bar plus a `CURRENT` tag (not colour alone). Navigation entries are Home, Calendar, Workout, Nutrition Log, Progress, and Stats; day-scoped entries reuse the `dayId` already on screen or resolve today. App Preferences entries are Measurement Units, Appearance, and Backup & Restore (all navigate to `/settings` with a `section` scroll target and a fresh token, so re-selecting still scrolls) and About TQ Shreds (`/about`). The drawer header shows the logo, a locally stored display name (default `Your Name`), an initials avatar, and inline Edit Profile. There is no account, and the name is never presented as a creator or owner. No tabs or auth routes.

### 4.3 Data flow **[VERIFIED]**

UI → data functions in `src/lib/data/*` → SQLite → component state → UI. There is **no global state manager** (no Redux/Zustand/Context). Each screen uses `useSQLiteContext()` plus `useState`/`useEffect` and re-queries the DB on mount (Nutrition and Food Search also refresh on focus). Home has pull-to-refresh. There is no cache layer.

### 4.4 Persistence **[VERIFIED]**

SQLite is the sole source of truth. WAL mode and foreign keys are enabled; `ON DELETE CASCADE` links `days` to child tables. Data survives reloads because the DB file persists in app storage. There is no cloud sync and no scheduled backup. **[VERIFIED]**

**Backup architecture (Stage 14) [VERIFIED]:** a backup is a versioned JSON document of user data only (days, workouts, sets, meals, custom foods/exercises, water, bodyweight, notes, preferences), with `formatVersion`, `appVersion`, `exportedAt`, `source` (`manual` / `pre_restore`), per-table counts, and a 32-bit FNV-1a checksum. Writes go to `documentDirectory/backups/<name>.part`, are read back and compared, then moved to the final name. A SAF folder export writes a copy the user can keep outside app storage. Restore validates structure and cross-references before touching SQLite, writes a `pre_restore` safety copy, then clears and re-inserts user rows inside one exclusive transaction (`BEGIN IMMEDIATE`) and requires `PRAGMA foreign_key_check` to pass; any failure rolls back and the existing journal is kept. App-private backups are deleted on uninstall, which the UI states explicitly. The monthly policy is a reminder/status check (`BACKUP_INTERVAL_DAYS = 30`), not silent automatic backup.

### 4.5 Error and loading states **[VERIFIED]**

| Screen | Loading | Error |
|---|---|---|
| Splash / foundation | — | — |
| Home | `ActivityIndicator` | Full-screen error with retry |
| Calendar | Inline spinner | Error text, **no retry** |
| Day Overview | `ActivityIndicator` ("Reading this day") | Full-screen error with retry + back, plus a distinct "DAY NOT FOUND" state |
| Workout Logger | `ActivityIndicator` ("Preparing the workout") | Full-screen "WORKOUT UNAVAILABLE" with retry + back, plus distinct missing `dayId` and "DAY NOT FOUND" states; inline error text for failed writes |
| Exercise Picker | `ActivityIndicator` ("Opening the exercise library") | Full-screen "LIBRARY UNAVAILABLE" with retry + back, plus "WORKOUT NOT FOUND" for an invalid `workoutId` |
| Exercise History | `ActivityIndicator` ("Reading training history"); inline library spinner | Full-screen "HISTORY UNAVAILABLE" with retry + back; distinct "EXERCISE NOT FOUND" for malformed and unknown `exerciseId`; selector-level "LIBRARY UNAVAILABLE" with retry |
| Nutrition | `ActivityIndicator` ("Loading nutrition…"); silent re-read on focus after the first load | Full-screen "LOG UNAVAILABLE" with retry + back, plus a distinct "DAY NOT FOUND" state; empty-day and empty-meal states |
| Meal Entry | `ActivityIndicator` ("Opening meal entry") | Full-screen "ENTRY UNAVAILABLE" with retry + back; distinct "ENTRY NOT FOUND" for a malformed or unknown `itemId`; invalid quantity rejected inline with save disabled; save/delete failures shown inline |
| Food Search | `ActivityIndicator` ("Opening the food library"); inline search spinner | Full-screen "LIBRARY UNAVAILABLE" with retry + back; inline search error with retry; `NO MATCHES`, `CATALOGUE EMPTY` and empty-category states; custom-food save errors shown inline |
| Food Details | `ActivityIndicator` ("Opening food details") | Full-screen "DETAILS UNAVAILABLE" with retry + back; distinct "FOOD NOT FOUND" for a malformed or unknown `foodId`, "DAY NOT SELECTED" for a missing `dayId`, and "DAY NOT FOUND" for an unknown day; invalid quantity is rejected inline with the add action disabled; add failures are shown inline |
| Stats | `ActivityIndicator` ("Reading your history") | Full-screen "STATS UNAVAILABLE" with retry + back; global `NO STATS YET` state plus per-section empty states |
| Settings | `ActivityIndicator` ("Loading settings") | Full-screen "SETTINGS UNAVAILABLE" with `TRY AGAIN` and `BACK`; inline success/error messages for saves; BACKUP & RESTORE shows `BACKUP DUE`/`BACKUP UP TO DATE`, busy states, and readable create/export/restore success or failure banners (Stage 14) |

**Nutrition diary model (Stage 9) [VERIFIED]:** `/nutrition` renders four canonical meal sections (Breakfast/Lunch/Dinner/Snack) plus any non-canonical meal names that exist on that day; a day with zero entries shows one `NO FOOD LOGGED` card instead of four empty sections. Per-entry rows show name, `quantity × serving basis`, calories, and an `EDIT` affordance; populated meals show calories in the header and P/C/F in the footer; a `DAILY TOTALS` block shows calories/protein/carbs/fat against stored targets. All mutations route through `src/lib/data/nutrition.ts` and the screen re-reads on focus, so totals are always recomputed from SQLite.

---

## 5. Database Architecture

Database: `tq-shreds.db` (`DATABASE_NAME`), `DATABASE_VERSION = 3` (`PRAGMA user_version`). **[VERIFIED]**

### 5.1 Tables and relationships **[VERIFIED]**

| Table | Key columns | Relationships / notes |
|---|---|---|
| `days` | `id` PK AUTOINCREMENT, `date` TEXT NOT NULL UNIQUE, `created_at`, `updated_at` | Parent of most tables |
| `exercises` | `id` PK, `name` TEXT NOT NULL UNIQUE, `category`, `is_custom` INTEGER 0/1 CHECK, `created_at` | Referenced by workouts/templates (`ON DELETE RESTRICT`) |
| `workouts` | `id` PK, `day_id` FK→`days(id)` CASCADE, `title`, `notes`, `started_at`, `completed_at`, timestamps | Parent of `workout_exercises` |
| `workout_exercises` | `id` PK, `workout_id` FK CASCADE, `exercise_id` FK RESTRICT, `sort_order` | Parent of `workout_sets` |
| `workout_sets` | `id` PK, `workout_exercise_id` FK CASCADE, `set_number`, `weight_kg`, `reps`, `duration_seconds`, `distance_meters`, `completed` 0/1, `completed_at` | Leaf |
| `workout_templates` | `id` PK, `name` UNIQUE, `notes`, timestamps | Parent of `workout_template_exercises` |
| `workout_template_exercises` | `id` PK, `template_id` FK CASCADE, `exercise_id` FK RESTRICT, `sort_order` | Leaf |
| `foods` | `id` PK, `name`, `serving_basis`, `calories_per_serving`, `protein_g_per_serving`, `carbs_g_per_serving`, `fat_g_per_serving`, `source_type` CHECK (`built_in`/`custom`/`ai_estimated`), `confidence`, `notes`, `created_at` | Referenced by `meal_items` (RESTRICT) |
| `meals` | `id` PK, `day_id` FK CASCADE, `name`, `sort_order`, `created_at`, UNIQUE(`day_id`,`name`) | Parent of `meal_items` |
| `meal_items` | `id` PK, `meal_id` FK CASCADE, `food_id` FK RESTRICT, `quantity` REAL CHECK >0 | Leaf |
| `water_entries` | `id` PK, `day_id` FK CASCADE, `amount_ml` INTEGER CHECK >0, `created_at` | Leaf |
| `bodyweight_entries` | `id` PK, `day_id` FK CASCADE, `weight_kg` REAL CHECK >0, `created_at` | Leaf |
| `notes` | `id` PK, `day_id` UNIQUE FK CASCADE, `content`, `created_at`, `updated_at` | Leaf |
| `app_preferences` | `key` TEXT PK, `value` TEXT, `updated_at` | Key/value settings |

**Indexes:** `idx_days_date`, `idx_workouts_day_id`, `idx_workout_exercises_workout_id`, `idx_workout_exercises_exercise_id`, `idx_workout_sets_exercise_id` (actually on `workout_exercise_id`), `idx_meals_day_id`, `idx_meal_items_meal_id`, `idx_water_entries_day_id`, `idx_bodyweight_entries_day_id`.

**Not present** (planned in `docs/DATA_MODEL.md` only): `goals`, `notification_preferences`. **[VERIFIED absent]**

### 5.2 Schema versioning and migrations **[VERIFIED]**

- `migrateDbIfNeeded` sets WAL + foreign keys, reads `PRAGMA user_version`.
- If `currentDbVersion > DATABASE_VERSION` → throws.
- If equal → `assertCurrentSchema` + `seedBuiltInExercises` + `seedBuiltInFoods`.
- If behind (0, 1, or 2) → `migrateLegacySchema` runs `CREATE_SCHEMA_SQL` (`IF NOT EXISTS`, preserving existing rows), sets `user_version = 3`, asserts schema, seeds exercises and foods.
- `assertCurrentSchema` verifies every required table and column via `sqlite_master` and `PRAGMA table_info`.
- `seedBuiltInExercises` inserts 61 built-in exercises with `INSERT OR IGNORE`.
- `seedBuiltInFoods` inserts the 129-entry built-in catalogue idempotently: a count short-circuit, then one transaction of `INSERT … SELECT … WHERE NOT EXISTS (source_type='built_in' AND LOWER(name)=LOWER(?))`. It never overwrites built-in rows and never touches custom/AI rows.

### 5.3 Data access patterns **[VERIFIED]**

- All functions take `db: SQLiteDatabase` as the first parameter.
- Input validation via `assertPositiveInteger`, `assertPositiveNumber`, `assertNonNegativeNumber`, `assertText`, `assertIsoDate`, `assertOptionalText`, `assertLimit`, and `ValidationError` (`src/lib/data/validation.ts`).
- Direct parameterized SQL; no ORM/repository abstraction.
- Transactions via `withTransactionAsync` for migrations, `seedBuiltInFoods`, `setMacroTargets`, and `restoreBackup`.
- Food search is data-layer only: `searchFoods` trims/lower-cases, escapes `\`, `%`, `_` with `ESCAPE '\'`, matches partial names, and orders exact → prefix → contains, then built-in → custom → AI, then name. `getFoodLibrary` provides browse order and category counts; `getRecentFoods` derives recents from real `meal_items` history (grouped, newest day first). Categories are application-level metadata (`withFoodCategory`) resolved by built-in food name; custom foods map to `Custom`.
- Custom foods are created through `createCustomFood`, which validates input and rejects duplicate names case-insensitively via `assertFoodNameAvailable`; built-in rows cannot be created or modified as user data.
- Food quantity/nutrition math is isolated in `src/lib/data/food-serving.ts`: `parseServingBasis` (unit from stored `serving_basis`, never inventing a conversion), `getServingStep`, `amountToQuantity`/`quantityToAmount` (4 dp), `assertFoodQuantity`, and `calculateScaledNutrition` (always scales the stored per-serving base values). Components never perform nutrition arithmetic.
- Meal entries are read through one shared `MEAL_ITEM_SELECT` + `mapMealItemRow` join (`getMealItems`, `getMealItemById`). `getMealById` exposes the owning day. `updateMealItem(db, itemId, { mealId, quantity })` is the only edit path: it validates ids/quantity, rejects a move to a meal on another journal day (`A meal entry can only move within its journal day`), and writes **only** `meal_id` and `quantity`, so food base values and historical nutrition are never rewritten. `deleteMealItem` removes one entry.
- History reads are grouped in the data layer, not in components: `getExerciseHistorySessions` (CTE-limited completed workouts with at least one set, sets grouped per session, newest first), `getExerciseHistoryTotals` (session/set counts, all-time completed volume, last date), and `getExerciseHistorySummaries` (per-exercise selector hints in one query). Volume always uses the completed-set policy via `calculateWorkoutVolume`.
- Progress reads are isolated in `src/lib/data/progress.ts` and are read-only/range-bounded by `days.date`: `getBodyweightSeries` (chronological entries), `getCompletedWorkoutSummaries` (completed sessions only; volume from completed sets only), `getNutritionDaysInRange` (only days with at least one `meal_item`; a logged zero stays `0`), `getExerciseProgressInRange` (per-exercise session/set/volume from completed sets), and `getEarliestProgressDate` (earliest of completed workout, logged food, or bodyweight). Aggregation, bucketing, ranges, weight change, and input validation live in the pure module `src/lib/progress.ts`, so no chart math is duplicated in the screen.
- Stats reads are isolated in `src/lib/data/stats.ts` (`getLifetimeWorkoutTotals`, `getCardioTotalsInRange`), both read-only. Lifetime totals count completed workouts only and exclude pending sets; cardio totals count completed sets on `Cardio` exercises and sum only recorded duration/distance. Range metrics reuse the Stage 10 progress queries; range gating, calendar periods, aggregation, deltas, and formatting live in the pure module `src/lib/stats.ts`.
- Settings reads/writes are isolated in `src/lib/data/settings.ts`: `getBodyweightUnit`/`setBodyweightUnit` use the additive `unit_bodyweight` key; `getReminderPreferences`/`setReminderEnabled` use three independent keys in `app_preferences`; water/macro target wrappers reuse the existing tracking/nutrition writers and recover invalid stored values to documented defaults; `getStorageInfo` reports real `PRAGMA page_count`/`PRAGMA page_size` and `DATABASE_VERSION`. No schema change was required, and reminder preferences are **not** a `notification_preferences` table.
- Backup persistence and integrity are isolated in `src/lib/data/backup.ts` (last-completed timestamp in `app_preferences`) and `src/lib/data/integrity.ts` (`PRAGMA integrity_check` + `PRAGMA foreign_key_check`). All backup validation, checksum, replace-mode clearing/re-insertion, and reminder arithmetic live in `src/lib/backup.ts`; native file/SAF/picker operations live in `src/lib/backup-files.ts` (Stage 14).
- `src/lib/data/index.ts` re-exports every data module as a barrel.

---

## 6. Routes & Feature Status

Statuses reflect the working tree on 2026-11-25. **[VERIFIED]**

| # | Page | Route | Status | Notes |
|---|---|---|---|---|
| 1 | Splash / Brand | `/`, `/foundation` | **IMPLEMENTED — NOT VERIFIED** | Reanimated entry/idle/exit; tap-to-skip; reduced-motion. Character art is an abstract placeholder. No stage-level runtime evidence. |
| 2 | Home / Daily Journal | `/home` | **PASS — runtime-verified during Stage 13 (emulator, 2026-11-21)** | Water quick-add, bodyweight, note, nutrition totals, workout status, pull-to-refresh, error+retry; hero date now re-read on load/focus. Exercised throughout the Stage 13 audit. No standalone Stage 2 report; evidence in `docs/stages/STAGE_13.md`. |
| 3 | Calendar | `/calendar` | **PASS — runtime-verified during Stage 13 (emulator, 2026-11-21)** | Month grid, activity dots, selected/today styling, open day, `‹ BACK`, inline `TRY AGAIN`, focus reload, clock-at-press `TODAY`, and month-bounded selection. No standalone Stage 3 report; evidence in `docs/stages/STAGE_13.md`. |
| 4 | Day Overview | `/day-overview?dayId=` | **PASS — VERIFIED (emulator, 2026-11-12)** | Full day snapshot: workouts + sets (strength and cardio), notes, fuel/macro progress, meals, hydration, bodyweight, daily note. Loading, error+retry, and not-found states. Workout lookup bug fixed. 4 new tests. Verified on Android emulator; not on physical hardware. Report: `docs/stages/STAGE_4.md`. |
| 5 | Workout / Exercise Logger | `/workout?dayId=`, `/exercise-picker?workoutId=` | **PASS — VERIFIED (emulator, 2026-11-13)** | Start/resume one active session per day, exercise search + grouped library, strength sets (weight/reps) and cardio sets (duration/distance), inline set editing, DONE/PENDING toggle, set and exercise deletion with renumbering/compaction, workout completion with confirmation. 9 new data-layer tests. Verified on Android emulator; not on physical hardware. Report: `docs/stages/STAGE_5.md`. |
| 6 | Exercise History | `/exercise-history?exerciseId=` | **PASS — VERIFIED (emulator, 2026-11-13)** | Exercise selector with grouped library, search, and per-exercise session hints; per-exercise overview (session count, completed volume or done-set count, last date); sessions newest first with dates, titles, per-set weight/reps or duration/distance, DONE/PENDING, and `LATEST` tag; pending sets excluded from volume; exercise switching without losing context; loading, error+retry, invalid-param and not-found states, and an intentional empty state with no zero stats. 11 new data-layer tests. Verified on Android emulator; not on physical hardware. Report: `docs/stages/STAGE_6.md`. |
| 7 | Add Food / Food Search | `/food-search` | **PASS — VERIFIED (emulator, 2026-11-14)** | 129-entry built-in catalogue seeded idempotently; offline partial/case-insensitive search with relevance ordering and wildcard escaping; category chips with counts; recents from real meal history; inline single-serving add to Breakfast/Lunch/Dinner/Snack; custom-food creation with validation and duplicate rejection; loading, error+retry, no-results and empty states; accessibility labels. 10 new data-layer tests. Verified on Android emulator; not on physical hardware. Report: `docs/stages/STAGE_7.md`. |
| 8 | Food Details / Macro Estimate | `/food-details?foodId=&dayId=` | **PASS — VERIFIED (emulator, 2026-11-15)** | Food identity (name, category, built-in/custom, serving basis, provenance/confidence from stored values only), base nutrition, unit-aware quantity editor (increment/decrement/direct entry/reset) with no invented conversions, immediate proportional macro recalculation from stored base values, meal selection, and guarded quantity-accurate add-to-meal that returns to `/nutrition`. 14 new data-layer tests. Verified on Android emulator; not on physical hardware. Report: `docs/stages/STAGE_8.md`. |
| 9 | Nutrition Log | `/nutrition?dayId=`, `/meal-entry?itemId=` | **PASS — VERIFIED (emulator, 2026-11-16)** | Day-scoped food diary: four canonical meal sections plus any non-canonical meal names, compact entry rows (name, `quantity × serving basis`, calories), per-meal calories and P/C/F, daily totals against stored macro targets, silent refresh on focus, empty-day and empty-meal states, loading/error+retry/`DAY NOT FOUND`. New `/meal-entry` route edits one entry (quantity stepper + direct entry with live recalculation through the Stage 8 domain module, meal reassignment, save, delete with confirmation). `dayId` propagates nutrition → food-search → food-details; Day Overview gained `OPEN NUTRITION LOG`. `updateMealItem` writes only `meal_id`/`quantity`, so historical values are never rewritten. No schema change. 12 new tests. Verified on Android emulator; not on physical hardware. Report: `docs/stages/STAGE_9.md`. |
| 10 | Progress | `/progress` | **PASS — VERIFIED (emulator, 2026-11-17)** | Dedicated progress screen with `7D`/`30D`/`90D`/`ALL` ranges. Bodyweight: latest/change/measurement metrics, recorded-only line chart, history with deltas, inline dated log with validation (non-numeric, ≤0, >500 kg, malformed/future date), and save confirmation. Workouts: completed-session summary (sessions, active days, completed volume), frequency chart with empty days left blank, and recent sessions. Exercise progress from completed sets only, linking to `/exercise-history?exerciseId=` and the full archive. Nutrition: logged-day averages and calorie/macro trends; unlogged days stay blank and a logged zero stays `0`. Home gained a full-width `PROGRESS` band. No schema change. 12 new tests. Verified on the Pixel 6 emulator; physical Redmi Note 11 SE **NOT VERIFIED**. Report: `docs/stages/STAGE_10.md`. |
| 11 | Stats | `/stats` | **PASS — VERIFIED (emulator, 2026-11-18)** | Dedicated statistics screen. Lifetime completed workouts/sets/exercises/strength volume (completed sets only; pending excluded), range sessions/active days/volume, completed-session frequency chart with empty days left blank, cardio duration/distance where recorded, nutrition averages and consistency for logged days only, per-movement summaries linking to Exercise History, and Monday-week/calendar-month comparisons with `NO PRIOR DATA` guards. Ranges `7D`/`30D`/`90D`/`ALL` unlock only when history spans them (`ALL` always available). Home's `PROGRESS` band became a `PROGRESS`/`STATS` row. No schema change. 10 new tests. Verified on the Pixel 6 emulator; physical Redmi Note 11 SE **NOT VERIFIED**. Report: `docs/stages/STAGE_11.md`. |
| 12 | Settings | `/settings` | **PARTIAL — VERIFIED (emulator, 2026-11-19)** | Dedicated screen from a 48 dp `Open settings` gear on Home, Nutrition Log, and Stats. Preferences: bodyweight `kg`/`lb` with canonical kg storage and exact display/input conversion, water target, macro targets, and explicit fixed-unit disclosure. Reminders: water/food/workout switches persist independently but **deliver no notifications** (`expo-notifications` absent; dependency changes prohibited). Data & Storage: real `tq-shreds.db` name, `page_count × page_size` size, schema `v3`, offline-first mode, and — added in Stage 14 — BACKUP & RESTORE (create, SAF export, restore from file). About: logo, name, version `0.1.0`, creator line (removed in Stage 15), license omitted. No schema change; 15 new tests. Verified on the Pixel 6 emulator; physical Redmi Note 11 SE **NOT VERIFIED**. Report: `docs/stages/STAGE_12.md` (backup evidence in `STAGE_14.md`). |
| 13 | Final Integration | — | **PASS — VERIFIED (emulator, 2026-11-21)** | Full cross-screen audit: every transition, historical dates, workout completion Back stack, custom exercises, food add/edit/delete totals, Progress/Stats agreement, settings persistence, empty states, headers, safe areas, keyboard handling, and footer placement. Five fixes: clock-at-press/load "today", Calendar day resolution + retry/back + month-bounded selection, `router.dismissTo` workout completion, empty-meal filtering on Day Overview. 1 new test (128 total). Physical Redmi Note 11 SE **NOT VERIFIED**; reminder delivery remains absent. Report: `docs/stages/STAGE_13.md`. |
| 14 | Performance / Offline / Backup / Device QA | — | **PASS — VERIFIED (emulator, 2026-11-25); physical PARTIAL** | Three-year performance benchmark with budget guards (every measured query ≤ 2.2 ms; backup 38.0 ms; restore 170.5 ms), full airplane-mode sweep of every core screen, monthly backup reminder, app-private backups with atomic writes, SAF folder export, versioned JSON with checksum/counts, pre-restore safety copy, replace-mode transactional restore with rollback and FK validation, and database-integrity tests (interrupted writes, cascades, repeated init, historical isolation). Two approved dependencies added. 11 new tests (139 total). Physical Redmi Note 11 SE launch/Home verified; taps, scrolling, airplane mode and backup UI **NOT VERIFIED** (MIUI blocks `adb` input injection). Notification delivery remains absent. Report: `docs/stages/STAGE_14.md`. |
| 15 | Theme System + Navigation Drawer (supplemental) | `/about`, all screens | **PASS - VERIFIED (emulator, 2026-11-28); physical NOT VERIFIED** | Semantic light/dark theme tokens replace the old `COLORS` constant, with a persisted Light/Dark/System selector in `app_preferences` (`theme_mode`, no migration) and live Android-following via `userInterfaceStyle: "automatic"`. Theme-aware logo variant. Creator attribution removed everywhere. One shared drawer with a hamburger in every header, six destinations plus Measurement Units / Appearance / Backup & Restore / About TQ Shreds, current-route marking, Android Back and backdrop close. Local display name with validation and initials avatar. New `/about` route with real version, optional build, GitHub link, offline copy. 37 new tests (176 total). Report: `docs/stages/STAGE_15.md`. |

### Out-of-order work **[VERIFIED]**

`src/app/nutrition.tsx` was originally written before Stages 7–9. Stage 7 supplied the food database and search screen it depended on, and Stage 9 (2026-11-16) completed it: day scoping, meal sections, entry editing, empty/error states, and daily totals. It is now the frozen Stage 9 Nutrition Log.

---

## 7. Development Stage Roadmap & Current Status

Planned stages (from `CLAUDE.md` / `docs/AGENT_HARNESS.md`): 0 Foundation, 1 Splash, 2 Home, 3 Calendar, 4 Day Overview, 5 Workout, 6 Exercise History, 7 Food Search, 8 Food Details, 9 Nutrition, 10 Progress, 11 Stats, 12 Settings, 13 Final Integration, 14 Performance/Offline/Backup/Device QA.

| Stage | Scope | Status (2026-11-25) | Evidence / remaining work |
|---|---|---|---|
| 0 | Foundation | **VERIFIED — PASS (logic/build)** | Schema v3, migrations, `database.test.ts` (3) pass, typecheck, Android export exists. Not a runnable page, so no runtime claim. |
| 1 | Splash / Brand | **IMPLEMENTED — NOT VERIFIED** | Source + export exist. Needs Android runtime verification; final character art pending. |
| 2 | Home / Daily Journal | **IMPLEMENTED — NOT VERIFIED** | Source + 5 related tests pass. Historical "frozen" claim unsupported by runtime evidence. |
| 3 | Calendar | **IMPLEMENTED — NOT VERIFIED** | Source + `calendar.test.ts` (5) pass. Historical "frozen" claim unsupported by runtime evidence. |
| 4 | Day Overview | **VERIFIED — PASS (emulator-verified, frozen)** | Workout lookup bug fixed; full detail rendering, loading/error/not-found states, and `tests/day-overview.test.ts` (4 tests) added. Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5) including SQLite persistence across an app restart. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_4.md`. |
| 5 | Workout / Exercise Logger | **VERIFIED — PASS (emulator-verified, frozen)** | Full logger + exercise picker; active-session reuse, duplicate-exercise guard, strength/cardio set editors, edit/toggle/delete, completion flow, focus refresh on Home/Day Overview. `tests/workout.test.ts` (9 tests). Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5), including SQLite persistence across a force-stop/relaunch. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_5.md`. |
| 6 | Exercise History | **VERIFIED — PASS (emulator-verified, frozen)** | New `/exercise-history?exerciseId=` screen: grouped searchable exercise selector, per-exercise overview, newest-first completed sessions with sets and volume, cardio duration/distance, exercise switching, and full loading/error/invalid/empty states. Three new grouped data functions; no schema change. `tests/exercise-history.test.ts` (11 tests). Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5), including persistence across a force-stop/relaunch. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_6.md`. |
| 7 | Food Search | **VERIFIED — PASS (emulator-verified, frozen)** | 129-entry built-in catalogue with idempotent, non-destructive seeding; `/food-search` with offline partial/case-insensitive search, relevance ordering, wildcard escaping, category browsing with counts, real-usage recents, custom-food creation with validation/dedup, and single-serving add-to-meal; loading/error/no-results states. `tests/food-search.test.ts` (10 tests). Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5), including existing-database preservation and persistence across a force-stop/relaunch. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_7.md`. |
| 8 | Food Details | **VERIFIED — PASS (emulator-verified, frozen)** | New `/food-details?foodId=&dayId=` screen: food identity and provenance from stored values, base nutrition, unit-aware quantity editor (g / ml / servings, no invented conversions), live proportional recalculation through one domain function, meal selection, guarded add-to-meal with double-tap protection, and auto-return to `/nutrition`. Food Search rows now open details (one-serving quick-add kept behind `+`). No schema change. `tests/food-details.test.ts` (14 tests). Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5), including fractional persistence and force-stop/relaunch. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_8.md`. |
| 9 | Nutrition Log | **VERIFIED — PASS (emulator-verified, frozen)** | `/nutrition?dayId=` is now a complete day-scoped diary (four canonical meal sections plus non-canonical names, compact rows, per-meal macros, daily totals with targets, silent focus refresh, empty/loading/error/not-found states), and `/meal-entry?itemId=` edits one entry (quantity with live recalculation, meal reassignment, save, delete with confirmation). `dayId` propagates nutrition → food-search → food-details; Day Overview gained `OPEN NUTRITION LOG`. Editing writes only `meal_id`/`quantity`, so historical nutrition is never rewritten. No schema change. `tests/nutrition-log.test.ts` (12 tests). Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5) including historical days, isolation between days, error states, and force-stop/relaunch persistence. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_9.md`. |
| 10 | Progress | **VERIFIED — PASS (emulator-verified, frozen)** | New `/progress` route with `7D`/`30D`/`90D`/`ALL` ranges: bodyweight metrics/chart/history plus inline dated logging with validation, workout completed-session summary and frequency chart, per-exercise progress from completed sets linking to Exercise History, and nutrition logged-day averages with calorie/macro trends. Missing days are never estimated; a logged zero stays a real zero. Read-only range-bounded queries plus the pure `src/lib/progress.ts` helper module; no schema change. `tests/progress.test.ts` (12 tests). Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5), including validation, all four ranges, navigation, empty states, empty → populated, force-stop/relaunch persistence, and Stages 0–9 regression. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_10.md`. |
| 11 | Stats | **VERIFIED — PASS (emulator-verified, frozen)** | New `/stats` route: lifetime completed workout/set/exercise/volume totals, range-scoped session/active-day/volume metrics, completed-session frequency chart, cardio duration/distance, logged-day nutrition averages and consistency, per-movement summaries linking to Exercise History, and week/month comparison cards. Ranges unlock only when recorded history spans them; `ALL` is always available. Incomplete workouts and pending sets are excluded, missing nutrition days stay blank, and no PRs/goals/projections are invented. Read-only `src/lib/data/stats.ts` plus the pure `src/lib/stats.ts` helper module; Stage 10 range queries reused. No schema change. `tests/stats.test.ts` (10 tests). Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5), including range gating, comparisons, force-stop/relaunch persistence, the global empty state, and Stages 0–10 regression. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_11.md`. |
| 12 | Settings | **PARTIAL — emulator-verified** | New `/settings` route from a 48 dp gear on Home, Nutrition Log, and Stats. Bodyweight `kg`/`lb` conversion with canonical kg storage; water/macro targets; three independent reminder switches; real SQLite storage facts; About with the refreshed transparent logo, version `0.1.0`, and unchanged creator attribution. No schema change. `tests/units.test.ts` (5) + `tests/settings.test.ts` (10). **Notification delivery/permission handling is not implemented** because `expo-notifications` is absent and dependency changes were prohibited; the screen says delivery is not active. Runtime-verified on the Pixel 6 emulator, including navigation from all three headers, back behavior, unit conversion both ways, target validation, reminder independence, force-stop/relaunch persistence, and Stages 2–11 regression. Physical Redmi Note 11 SE: **NOT VERIFIED**. Report: `docs/stages/STAGE_12.md`. |
| 13 | Final Integration | **VERIFIED — PASS (emulator-verified, frozen)** | Every transition between the 14 screens audited; historical-day propagation, workout completion, custom exercises, food add/edit/delete totals, Progress/Stats agreement, settings persistence, empty states, headers, safe areas, keyboard handling, and footer placement checked. Five integration fixes: clock-at-press/load for "today", Calendar day resolution + month-bounded selection + retry/back, `router.dismissTo` workout completion, and empty-meal filtering on Day Overview. `tests/calendar.test.ts` gained one month-membership test (**128 total**). No schema change, no dependency change. Runtime-verified on the Pixel 6 emulator (Android 14 / API 34, Expo Go 58.0.5). Physical Redmi Note 11 SE: **NOT VERIFIED**; reminder delivery remains absent. Report: `docs/stages/STAGE_13.md`. |
| 14 | Performance / Offline / Backup / Device QA | **VERIFIED — PASS (emulator-verified, frozen); physical PARTIAL** | Measured a synthetic three-year journal (1,095 days) with budget-guarded tests: every measured query ≤ 2.2 ms, full backup 38.0 ms, full restore 170.5 ms; no query needed optimisation. Full airplane-mode sweep passed for launch, Calendar, Day Overview, Workout, Exercise History, food catalogue/search/details, Nutrition, Progress, Stats and Settings. Backup/restore completed: monthly reminder (`BACKUP_INTERVAL_DAYS = 30`), app-private backups with atomic `.part` writes, SAF folder export, versioned JSON with FNV-1a checksum and per-table counts, pre-restore safety copy, replace-mode restore in one exclusive transaction with rollback and `foreign_key_check`. Database integrity tests cover interrupted writes, cascade deletes, repeated init and historical isolation. Added `expo-file-system ~58.0.14` + `expo-document-picker ~58.0.5` (approved) and simplified `metro.config.js`. **11 new tests (139 total).** Physical Redmi Note 11 SE: launch and Home render **PASS**; taps, scrolling, airplane mode and backup UI **NOT VERIFIED** because MIUI blocks `adb shell input`. Notification delivery remains absent. Report: `docs/stages/STAGE_14.md`. |
| 15 | Theme System + Navigation Drawer (supplemental) | **VERIFIED - PASS (emulator-verified, frozen); physical NOT VERIFIED** | Centralized semantic theme tokens (light beige/cream/orange/black; dark charcoal/warm orange/warm white) with persisted Light/Dark/System and live Android-following, verified by toggling the emulator between night modes while the app stayed open (no restart, no flash). Dark logo variant (white `TQ`, same orange `SHREDS`). Creator attribution removed from the footer, Settings and About. One shared drawer mounted in the root layout, opened from a hamburger in all 13 screen headers, with Home/Calendar/Workout/Nutrition Log/Progress/Stats (current route marked by an accent bar plus `CURRENT`), Measurement Units/Appearance/Backup & Restore scrolling `/settings`, and About TQ Shreds. Display name `Your Name` by default, validated, editable inline, and persisted across a force-stop/relaunch. `/about` shows version `0.1.0` (no build row because no `versionCode` is configured), the real GitHub URL, and offline-first copy. **37 new tests (176 total).** Physical Redmi Note 11 SE: **NOT VERIFIED** (not connected this stage). Report: `docs/stages/STAGE_15.md`. |
| 16 | Release Audit & Standalone Production Build | **PASS (emulator); stability PARTIAL; physical NOT TESTED** | Static audit clean (no creator attribution, no invented version/license, no telemetry, no `any`/`@ts-ignore`). Standalone signed release APK built with a new local keystore: `release/tq-shreds-0.1.0.apk`, 96.58 MB, SHA-256 `5388AA5897C348EE872C07321FB4E15DD9A93BDB9400835B0D23EE4D2D8FB0FC`, APK Signature Scheme v2, package `com.tqshreds.app`, versionCode 1, minSdk 24 / targetSdk 36, `VIBRATE` only. Release manifest overlay removes INTERNET/overlay/storage permissions. Clean install + standalone cold launch (2180 ms first, 160 ms hot), every screen, drawer, profile persistence, units, Light/Dark/System with a live night toggle, backup creation, SAF pickers, update-over-install data preservation, and a full airplane-mode session verified. Scroll: 199 frames, 3.52 % janky, 99th 32 ms, 0 missed vsync; PSS ≈ 96.9 MB. **One unreproduced Hermes `SIGSEGV`** during rapid theme switching (not reproduced in 6+ launches, repeated switches, or an 18-tap stress pass) keeps stability at PARTIAL. Notifications remain unimplemented; Play/AAB not claimed. Gates: typecheck, **176/176 tests**, lint 0 errors, Android export all PASS. Docs: `STAGE_16.md`, `RELEASE_GUIDE.md`, `INSTALLATION_GUIDE.md`, `USER_GUIDE.md`. |

**Frozen status:** Stages 2 and 3 are historically described as "completed and frozen," but the repository contains no commit, verification report, or device evidence for them, and the work is uncommitted. Treat "frozen" as **unverified**. Stage 4 is frozen as of 2026-11-12, Stage 5 as of 2026-11-13, Stage 6 as of 2026-11-13, Stage 7 as of 2026-11-14, Stage 8 as of 2026-11-15, Stage 9 as of 2026-11-16, Stage 10 as of 2026-11-17, Stage 11 as of 2026-11-18, Stage 12 as of 2026-11-19, Stage 13 as of 2026-11-21, Stage 14 as of 2026-11-25, Stage 15 as of 2026-11-28 and Stage 16 as of 2026-11-29, all on the basis of emulator runtime verification (see §8.1-§8.12); none may be modified except for a genuine regression or a required compatibility fix. Stage 12 is frozen as **PARTIAL** because notification delivery and physical-device verification remain outstanding; Stages 13-16 inherit that limitation. Stage 16 is frozen with runtime stability **PARTIAL** because of the single unreproduced native crash.

**Latest verified stage:** Stage 16 (Release Audit & Standalone Production Build) — emulator runtime verification, 2026-11-29; **PASS on emulator**, stability **PARTIAL**, physical device **NOT TESTED**.
**Current active stage:** none. Stage 16 is frozen. There is no Stage 17.
**Next authorized stage:** none — the roadmap is complete; await explicit user instruction.

---

## 8. Verification Results (2026-11-25)

All checks were run in WSL with the Node 22.23.3 bin directory prepended to `PATH`. Stage 14 added two approved dependencies, so `package.json` and `package-lock.json` are modified. **[VERIFIED]**

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **PASS** (exit 0, no errors) |
| Test compile | `tsc -p tests/tsconfig.json` (via `npm test`) | **PASS** (exit 0; emits to gitignored `.test-dist`) |
| Tests | `npm test` | **139 tests, 139 pass, 0 fail** (exit 0; 128 pre-Stage-14 + 11 Stage 14 tests) |
| Lint | `npm run lint` | **0 errors, 19 warnings** (all pre-existing `@typescript-eslint/array-type`; exit 0) |
| Android export | `npx expo export --platform android --output-dir /tmp/tq-export-stage14` | **PASS** (exit 0; Hermes bundle `entry-b26549728cdd356de27fa18cf273bab4.hbc`, 4.3 MB; output 4.6 MB) |
| Device/runtime | emulator `Pixel_6_2` via Expo Go 58.0.5 | **PASS for Stage 14 (emulator)** — offline sweep, backup/restore, resilience and performance measurement (see §8.11). Physical Redmi Note 11 SE **PARTIAL**; notification delivery still absent. |

**Test inventory:** `database.test.ts` (3), `home.test.ts` (2), `calendar.test.ts` (6), `data.test.ts` (3), `backup.test.ts` (Stage 14 expanded), `day-overview.test.ts` (4), `workout.test.ts` (9), `exercise-history.test.ts` (11), `food-search.test.ts` (10), `food-details.test.ts` (14), `custom-exercises.test.ts`, `ui-content.test.ts`, `nutrition-log.test.ts` (12), `progress.test.ts` (12), `stats.test.ts` (10), `units.test.ts` (5), `settings.test.ts` (10), plus Stage 14 `database-integrity.test.ts` and `performance.test.ts` = **139 tests** across 19 files. Node emits an experimental `node:sqlite` warning.

**Not run during inspection:** `expo-doctor` (network-dependent). Previous SDK patch-version warnings are known; do not upgrade dependencies to silence them.

**Automated vs runtime distinction:** typecheck/tests/lint/export verify logic and build artifacts only. They do **not** verify Android runtime behavior, navigation on device, touch targets, safe areas, persistence across restarts, or performance.

### 8.1 Stage 4 runtime verification (2026-11-12) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_4.md`.

Environment: Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14, API 34, x86_64), Expo Go `58.0.5` (matches SDK 58), Metro served from WSL, device reached Metro over the WSL IP; the app was driven with `adb shell input` and inspected with `uiautomator dump` (the screen was never visually reviewed as an image).

| Check | Result |
|---|---|
| App launch / Home render | **PASS** — Home rendered with the current date and `READY TO LOG` |
| Day Overview open from Home | **PASS** — formatted date, `NOT LOGGED`, empty-state copy in every section |
| Day Overview open from Calendar | **PASS** — Calendar "VIEW DAY OVERVIEW" passed a valid `dayId` and the day loaded |
| Logging from Home (water, bodyweight, note) | **PASS** — 750 ml water, 72.5 kg bodyweight, daily note all saved and confirmed in the UI |
| Day Overview reflects Home data | **PASS** — status changed to `IN MOTION`; water 750/2500 ml, bodyweight 72.5 kg, note shown |
| Populated workout rendering | **PASS** — seeded via the app DB: title, `COMPLETED` chip, notes, `Bench Press` with `60 kg × 10 reps` / `65 kg × 8 reps` (DONE) and `65 kg × 7 reps` (PENDING), plus a duration/distance set rendered as `20 min · 3 km` |
| Fuel + macro targets | **PASS** — `285 kcal of 2000 kcal`, `9 g of 150 g`, `48 g of 200 g`, `6 g of 70 g` (quantities × per-serving values correct) |
| Meals | **PASS** — `Breakfast` with `Verification oats · 1.5× 50g` |
| Missing `dayId` | **PASS** — `THIS DAY IS UNAVAILABLE` + `TRY AGAIN` + `BACK` |
| Unknown `dayId` | **PASS** — `DAY NOT FOUND` + `BACK` |
| SQLite persistence | **PASS** — `am force-stop host.exp.exponent`, relaunch, reopen Day Overview: water, bodyweight, note, workout, meals and macro targets all survived |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader behaviour, visual fidelity of the layout (verified structurally, not as pixels), and performance.

**Verification-data caveat:** the emulator's Expo Go sandbox DB (`/data/data/host.exp.exponent/files/SQLite/tq-shreds.db`) still contains the seeded verification workout/meal/macro targets. This is emulator-only data, not part of the repository.

### 8.2 Stage 5 runtime verification (2026-11-13) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_5.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14, API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL; the app was driven with `adb shell input` and inspected with `uiautomator dump` (the screen was never visually reviewed as an image).

| Check | Result |
|---|---|
| Home → workout logger | **PASS** — `OPEN WORKOUT LOGGER` opened the start panel with a title field |
| Start workout for the intended day | **PASS** — created one active session; the start action is idempotent (a second start reuses the active session) |
| Exercise picker search | **PASS** — queries `bench`, `squat`, and `running` returned the expected library results |
| Strength exercise added | **PASS** — `Bench Press` added; category shown as `Chest` |
| Multiple strength sets | **PASS** — `60 kg × 10`, `65 kg × 8`, later `75 kg × 4`, all persisted |
| Edit a set | **PASS** — set 2 edited to `70 kg × 6`; UI and DB reflected the change |
| DONE ↔ PENDING | **PASS** — status toggled both ways; persisted after reload |
| Delete a set | **PASS** — set 1 deleted; remaining sets renumbered to 1 and 2 |
| Cardio exercise + values | **PASS** — `Running` categorized `CARDIO`; set saved and rendered as `20 min · 3 km` |
| Navigate away and return | **PASS** — the active workout resumed with both exercises and all sets intact |
| Complete workout | **PASS** — confirmation dialog; completion closed the session and returned to Day Overview |
| Day Overview reflects completion | **PASS** — `COMPLETED` chips and every logged set rendered for the day |
| Force-stop / relaunch persistence | **PASS** — `am force-stop host.exp.exponent`, relaunch, reopen Day Overview: 2 completed sessions and all sets survived |
| Day Overview → logger uses the selected day | **PASS** — for Nov 12 the logger showed `Thursday, November 12, 2026` (not today); a `Squat 80 kg × 5` session was completed, bringing the day to 3 sessions |
| Duplicate-exercise guard | **PASS** — re-opening the picker showed `Bench Press` as `ADDED` and disabled |
| Regression: Home (Stage 2) | **PASS** — nutrition totals, water quick-add, bodyweight, daily note, workout status and logger entry render correctly |
| Regression: Calendar (Stage 3) | **PASS** — month grid, day selection, legend, and open-day navigation unchanged |
| Regression: Day Overview (Stage 4) | **PASS** — workout, fuel/macros, meals, water, bodyweight, and note sections unchanged |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader behaviour, visual fidelity of the layout (verified structurally, not as pixels), and performance.

### 8.3 Stage 6 runtime verification (2026-11-13) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_6.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14, API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL; the app was driven with `adb shell input` and inspected with `uiautomator dump` (the screen was never visually reviewed as an image).

| Check | Result |
|---|---|
| History entry without an active session | **PASS** — logger start panel `EXERCISE HISTORY ›` opened `TRAINING ARCHIVE / Choose a movement` |
| History entry with an active session | **PASS** — per-exercise `HISTORY ›` on the `Bench Press` card opened the same history; back returned to the logger |
| Selector content and search | **PASS** — grouped library with `N SESSIONS · LAST DATE` hints; query `bench` returned Close-Grip/Bench/Decline Bench Press |
| Strength history | **PASS** — `Bench Press`: `CHEST`, `2 SESSIONS`, `TOTAL VOLUME 1,840 kg`, `LAST Nov 12, 2026`; session volumes `720 kg` and `1,120 kg` sum to the total |
| Session ordering | **PASS** — newest first with `LATEST` on the most recent session |
| Sets and completion state | **PASS** — per-set `# · weight × reps` with `DONE`/`PENDING`; the pending set is displayed but excluded from volume |
| Cardio history | **PASS** — `Running`: `CARDIO`, `DONE SETS`, `20 min · 3 km`, no strength volume |
| Empty history | **PASS** — `Deadlift`: `0 SESSIONS`, intentional `NO SESSIONS YET` copy, no zero-valued stats strip |
| Exercise switching | **PASS** — `CHANGE EXERCISE` → search → select updated the screen via `router.setParams`; selector `‹ BACK` returned to the current exercise |
| Invalid route parameter | **PASS** — `?exerciseId=abc` showed `EXERCISE NOT FOUND` ("not valid") with recovery to the selector |
| Unknown exercise ID | **PASS** — `?exerciseId=999999` showed `EXERCISE NOT FOUND` ("not in the local library") with selector and back actions |
| Active/incomplete session exclusion | **PASS** — a completed Nov 13 workout containing `Bench Press` with no sets did not appear in Bench history |
| Data stable across navigation | **PASS** — repeated away/back navigation reloaded identical values from SQLite |
| Force-stop / relaunch persistence | **PASS** — `am force-stop host.exp.exponent`, relaunch: Home showed `2 workouts completed today` and history values were unchanged |
| Regression: Workout Logger (Stage 5) | **PASS** — start, add exercise, remove exercise, complete with confirmation all unchanged |
| Regression: Day Overview (Stage 4) | **PASS** — `2 SESSIONS`, `COMPLETED` chips, logger entry unchanged |
| Regression: Home (Stage 2) | **PASS** — nutrition/water/bodyweight/note/workout-status sections and logger entry unchanged |
| Regression: Calendar (Stage 3) | **PASS** — no changes to Calendar files; normal navigation unaffected |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader behaviour, visual fidelity of the layout (verified structurally, not as pixels), and performance on a large history.

### 8.4 Stage 7 runtime verification (2026-11-14) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_7.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14, API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL; the app was driven with `adb shell input` and inspected with `uiautomator dump` (the screen was never visually reviewed as an image).

| Check | Result |
|---|---|
| Seeding on an existing install | **PASS** — `/food-search` showed `130 foods` (129 built-in + 1 pre-existing custom) without disturbing existing data |
| Browse and category counts | **PASS** — `ALL 130`, `GRAINS & STAPLES 20`, `PULSES & LEGUMES 15`, `DAIRY & PROTEIN 14`, plus Vegetables/Fruits/Nuts/Meals/Other/Custom |
| Category filtering | **PASS** — Grains showed its 20 foods; Dairy showed its 14 starting with `Cheese, cheddar` |
| Partial search | **PASS** — `pan` returned `Paneer` (265 kcal, P 18.3 g · C 3.4 g · F 20.8 g) and `Paneer bhurji` |
| Case-insensitive search | **PASS** — `PANEER` returned the same results with `Paneer` first |
| No-results state | **PASS** — `zzzz` showed `NO MATCHES` and the query-specific copy |
| Clear search | **PASS** — clearing restored recents and the grouped library |
| Recents from real usage | **PASS** — `Verification oats` before logging, then `Paneer` newest-first after adding it |
| Custom-food validation | **PASS** — empty save showed `Give the food a name.`; duplicate `Paneer` showed `A food with this name already exists` |
| Custom-food creation | **PASS** — `Stage7 test food` (Per 100 g, 265/18/3/20) saved, count became `131 foods`, grouped under `CUSTOM` with correct macros |
| Add to meal | **PASS** — expanding `Paneer` showed the serving line, `ICMR-NIN IFCT 2017, paneer.` note, meal chips, and `ADD TO BREAKFAST`; confirmation `Paneer added to Breakfast.` |
| Nutrition totals | **PASS** — `Breakfast · Paneer: 1x Per 100 g`, `Cal: 265`, totals `265/2000`, `18.3/150`, `3.4/200`, `20.8/70` |
| Home and Day Overview | **PASS** — Home showed `265 kcal` and `IN MOTION`; Day Overview showed the same fuel values and the `Breakfast` meal |
| Existing-data preservation | **PASS** — pulled DB: 129 built-in + 2 custom, original `1.5 × Verification oats` item intact, 5 pre-existing workouts and 4 prior days unchanged |
| Force-stop / relaunch persistence | **PASS** — after relaunch: `131 foods`, both custom foods, recents and the Paneer meal item survived |
| Regression: Home (Stage 2) | **PASS** — date, status, workout panel, nutrition panel, logger entry unchanged |
| Regression: Calendar (Stage 3) | **PASS** — month grid, legend, selected day and `VIEW DAY OVERVIEW` unchanged |
| Regression: Day Overview (Stage 4) | **PASS** — workout/fuel/meals sections unchanged and correct |
| Regression: Workout Logger (Stage 5) | **PASS** — start panel, title field, `EXERCISE HISTORY ›` unchanged |
| Regression: Exercise History (Stage 6) | **PASS** — `TRAINING ARCHIVE`, `61 EXERCISES`, grouped library unchanged |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader traversal, visual fidelity (structural inspection only), fresh-install seeding on a wiped database, and search performance on a large library.

**Verification-data caveat:** the emulator database now contains `Verification oats`, `Stage7 test food`, a `Paneer` meal item on Nov 14, and the Stage 4–6 workout data. This is emulator-only test data, not part of the repository.

### 8.5 Stage 8 runtime verification (2026-11-15) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_8.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --offline`), app opened with `exp://<wsl-ip>:8081` and driven with `adb shell input`; screens inspected with `uiautomator dump` plus one screenshot of the success state.

| Check | Result |
|---|---|
| Built-in gram food (`Brown rice, cooked`, `Per 100 g cooked`) | **PASS** — `GRAINS & STAPLES`, `BUILT-IN`, `SOURCE REFERENCE`, editor `100 G`; `+` → 110 g / 135 kcal; typed `150` → 1.5× / 185 kcal / 4.1 g / 38.4 g / 1.5 g; `0` rejected with `Amount must be a number greater than zero.`; `RESET` → 100 g; added to Lunch and totals updated |
| Custom food (`Verification oats`, stored basis `50g`) | **PASS** — `CUSTOM`, `SOURCE USER ENTRY` (stored confidence `NULL`, nothing invented), editor in `g`; `150` → 3 × 50 g → 570 kcal / 18 g / 96 g / 12 g; added to Snack as `3x 50g` |
| Millilitre food (`Milk, toned`, `Per 250 ml`) | **PASS** — `PER 250 ML`, `BASE SERVING 250 ML`, `SOURCE ESTIMATE`; `+` → 275 ml (25 ml step) → 1.1×; added to Dinner; nutrition showed `1.1x Per 250 ml`, `Cal: 160` |
| Add feedback and double-tap protection | **PASS** — success banner (`… added to Dinner.`) with the action disabled while pending |
| Auto-return | **PASS** — returned to `NUTRITION LOG` within ~1.2 s after each add |
| Daily totals | **PASS** — `Calories: 875 / 2000` (570 + 160 + 145) with meals under Lunch, Dinner, Snack |
| Unknown food id | **PASS** — `/food-details?foodId=999999&dayId=1` → `FOOD NOT FOUND` |
| Malformed food id | **PASS** — `/food-details?foodId=abc&dayId=1` → `FOOD NOT FOUND` / `That food link is not valid.` |
| Missing day id | **PASS** — `/food-details?foodId=999999` → `DAY NOT SELECTED` |
| Force-stop / relaunch persistence | **PASS** — all three entries and `875 kcal` survived |
| Pulled database | **PASS** — day 47 = 2026-11-15; meals 4/5/6 = Snack/Lunch/Dinner; `meal_items` quantities 3, 1.1, 1; 129 built-in + 2 custom foods and all prior days/meals/workouts intact |
| Regression: Home, Calendar, Day Overview | **PASS** — Nov 14 day overview still showed `1 SESSION` / `388 kcal`; calendar grid and home panels unchanged |
| Regression: Workout Logger, Exercise History | **PASS** — `/workout?dayId=29` resumed the active session; missing `dayId` still shows `WORKOUT UNAVAILABLE`; `61 EXERCISES` library unchanged |
| Regression: Food Search, custom-food form | **PASS** — 131 foods, category counts, recents, partial search, row → details, `+` quick-add, and the custom-food form all still work |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader traversal, and visual fidelity beyond structural inspection and one screenshot.

**Verification-data caveat:** the emulator database now also has a 2026-11-15 day with `Snack · Verification oats ×3`, `Lunch · Milk, toned ×1.1`, `Dinner · Milk, toned ×1`, plus a `Brown rice, cooked ×1` item on Nov 14. Emulator-only test data; the emulator uses WAL, so pull `tq-shreds.db`, `-wal`, and `-shm` together when inspecting.

### 8.6 Stage 9 runtime verification (2026-11-16) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_9.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --offline`), app opened with `exp://<wsl-ip>:8081` and driven with `adb shell input`; screens reviewed as screenshots.

| Check | Result |
|---|---|
| Empty day (`/nutrition`, Nov 16) | **PASS** — `TODAY'S FUEL`, `NOV 16, 2026`, `0 / 2000 · 0%`, `0 entries`, `NO FOOD LOGGED` + `ADD FOOD`, `DAILY TOTALS` at 0% |
| Add via Food Search → Food Details | **PASS** — `131 foods`; `Brown rice, cooked` set to `150 g` (`1.5 ×`, 185 kcal) added to Lunch; log showed `1.5× Per 100 g cooked · 185 cal`, `185 / 2000 · 9%` |
| Open entry editor | **PASS** — `EDIT ENTRY`, meal name, base-serving block, quantity prefilled from the **logged** amount |
| Bug found and fixed | **FAIL → FIXED** — the editor initially seeded the field with the base serving (`100`) instead of the logged amount (`150`); now seeds from `quantityToAmount(...)` and re-verified |
| Quantity change + macro recalculation | **PASS** — `200 g` → live `246` cal / `5.4 g` / `51.2 g` / `2 g` |
| Move between meals | **PASS** — chip `DINNER`; save returned with `Dinner 246 cal`, `Lunch` empty, `246 / 2000 · 12%` |
| Delete with confirmation | **PASS** — `Delete entry?` / `Remove Brown rice, cooked from Dinner?` → `Cancel` / `Delete`; result `0 entries`, `0 / 2000 · 0%` |
| Historical day (Nov 15) | **PASS** — Day Overview `875 kcal`, `P 34.8 g`, `C 121.2 g`, `F 27.8 g`; `OPEN NUTRITION LOG` opened `SAVED DAY / NOV 15, 2026 / 875 / 2000 · 44% / 3 entries` with `Lunch 160`, `Dinner 145`, `Snack 570`, `Breakfast` empty — matching the snapshot exactly |
| Historical edit + isolation | **PASS** — `Dinner · Milk, toned` prefilled `250 ML`; `+` → `275 ml` → live `160 cal`; saved → `889 / 2000`; Home still showed **`0 kcal`** for Nov 16 |
| Add to a historical day | **PASS** — Food Details showed `JOURNAL DAY · 2026-11-15`; `ADD 100 G TO LUNCH` wrote to Nov 15 (`1012 / 2000 · 51%`, `4 entries`, `Lunch 283 cal`); Food Search `‹ BACK` returned to Nov 15, not today |
| Historical delete | **PASS** — `LUNCH · NOV 15, 2026`; confirmation named Lunch; after delete back to `889 / 2000`, `3 entries` |
| Error states | **PASS** — `/nutrition?dayId=999999` → `DAY NOT FOUND`; `/meal-entry?itemId=999999` → `ENTRY NOT FOUND` ("no longer in your log"); `/meal-entry?itemId=abc` → `ENTRY NOT FOUND` ("link is not valid") |
| State-screen layout bug | **FAIL → FIXED** — `‹ BACK` was clipped at the left edge on both not-found screens (bar rendered outside padded content); `stateTopBar` padding added and re-verified |
| Force-stop / relaunch | **PASS** — after `am force-stop host.exp.exponent` and a fresh launch, `/nutrition?dayId=47` still showed `889 / 2000 · 44%`, `Dinner 160 cal (1.1×)`, `Lunch 160 cal`, `Snack 570 cal`; Nov 16 still `0 kcal` |
| Regression: Home / Calendar / Day Overview | **PASS** — Home panels and links, November 2026 grid with activity dots and legend, and the Nov 15 day snapshot all unchanged |
| Regression: Food Search / Food Details | **PASS** — 131 foods, category counts, recents, row → details, `+` quick-add, identity/base nutrition/stepper/meal chips all unchanged; only `dayId` propagation was added |
| Regression: Workout / Exercise History | **PASS** — untouched; Nov 15 still shows its completed session |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader traversal, and visual fidelity beyond screenshot inspection.

**Environment note:** Expo Go caches the dev bundle, so a force-stop alone serves stale code; new source requires the dev-menu `Reload` (`adb shell input keyevent 82` → `Reload`), and the final style fixes needed a Metro restart. `run-as host.exp.exponent` fails (`package not debuggable`), so the SQLite file could not be pulled this stage — persistence was verified through the UI after a force-stop/relaunch.

**Verification-data caveat:** the emulator's 2026-11-15 `Dinner · Milk, toned` entry was edited from `1×` to `1.1×` (day total `875 → 889 kcal`), and a `Brown rice, cooked` item was added to and deleted from that day's lunch. Nov 16 is back to zero entries. Emulator-only test data, not part of the repository.

### 8.7 Stage 10 runtime verification (2026-11-17) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_10.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --offline --clear`), app opened with `exp://<wsl-ip>:8081/--/progress` and driven with `adb shell input`; screens reviewed as screenshots. The physical Redmi Note 11 SE was **not** connected; the user directed emulator verification instead.

**Bodyweight**

| Check | Result |
|---|---|
| 30D with history | **PASS** — `LATEST 72.5 kg`, `CHANGE −2.5 kg`, `MEASUREMENTS 2`; line from Nov 3 (75 kg) to Nov 12 (72.5 kg); history rows with per-entry deltas and `FIRST ENTRY` |
| Invalid `0` | **PASS** — `Bodyweight must be greater than zero.` |
| Invalid `abc` | **PASS** — `Enter a number for bodyweight.` |
| Invalid `501` | **PASS** — `Bodyweight must be 500 kg or less.` |
| Future date `2026-11-18` | **PASS** — `Bodyweight cannot be logged for a future date.` |
| Valid save `72.4 kg` on Nov 17 | **PASS** — metrics became `72.4 kg` / `−2.6 kg` / `3`; chart gained a Nov 17 point; history gained `Nov 17, 2026 · −0.1 kg · 72.4 kg`; toast `Bodyweight saved for Nov 17, 2026.` |

**Ranges and charts**

| Check | Result |
|---|---|
| 7D | **PASS** — `LAST 7 DAYS · NOV 11 – NOV 17, 2026`; bodyweight `1 measurement`, `0 kg` change; workout bars only on Nov 12 (3), Nov 13 (2), Nov 15 (1); nutrition `3 of 7 days logged` |
| 30D | **PASS** — `LAST 30 DAYS · OCT 19 – NOV 17, 2026`; workouts `6 sessions` / `3 active days` / `2,240 kg`; nutrition `521 kcal`, `21.9 g` protein, `66.5 g` carbs, `18.8 g` fat; `3 of 30 days logged` |
| 90D | **PASS** — `LAST 90 DAYS · AUG 20 – NOV 17, 2026`; weekly buckets; identical recorded totals |
| ALL | **PASS** — `ALL RECORDED DAYS · NOV 3 – NOV 17, 2026` (earliest recorded activity); `3 of 15 days logged` |
| Zero-session days | **FAIL → FIXED** — the workout chart drew a 2% stub on days with no session despite the caption saying they stay empty; null values now render transparent, leaving only the baseline. Re-verified on 7D and 30D. |
| ALL range bounds | **FAIL → FIXED** — bounds were computed with a `null` earliest date so ALL collapsed to today; the screen now feeds `getEarliestProgressDate` into `rangeBounds`. Re-verified as Nov 3 – Nov 17. |

**Exercise progress and navigation**

| Check | Result |
|---|---|
| Exercise rows | **PASS** — Bench Press `2 sessions · 1,840 kg`, plus Treadmill Intervals, Cable Crunch, Running, Squat `400 kg`; completed sets only |
| Row → history | **PASS** — Bench Press opened `/exercise-history?exerciseId=…` showing `TRAINING ARCHIVE · Bench Press`, `2 SESSIONS`, `1,840 kg` with per-set weight/reps |
| Back from history | **PASS** — returned to `/progress` at the previous scroll position |
| Full archive | **PASS** — `OPEN FULL EXERCISE HISTORY` opened the unfiltered selector (`Choose a movement`, `63 EXERCISES`) |
| Home entry point | **FAIL → FIXED** — the band was initially inserted inside `actionRow`, where its `flex: 1` copy wrapped per character and stretched the row to 1667 px; it is now a full-width dark sibling band below the two tiles, re-verified compact with label, copy, and chevron |
| Home → progress | **PASS** — tapping the band opened `/progress` |

**Empty states and empty → populated**

After `pm clear host.exp.exponent`, `/progress` showed all four empty states: `NO BODYWEIGHT YET` (+ duplicate `LOG WEIGHT` button **FAIL → FIXED**, removed), `NO COMPLETED WORKOUTS`, `NO EXERCISE HISTORY` + `BROWSE EXERCISE HISTORY`, and `NO FOOD LOGGED` + `OPEN NUTRITION LOG`. Logging `80 kg` for Nov 17 then replaced the empty bodyweight card with `80 kg` / `0 kg` / `1` measurement, a single chart point, and `HISTORY · 1 ENTRY · FIRST ENTRY`.

**Persistence**

| Check | Result |
|---|---|
| Force-stop + relaunch | **PASS** — the saved `72.4 kg` Nov 17 entry and its `−2.6 kg` / 3-measurement summary survived `am force-stop host.exp.exponent` and a fresh launch |
| Range selection resets | Expected — the screen reopens on default 30D; data is unaffected |

**Regression (Stages 0–9):** **PASS** — Home (hero, status, workout band, `NUTRITION` / `DAY OVERVIEW` tiles, `FUEL`, `HYDRATION`; the `PROGRESS` band is additive), Calendar (November 2026 grid with workout/food/water/weight/note signals), Day Overview (Nov 17 snapshot), Workout (logger with today's date and `NO SESSION`), Exercise History (filtered and unfiltered), Food Search (`131 foods`, categories, recents), and Nutrition Log (`0 / 2000`, empty-day card, totals) all render unchanged.

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader traversal, and visual fidelity beyond screenshot inspection.

**Environment notes:** Metro's watcher does not reliably observe edits on the WSL-mounted Windows drive, so source changes require a Metro restart (`fuser -k 8081/tcp`, then `npx expo start --port 8081 --offline --clear`) plus an Expo Go force-stop; the dev-menu `Reload` alone can serve stale code. The dev-menu FAB overlays the top-right header controls (`CALENDAR`, `PROGRESS`), so tapping the left portion avoids it. `run-as host.exp.exponent` still fails (`package not debuggable`), so the SQLite file could not be pulled — persistence was proven through the UI. The C: drive had ~182–256 MB free throughout, so the final export was written to the WSL filesystem (`/tmp/tq-export`); the bundle hash is unaffected by the output path.

**Verification-data caveat:** emulator-only data — bodyweight Nov 3 `75 kg`, Nov 12 `72.5 kg`, Nov 17 `72.4 kg`; six completed workouts across Nov 12/13/15; food logged Nov 12/14/15. `pm clear` then removed that database for empty-state verification, and a single `80 kg` Nov 17 entry was logged to prove the empty → populated flow. Not part of the repository.

### 8.8 Stage 11 runtime verification (2026-11-18) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_11.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --offline`), app opened with `exp://<wsl-ip>:8081` and driven with `adb shell input`; screens inspected with `uiautomator dump` and screenshots. The physical Redmi Note 11 SE was **not** connected; the user directed emulator verification instead.

**Fixture:** bodyweight `75 kg` Nov 3 / `80 kg` Nov 17; completed workout `Stats day` (Bench Press `100 kg × 5`, `80 kg × 8`, pending `60 kg × 10`; Running `2.5 km`); completed workout `Cardio check` (Running `25 min`, no distance); food Nov 18 (`Chicken breast, cooked, skinless` `200 g` = 330 kcal + `Brown rice, cooked` `150 g` = 185 kcal → 515 kcal, P 66.1 g / C 38.4 g / F 8.7 g).

| Check | Result |
|---|---|
| Lifetime totals | **PASS** — `WORKOUTS 2`, `COMPLETED SETS 4`, `EXERCISES 2`, `STRENGTH VOLUME 1140 kg`; pending set added no volume and no set count |
| Incomplete-workout exclusion | **PASS** — an active uncompleted session was never counted |
| Range metrics | **PASS** — `SESSIONS 2`, `ACTIVE DAYS 1`, `COMPLETED SETS 4`, `1,140 kg` |
| Frequency chart | **PASS** — a single bar on Nov 18; days without a completed session stayed empty |
| Cardio | **PASS** — `25 min · 2.5 km`, `2 COMPLETED CARDIO SETS · 2 SESSIONS`; duration-only and distance-only sets both reported |
| Nutrition averages | **PASS** — `AVG KCAL 515`, `PROTEIN 66.1 g`, `CARBS 38.4 g`, `FAT 8.7 g` |
| Logging consistency | **PASS** — `LOGGED DAYS 1 OF 16 · 6%`; caption states 15 days without food are blank, not zero; `2 logged items per logged day` |
| Calorie chart | **PASS** — one bar on Nov 18; unlogged days are gaps |
| Movement summaries | **PASS** — Bench Press `1 SESSION · 2 COMPLETED SETS · LAST NOV 18, 2026`, `1,140 kg`; Running `1 SESSION · 1 COMPLETED SET`, `1 set` |
| Week comparison | **PASS** — `SESSIONS 1 (+1 session)`, `VOLUME 1,140 kg (+1140 kg)`, `AVG KCAL 515 (NO PRIOR DATA)`, `LOGGED DAYS 1 (+1 day)`; previous week `Nov 9 – Nov 15, 2026` |
| Month comparison | **PASS** — same recorded values; previous month `Oct 1 – Oct 31, 2026`; current periods noted as in progress |
| Range gating | **PASS** — Nov 3–18 journal offered only `7D` and `ALL`; `ALL RECORDED DAYS · NOV 3 – NOV 18, 2026`; switching to `7D` produced `LAST 7 DAYS · NOV 12 – NOV 18, 2026` and recomputed metrics |
| Persistence | **PASS** — all totals and averages unchanged after `am force-stop host.exp.exponent` and a fresh launch |
| Global empty state | **PASS** — after `pm clear host.exp.exponent`, `NO RECORDS` / `NO STATS YET` with explanation and `OPEN NUTRITION LOG` / `OPEN CALENDAR`; no zero-valued metric cards or invented comparisons |
| Regression (Stages 0–10) | **PASS** — Home (both bands navigate), Calendar, Day Overview, Workout Logger, Exercise History, Exercise Create, Food Search/Food Details, Nutrition Log, and Progress all render unchanged on a fresh database |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader traversal, and visual fidelity beyond screenshot inspection.

**Environment notes:** Metro's watcher does not reliably observe edits on the WSL-mounted Windows drive, so source changes required a Metro restart (`fuser -k 8081/tcp`, then `npx expo start --port 8081 --offline`) plus an Expo Go force-stop. The dev-menu FAB overlays the top-right header controls, so tapping the left portion avoids it. `run-as host.exp.exponent` still fails (`package not debuggable`), so persistence was proven through the UI. The Android export was written to the WSL filesystem (`/tmp/tq-export-s11`); the bundle hash is unaffected by the output path.

**Verification-data caveat:** emulator-only data (listed above) was used and then cleared with `pm clear host.exp.exponent` for the empty-state and Stages 0–10 regression checks. The emulator now holds a fresh install; no fixture data remains. Not part of the repository.

### 8.9 Stage 12 runtime verification (2026-11-19) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_12.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --localhost --clear`), app opened with `exp://127.0.0.1:8081` over `adb reverse` and driven with `adb shell input`; screens inspected with `uiautomator dump` and screenshots. The physical Redmi Note 11 SE was **not** connected.

| Check | Result |
|---|---|
| Gear from Home / Nutrition / Stats | **PASS** — `Open settings` at `[903,165][1029,291]` opened `/settings` from each header |
| Back behavior | **PASS** — hardware back and `‹ BACK` returned to the originating screen |
| Accessibility and touch target | **PASS** — label `Open settings`; `48 × 48 dp` (`126 × 126 px`) |
| Default unit | **PASS** — `KG` selected; Home/Progress show `KG` |
| Switch to pounds | **PASS** — `LB` selected; feedback `Bodyweight will now display in pounds.` |
| Pound entry | **PASS** — `LOG WEIGHT` accepted `160`; input label `Bodyweight in pounds`; saved as `160 lb` |
| Pound display | **PASS** — Home `160 lb`; Progress `LATEST 160 lb` and history `160 lb` |
| Switch back to kilograms | **PASS** — feedback `Bodyweight will now display in kilograms.` |
| Same record in kg | **PASS** — Home `72.6 kg`; Progress `LATEST 72.6 kg` and history `72.6 kg`; Day Overview `72.6 kg` |
| Fixed units | **PASS** — `WORKOUT KG`, `FOOD G`, `LIQUID ML`, `HEIGHT CM`, `DISTANCE KM` with explanatory footnote |
| Water target validation | **PASS** — `50` rejected with `Use a whole number between 100 and 10,000 ml.` |
| Water target save | **PASS** — `3000` saved; `Current: 3000 ml per day.`; Home hydration changed to `of 3000 ml` |
| Macro targets | **PASS** — `2500 kcal · 150P / 250C / 80F` defaults shown |
| Reminder independence | **PASS** — water `true`, food `true`, workout `false` after separate taps; each reports enabled/disabled |
| Reminder persistence | **PASS** — after `am force-stop host.exp.exponent` and relaunch: water `true`, food `true`, workout `false` |
| Notification delivery | **NOT IMPLEMENTED / BLOCKED** — no `expo-notifications` dependency; adding one was prohibited. The screen states `DELIVERY NOT ACTIVE YET` |
| Data & Storage | **PASS** — `tq-shreds.db`, real size `152 KB`, schema `v3`, `OFFLINE-FIRST`, no backup/restore at that time, no Clear All Data (BACKUP & RESTORE was added in Stage 14) |
| About | **SUPERSEDED by Stage 15** - Stage 12 showed the creator line; it was removed and the About content now lives on `/about` (logo, version from Expo config, optional build, GitHub link, offline description, no creator line, license omitted) |
| Layout | **PASS** — no horizontal overflow, safe-area top/bottom respected, all sections reachable by scrolling, numeric keyboard handled |
| Header spacing | **FAIL → FIXED** — logo and `‹ BACK` were adjacent; a `10 dp` gap now separates them (logo ends `223 px`, BACK begins `250 px`) |
| Regression (Stages 2–11) | **PASS** — Home, Calendar, Day Overview, Nutrition Log, Progress, and Stats all render and navigate; bodyweight conversion is consistent across Home/Progress/Day Overview |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader traversal, airplane mode on hardware, and performance.

**Verification-data caveat:** emulator-only data — bodyweight `160 lb` (`72.6 kg`) on Nov 19, 2026, water target `3000 ml`, unit switched `lb → kg`, water/food reminders enabled. The database was not cleared; this test data is not part of the repository.

**Environment note:** Metro must not run with `CI=1`, because CI mode disables the file watcher and serves stale bundles. Restarting Metro without `CI` (and with `--clear`) plus an Expo Go force-stop is required to see source edits on the WSL-mounted Windows drive. The Expo Go Tools FAB overlays the top-right header until dragged away.

### 8.10 Stage 13 runtime verification (2026-11-21) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_13.md`.

Environment: same Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --localhost --clear`), app opened with `exp://127.0.0.1:8081` over `adb reverse` and driven with `adb shell input`; screens inspected with `uiautomator dump` and screenshots. The physical Redmi Note 11 SE was **not** connected.

| Check | Result |
|---|---|
| All 14 transitions | **PASS** — Splash→Home→Calendar→Day Overview→Workout→Exercise Picker→Custom Exercise; Workout→Exercise History; Home→Nutrition→Food Search→Food Details→Nutrition; Home→Progress, Stats, Settings |
| Date propagation | **PASS** — Nov 21 across Home/Calendar/Day Overview/Workout/Nutrition; Nov 19 preserved through Calendar→Day Overview→Workout→completion→Nutrition |
| Workout completion Back stack | **PASS** — completion returns to the same day's overview; system Back goes to Home, never the finished logger; no duplicate Day Overview |
| Custom exercise | **PASS** — `Stage13VerifyRow` created, added, logged `60 kg × 5`, completed, and visible in Exercise History (`1 SESSION`, `300 kg`) |
| `LAST TIME` | **PASS (by design)** — new exercise shows `No previous session`; the lookup requires a session on an earlier date |
| Nutrition add/edit/delete | **PASS** — `200 g` → `246 kcal`; `300 g` → `369 kcal`; delete → `0 / 2500` and `NO FOOD LOGGED` |
| Day Overview after delete | **FAIL → FIXED** — empty persisted meal row showed `No items.`; now `No meals logged for this day.` |
| Progress vs Stats | **PASS** — `5` sessions, `2` active days, `1` set, `300 kg` on both screens |
| Settings persistence | **PASS** — reminder switches and bodyweight unit survived leave/reopen; water `3000 ml` and saved macros propagated to Home, Nutrition, and Day Overview |
| Macro-default inconsistency | **OBSERVED, NOT CHANGED** — Settings/Nutrition show defaults while Home/Day Overview show `target not set` until targets are saved (pre-existing) |
| Empty/loading/error states | **PASS** — empty states observed on every data screen; Calendar `TRY AGAIN` present; database failures not forced |
| Headers / safe areas / keyboard / footers | **PASS** — consistent headers, no status-bar or gesture-bar overlap, `KeyboardAvoidingView` on forms, quote/footer last on all 12 primary screens |
| Reminder delivery | **NOT IMPLEMENTED / BLOCKED** — inherited from Stage 12; no dependency, permission, or scheduling code |
| Physical Redmi Note 11 SE | **NOT VERIFIED** — no physical device connected |

**Not verified:** physical hardware (Redmi Note 11 SE), screen-reader traversal, forced database-failure states, airplane mode on hardware, and performance.

**Verification-data caveat:** `adb shell pm clear host.exp.exponent` wiped the app database during Stage 13. Earlier Stage 13 evidence remains valid for the bundle that produced it. After the wipe, emulator-only data was rebuilt: sessions on Nov 19 and Nov 21 (including `Stage13VerifyRow` `60 kg × 5`), water target `3000 ml`, saved macro targets, and default reminders/unit. The temporary food entry was deleted. This test data is not part of the repository.

**Environment note:** the Metro watcher over `/mnt/c` again served a byte-identical stale bundle after edits; restarting Metro with `--clear` was required before device verification.

### 8.11 Stage 14 runtime verification (2026-11-23 → 2026-11-25) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_14.md`.

Environment: Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, 1080×2400), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --localhost --clear`), app opened with `exp://127.0.0.1:8081` over `adb reverse`, driven with `adb shell input` and inspected with `uiautomator dump` and screenshots. Airplane mode was enabled (`cmd connectivity airplane-mode enable`, `Active default network: none`). The physical Redmi Note 11 SE was connected for part of the stage.

| Check | Result |
|---|---|
| Performance benchmark (1,095 days) | **PASS** — every measured query ≤ 2.2 ms; create backup 38.0 ms; restore 170.5 ms; migration 2.2 ms. `tests/performance.test.ts` enforces budgets. |
| Offline launch | **PASS** — cold launch in airplane mode reached Home with `Tuesday, November 24` |
| Offline screens | **PASS** — Calendar (dots on Nov 19/21), Day Overview (`4 SESSIONS`, `Stage13VerifyRow 60 kg × 5`), Workout Logger, Exercise History (62 exercises, `300 kg` volume), food library (129 foods), search `chicken` → 5, food details (550 kcal), Nutrition, Progress (5 sessions / 300 kg), Stats, Settings |
| Create backup | **PASS** — `BACKUP UP TO DATE`, `Backed up today`, `1 FILE`, 2.9 KB |
| SAF export | **PASS** — `/sdcard/Documents/tq-shreds-backup-2026-11-24-064837.json`, 2,959 bytes |
| Restore from file | **PASS** — confirmation named export time and counts; `REPLACE DATA` → `Restore complete … safety copy … tq-shreds-prerestore-2026-11-24-070112.json`, 2 files; journal identical afterwards |
| Restore defect | **FOUND → FIXED** — DocumentPicker copies to Expo Go cache (`file:///…/cache/DocumentPicker/…`), which `expo-file-system/legacy` rejects; `readBackupText` now uses the modern `File` API for `file://` and SAF reads for `content://` |
| Resilience | **PASS** — background/foreground resumed the same screen; 8-swipe food-list scroll; 3 navigation loops; two cold relaunches after force-stop; no `FATAL EXCEPTION` or JS errors in logcat |
| Database integrity | **PASS** — `tests/database-integrity.test.ts`: interrupted writes leave no partial rows; day deletion cascades correctly and keeps user libraries; repeated init preserves counts and `user_version = 3`; historical workouts stay isolated |
| Emulator storage/memory | `/data` 10 GB with 7.9 GB free; DB 152 KB; Expo Go TOTAL PSS ≈ 448 MB (dev runtime, not release-representative) |
| Notifications | **NOT IMPLEMENTED** — `POST_NOTIFICATION: ignore`; no permission requested; Settings states delivery is not active |
| Physical Redmi Note 11 SE | **PARTIAL** — `22087RA4DI`, Android 11 (SDK 30), Expo Go 58.0.5, `/data` 49 GB with 689 MB free (99 % used). Launch over USB (`adb reverse` + `exp://127.0.0.1:8081`) **PASS**: Home rendered with the correct date and layout at 1080×2400. Taps, scrolling, airplane mode, backup UI, fresh install and force-stop **NOT VERIFIED** because MIUI rejects `adb shell input` (`INJECT_EVENTS`), and the phone holds the user's own data (no clearing/uninstalling). |

**Not verified:** physical interaction, hardware airplane mode, release/Hermes startup timing, screen-reader traversal, forced database-failure states, and notification permissions/delivery.

**Verification-data caveat:** emulator-only data from Stages 13–14 (sessions on Nov 19 and Nov 21 including `Stage13VerifyRow`, water target `3000 ml`, saved macros, unit KG, reminders off) plus two app-private backups and one `/sdcard/Documents` export. Not part of the repository. No journal database was reset or cleared during Stage 14 testing, and the physical phone's data was never touched.

**Environment note:** the `/mnt/c` Metro watcher remained unreliable; `--clear` restarts were required after edits. `metro.config.js` was reduced to the stock Expo config after the old WSL module paths caused resolution failures.

### 8.12 Stage 16 release verification (2026-11-28 → 2026-11-29) **[VERIFIED]**

Authoritative report: `docs/stages/STAGE_16.md`.

Environment: signed standalone release APK (`release/tq-shreds-0.1.0.apk`), installed with `adb install -r` on the Pixel 6 AVD (Android 14 / API 34, 1080×2400). **No Expo Go and no Metro were involved.** Airplane mode was enabled for the entire session. The emulator was restarted once mid-stage (no snapshot save), which cleared the installed app; it was reinstalled from the same APK and QA continued.

| Check | Result |
|---|---|
| Build | **PASS** — `assembleRelease`, 599 tasks, 22 m 26 s, signed with the new local key (v2, `CN=TQ Shreds`) |
| Artifact | **PASS** — 96.58 MB, package `com.tqshreds.app`, versionName `0.1.0`, versionCode 1, minSdk 24, targetSdk 36, 4 ABIs, label `TQ Shreds`, permissions `VIBRATE` only |
| Clean install / standalone launch | **PASS** — install 5.6 s; first cold start 2180 ms, later cold starts 628–1929 ms, hot start 160 ms |
| Screens | **PASS** — Home, Calendar, Day Overview, Workout, Exercise History, Food Search, Food Details, Nutrition (real entry added), Progress, Stats, Settings, About |
| Drawer | **PASS** — open, backdrop close, Android Back close, selection close, `CURRENT` highlight, safe areas |
| Profile | **PASS** — set to `ReleaseCheck`, survived `am force-stop` + relaunch |
| Units | **PASS** — kg → lb with confirmation, then back to kg |
| Themes | **PASS** — Light, Dark and System; `cmd uimode night yes/no` switched the UI live on the same PID |
| About | **PASS** — version `0.1.0`, build `1`, GitHub URL, no license, no creator |
| Backup | **PASS** — `CREATE BACKUP` produced an 804 B file, screen showed `BACKUP UP TO DATE`, DB 152 KB / schema v3 |
| Restore / export pickers | **PASS (picker only)** — both open `com.android.documentsui`; cancelling returns to the app. A full restore of a chosen file was not repeated because Stage 14 verified the restore path end-to-end. |
| Update over install | **PASS** — `adb install -r` over the existing install preserved the food entry and totals |
| Offline | **PASS** — whole session in airplane mode; every screen, query and backup action worked |
| Performance | **PASS** — 199 frames during scroll, 7 janky (3.52 %), 0 missed vsync, 50th 17 ms / 90th 23 ms / 95th 24 ms / 99th 32 ms; PSS ≈ 96.9 MB, RSS ≈ 199.8 MB |
| Runtime stability | **PARTIAL** — one `SIGSEGV` in `libhermesvm.so` (GWP-ASan invalid free) 3 s after launch, while the UI was unresponsive after tapping System; not reproduced across 6+ launches, repeated theme switches, a live night toggle, or an 18-tap stress pass |
| Notifications | **NOT IMPLEMENTED** — switches persist, no notification is scheduled or delivered |
| Physical Redmi Note 11 SE | **NOT TESTED** — not connected this stage |
| AAB / Play | **NOT CLAIMED** — `bundleRelease` documented but not run; no Play Console, listing, privacy policy or data-safety setup |

**Not verified:** physical-device install and interaction, the restore completion path on this build (Stage 14 covers it), screen-reader traversal, and the root cause of the single Hermes crash.

**Verification-data caveat:** the emulator now holds local test data (profile `ReleaseCheck`, one brown-rice entry, one app-private backup). Not part of the repository.

**Environment notes:** the CMake object-path limit (`-DCMAKE_OBJECT_PATH_MAX=250`) is required on Windows for the New Architecture; PowerShell 5.1 `Set-Content -Encoding UTF8` writes a BOM that breaks Gradle; the emulator and a Gradle build together exceed this machine's comfortable RAM, so gates were run with the emulator shut down.

---

## 9. Development Commands & Environment

### 9.1 Commands (run from WSL) **[VERIFIED]**

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.3/bin:$PATH
cd /mnt/c/AI-Tools/TQShreds

npm run typecheck   # tsc --noEmit
npm test            # rm -rf .test-dist && tsc -p tests/tsconfig.json && node --test .test-dist/tests/*.test.js
npm run lint        # expo lint
npm start           # expo start
npm run android     # expo start --android
npm run doctor      # npx expo-doctor (not run; may require network)
```

`npm test` uses `rm -rf` and therefore requires a Unix shell (WSL). It fails under Windows `cmd`.

### 9.2 WSL / node_modules constraint **[VERIFIED]**

- Node **v22.23.3** is nvm-managed at `~/.nvm/versions/node/v22.23.3/bin`. The default `bash -lc` PATH is empty and does not source `.bashrc`, so the nvm bin path must be exported explicitly (as above).
- `node_modules` is now a **real directory inside the project** (494 entries), not a Windows junction to the old WSL install. Dependencies resolve on both the Windows and WSL sides.
- `metro.config.js` (untracked) is the stock `getDefaultConfig(__dirname)`; Stage 14 removed the hard-coded `/home/lenovo/TQShreds-linux-install/node_modules` watch paths that broke module resolution.
- Still use WSL for all node/npm/tsc/test/lint commands so results match prior stages.

### 9.3 Android tooling **[VERIFIED]**

- Android SDK: `C:\Users\Lenovo\AppData\Local\Android\Sdk` with `platform-tools`, `emulator`, `build-tools`, `platforms`, `system-images`, `skins`.
- ADB: `/mnt/c/Users/Lenovo/AppData/Local/Android/Sdk/platform-tools/adb.exe`.
- AVD `Pixel_6_2` exists (Android 14 / API 34, x86_64, Google APIs). Expo Go **58.0.5** is installed on it, which matches SDK 58 and allows runtime verification without a native build. Start it with `emulator -avd Pixel_6_2`; then `adb reverse tcp:8081 tcp:8081` (or use the WSL IP).
- A physical **Redmi Note 11 SE** (`22087RA4DI`, Android 11 / SDK 30) was connected during Stage 14 with Expo Go 58.0.5 already installed. `adb reverse tcp:8081 tcp:8081` + `exp://127.0.0.1:8081` launches the app, but MIUI rejects `adb shell input` (`INJECT_EVENTS`) unless *USB debugging (Security settings)* is enabled, so only deep-link launches and screenshots are possible. Its data partition was 99 % full (689 MB free); do not clear app data or install builds on it without explicit permission.
- WSL has **no JDK** and no passwordless `sudo`, so `expo run:android` / Gradle builds cannot run from WSL. Android Studio's JBR (`C:\Program Files\Android\Android Studio\jbr`) and SDK `platforms/android-37.0` + `build-tools/36.0.0`/`37.0.0` exist on the Windows side.
- A prebuild-generated `android/` project **does** exist now (Stage 16, gitignored), and the signed release APK is at `release/tq-shreds-0.1.0.apk`. Build from PowerShell, not WSL:

  ```powershell
  cd C:\AI-Tools\TQShreds\android
  $env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
  $env:ANDROID_HOME='C:\Users\Lenovo\AppData\Local\Android\Sdk'
  $gradleArgs=@('assembleRelease','--no-daemon','--max-workers=2','-Dorg.gradle.parallel=false','-Dorg.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=512m')
  & .\gradlew.bat @gradleArgs
  ```

  `android/app/build.gradle` needs `-DCMAKE_OBJECT_PATH_MAX=250` on Windows. `android/` is regenerated by `npx expo prebuild --platform android --no-install`; the signing block, that CMake argument and `android/app/src/release/AndroidManifest.xml` must be re-applied afterwards (`docs/RELEASE_GUIDE.md`).
- The standalone build is installed as `com.tqshreds.app` and is independent of Expo Go (`host.exp.exponent`); its data does not carry over from Expo Go test data.
- Emulator and Gradle compete for RAM on this 15.4 GB machine; run heavy gates with the emulator shut down.

### 9.4 Environment limitations **[VERIFIED]**

- WSL access via `/mnt/c` is slower than native Linux storage.
- `expo-doctor` may report SDK patch-version warnings; do not auto-upgrade.
- No second Linux ADB should be installed; use the Windows ADB path above.

---

## 10. Stage Development Contract & Rules

From `CLAUDE.md` and `docs/AGENT_HARNESS.md`. These must not be violated. **[VERIFIED]**

### 10.1 Stage contract (mandatory sequence)

1. Preflight
2. Inspect existing implementation
3. Identify scope and constraints
4. Prepare a specific implementation plan
5. Implement incrementally
6. Run typecheck
7. Run relevant tests
8. Run lint
9. Run Android export
10. Perform actual Android runtime verification
11. Verify SQLite persistence and reload behavior where relevant
12. Produce a verification report
13. Mark the stage PASS only when all required gates pass
14. Freeze the completed stage
15. Stop and wait for explicit authorization before beginning the next stage

### 10.2 Hard rules

- Never automatically begin the next stage.
- Never modify a completed stage unless a genuine compatibility issue or regression requires it.
- Never hide active routes from TypeScript to create a fake green baseline.
- Every executable route under `src/app/` must remain included in typechecking.
- Never create fake placeholder routes just to satisfy navigation.
- Never use `@ts-ignore` or broad `any` types to suppress errors.
- Never change dependencies without a demonstrated need and approval.
- Never run `npm audit fix` or `npm audit fix --force`.
- No unnecessary dependencies, refactors, or architecture changes outside authorized scope.
- No backend or cloud functionality.
- No commits unless explicitly instructed.
- Do not modify `package-lock.json` without approval.
- Distinguish code blockers from environment blockers.
- If ADB/emulator is unavailable, report an environment blocker; do not modify application code to compensate.
- Do not claim Android runtime verification unless it has genuinely been performed.
- If a check cannot be run, label it `NOT VERIFIED` or `BLOCKED`; never convert inference into verification.
- Preserve existing architecture and decisions.

---

## 11. Known High-Priority Bugs, Technical Debt & Blockers

### BLOCKER
- None for the current build/export. **[VERIFIED]**

### HIGH
1. ~~**Day Overview workout lookup bug**~~ — **FIXED (Stage 4, 2026-11-12).** The screen now loads a `DaySnapshot` through `src/lib/data/day-overview.ts`, which resolves workouts by `day_id` and hydrates each with its real workout id.
2. ~~**No built-in food database**~~ — **FIXED (Stage 7, 2026-11-14).** `seedBuiltInFoods` seeds a 129-entry catalogue idempotently on both initialization paths; `/food-search` provides browsing, search, recents and custom-food creation.
3. ~~**Nutrition page quality**~~ — **FIXED (Stage 9, 2026-11-16).** `/nutrition` is now day-scoped (`?dayId=`, today when absent), groups entries into meal sections, shows per-meal and daily macros against targets, refreshes on focus, and has loading/error+retry/`DAY NOT FOUND` states. Meal editing, re-quantifying, meal reassignment, and deletion with confirmation live in `/meal-entry?itemId=`.
4. **Runtime verification gaps** — Stages 4–16 are verified on an emulator (§8.1–§8.12), but Stages 1–3 have no stage-level runtime verification, and no stage has been fully verified on physical hardware. Historical "frozen" claims for Stages 2–3 remain unsupported. Stage 12 is **PARTIAL** because notification delivery is not implemented; Stages 13–16 inherit that limitation, and Stage 14's physical-device evidence is limited to launch/render because MIUI blocks `adb` input injection. Stage 16 records **one unreproduced native crash** (see §11 Stage 16 observations).

### MEDIUM (selected)
5. ~~Day Overview missing states and detail~~ — **FIXED (Stage 4).** Now has a `ScrollView`, loading/error/not-found states, notes, exercise and set detail, and target-aware progress bars with zero-guards.
6. ~~Nutrition serving quantity is display-only on `/nutrition`~~ — **FIXED (Stage 9).** Entry quantity, meal assignment, and deletion are editable in `/meal-entry?itemId=`; `/food-details` remains the place to set a quantity at add time. Food Search rows open details; its `+` control still quick-adds one serving.
7. ~~Calendar has no retry on load error.~~ — **FIXED (Stage 13, 2026-11-20).** `/calendar` now shows an inline error with a `TRY AGAIN` action, a `‹ BACK` header action, and a `TODAY` action that reads the clock at press time; month changes keep the selection inside the visible month, and the month reloads on focus so activity dots stay current.
8. Home's water total is optimistically incremented and can diverge from the DB on failure.
9. `restoreBackup`'s `empty` mode still ignores custom exercises/foods/templates in its "journal already has data" check. The Settings UI now uses **replace** mode, where the check does not apply, so the practical impact is limited to direct data-layer callers.
10. `foods.name` has no UNIQUE constraint; duplicates are prevented only in the data layer (`assertFoodNameAvailable`, seeding `NOT EXISTS`).
11. `package.json` test script is Unix-only.
12. ~~`metro.config.js` is environment-specific and untracked.~~ — **IMPROVED (Stage 14).** It is now the stock Expo config and `node_modules` is a real project directory; the file is still untracked.
13. ~~No custom app icon/splash.~~ — **FIXED (Stage 16).** Launcher icon, adaptive icon and light/dark splash are generated from the existing logo and configured in `app.json`; the header logo is unchanged.
14. ~~No native Android project or installable artifact.~~ — **FIXED (Stage 16).** A signed standalone APK exists at `release/tq-shreds-0.1.0.apk`. Reminder delivery is still absent: `expo-notifications`, Android permission handling, scheduling and cancellation are not installed; adding the dependency requires explicit approval.

### LOW / INFORMATIONAL
15. `idx_workout_sets_exercise_id` is actually on `workout_exercise_id` (misleading name).
16. ~~`searchFoods` does not escape `%`/`_` in the query.~~ — **FIXED (Stage 7).** `escapeLikePattern` escapes `\`, `%`, `_` and the query uses `ESCAPE '\'`; covered by a test.
17. Home assumes a single active workout; calendar allocates `new Date()` per cell.
18. `createBackup` exports empty days; `getWaterTotalMl`/`getDailyWaterTotal` are redundant aliases.
19. Duplicate logo files: `Final_logo.png` and `assets/brand/tq-shreds-logo.png` are byte-identical and unused.
20. `.claude/settings.json` enables an unrelated plugin and is untracked.
21. Lint: 19 `@typescript-eslint/array-type` warnings.
22. ~~Home and Calendar captured "today" once at mount~~ — **FIXED (Stage 13, 2026-11-20).** Calendar `TODAY` and month changes read the clock at press time; Home re-reads the clock on every load/focus. Progress and Stats still capture `todayIso` at mount as a range anchor, so a screen left mounted across midnight keeps yesterday's range until it is reloaded.

### Stage 13 observations (informational)

- **Macro-target defaults disagree across screens until saved.** Settings and Nutrition Log show the built-in `2500 kcal / 150P / 250C / 80F`, while Home and Day Overview show `target not set` because `getMacroTargets` returns `null` until a target row exists. Pre-existing Stage 4/12 behavior; left unchanged in Stage 13 and documented in `docs/stages/STAGE_13.md`.
- **`LAST TIME` excludes same-day sessions by design.** `getLastWorkoutForExercise` filters `d.date < ?`, so a same-day completed session never appears as "last time" and a brand-new exercise can legitimately show `No previous session` after its first completion (covered by `workout.test.ts` test 117).
- **Empty meal rows persist in SQLite** after their last item is deleted. Day Overview now hides them (Stage 13) and Nutrition already treats the day as unlogged, but the rows are not deleted; no data-layer change was made.
- **Food Details returns with `router.replace('/nutrition')`.** Back from the returned log goes to Food Search, which remains in the stack. Pre-existing Stage 8 behavior; not changed.
- **Metro's `/mnt/c` watcher is unreliable** and can serve stale bundles after edits; restart Metro with `--clear` before device verification. This is an environment issue, not an app defect.

### Stage 14 observations (informational)

- **Backups are unencrypted JSON** and the 32-bit FNV-1a checksum detects truncation/edits but is not a cryptographic signature. Anyone with file access can read or forge a backup.
- **App-private backups do not survive uninstall.** Only a copy exported through the Storage Access Framework can outlive the app, and that depends on the chosen folder and platform behaviour. The Settings copy states this.
- **There is no automatic or scheduled backup.** The monthly policy is a visible `BACKUP DUE` reminder (`BACKUP_INTERVAL_DAYS = 30`), not a background job.
- **Restore is replace-only** (no merge mode). A `pre_restore` safety copy is written first and a failed restore rolls back to the existing journal.
- **No restore/backup automation on hardware** could be exercised: MIUI rejects `adb shell input`, so the physical Redmi run is limited to launch and Home rendering.
- **Notification delivery remains absent** (no `expo-notifications`); `POST_NOTIFICATION` is `ignore` and Settings never claims delivery.
- **Emulator memory (~448 MB PSS) includes Expo Go and Fast Refresh**, so it is an upper bound, not a release-build measurement. Release/Hermes startup time was not measured.
- **Progress and Stats still anchor `todayIso` at mount** (carried over from Stage 13); a screen left open across midnight keeps yesterday's range until reloaded.

### Stage 16 observations (informational)

- **One unreproduced native crash.** A single `SIGSEGV` (`SEGV_ACCERR`, GWP-ASan "invalid free") inside `libhermesvm.so` occurred about 3 s after a cold launch, while the UI had already stopped responding after selecting **System** appearance. It did not recur in 6+ launches, repeated Light/Dark/System switches, a live night-mode toggle, or an 18-tap stress pass, and the crash buffer stayed empty afterwards. Root cause unknown; not claimed fixed. This is why Stage 16 runtime stability is **PARTIAL**.
- **The release build has no network permission.** `INTERNET`, `SYSTEM_ALERT_WINDOW` and external-storage permissions are removed by `android/app/src/release/AndroidManifest.xml`; the About GitHub link therefore hands off to the browser app. Debug builds keep them for Metro.
- **Release signing material is local-only.** `signing/tq-shreds-release.jks` + `signing/keystore.properties` are gitignored and exist only on this machine (and the user's backup). Losing them prevents updating an existing installation.
- **`android/` is disposable.** It is prebuild-generated and gitignored; `expo prebuild --clean` deletes the signing block, the CMake object-path argument and the release manifest overlay, so they must be re-applied.
- **AAB/Play readiness is not claimed.** `bundleRelease` is documented but was not run; there is no Play Console account, listing, privacy policy, data-safety declaration or Play App Signing enrolment.
- **Emulator performance is not hardware performance.** Release-build numbers (cold start 628–2180 ms, hot 160 ms, 3.52 % janky frames, PSS ≈ 96.9 MB) come from a software-rendered x86_64 AVD.
- **Pre-existing copy inconsistency remains:** Day Overview shows macro "target not set" while Nutrition applies the 2500/150/250/80 defaults; Settings labels those defaults as current.
- **Cosmetic:** on Progress the header logo sits very close to the `< BACK` control.

---

## 12. Documentation Gaps

- Stages 4–16 have persisted completion reports (`docs/stages/STAGE_4.md`–`STAGE_16.md`) plus `docs/stages/UI_POLISH_AUDIT.md`; Stages 0–3 have no completion or verification reports, and there are no device-run logs. The Stage 12, 13, 14 and 16 reports are explicitly limited to emulator evidence (Stage 14 adds partial physical-device evidence; Stage 16 has none).
- No detailed Stage 4 implementation specification in the repo (historical note mentions one; it is not present).
- `docs/DATA_MODEL.md` is a suggestion list, not an as-built schema; it lists `goals` and `notification_preferences`, which do not exist.
- No README instructions for the WSL setup, the nvm PATH requirement, or the Unix-only test script.
- No documented manual verification procedure or acceptance-criteria checklist.
- No ADR for the testing approach (`node:sqlite` in-memory/file adapter) or the backup format version/checksum (ADR 0003 covers policy only). The Stage 14 report documents the implemented format but no ADR records it.
- ~~No release/build documentation (icon, splash, version code, EAS config).~~ — **FIXED (Stage 16).** `docs/RELEASE_GUIDE.md`, `docs/INSTALLATION_GUIDE.md` and `docs/USER_GUIDE.md` cover build, signing, versioning, AAB, installation, updating and usage. There is still no EAS configuration because the build is local Gradle.

---

## 13. Current Project State & Next Authorized Stage

- **Latest verified stage:** Stage 16 (Release Audit & Standalone Production Build) — **PASS on the emulator** for the audit, signed APK, clean install, standalone launch, feature sweep, data safety, offline operation and measured performance (2026-11-29); runtime stability is **PARTIAL** (one unreproduced Hermes `SIGSEGV`), physical hardware is **NOT TESTED**, and notification delivery remains outstanding.
- **Latest release artefact:** `release/tq-shreds-0.1.1.apk` (post-Stage 16 compliance release, 2026-12-01) — version 0.1.1 / code 2, 99,686,008 bytes, SHA-256 `9353B1636EFA2898F6F3DA2053C3044872EC807997918DC2A37A34D1B6D3A9B5`, APK Signature Scheme v2, one signer `CN=TQ Shreds`. Built from the frozen Stage 16 sources; adds licensing, original branding and offline notices only. Not committed, pushed or published. Evidence: `docs/POST_STAGE_16_RELEASE.md`.
- **Stage 16 evidence:** `docs/stages/STAGE_16.md`, plus `docs/RELEASE_GUIDE.md`, `docs/INSTALLATION_GUIDE.md` and `docs/USER_GUIDE.md`. Stage 16 is frozen and must not be modified except for a genuine regression or a required compatibility fix.
- **Current active stage:** none. Stage 16 is frozen. The planned roadmap (0–16) is complete.
- **Next authorized stage:** none. There is no Stage 17; await explicit user instruction.
- **Working tree:** all Stage 2–16 work is uncommitted and at risk (`HEAD` is still `2f2fe9f`). `package.json`/`package-lock.json` include the approved Stage 14, 15 and 16 dependencies. Pre-existing `.agents/skills/` changes are unrelated and untouched.
- **Blockers:** physical-device interaction could not be automated (MIUI `INJECT_EVENTS` restriction) and no physical device was connected in Stage 16; no notification dependency or delivery pipeline; one unexplained native crash in the release build. Performance, offline, backup/restore, database-integrity, integration, branding and release-build gaps are closed.
- **What must not be changed:** SQLite as the store; local-first/no-backend architecture; frozen Stage 2–16 files unless a compatibility issue requires it; stage gate order; no `@ts-ignore`/broad `any`; no auto-commit; no new dependencies without approval; no new stage without authorization; never commit `signing/`, `release/`, `android/` or the keystore.

---

## 14. Update Policy

This document must be updated when any of the following changes:

- Application architecture, routing, or data flow.
- Database schema, schema version, tables, indexes, or migrations.
- Stage status (implementation, verification, freeze).
- Development environment, commands, ADB/emulator setup, or dependency versions.
- Known high-priority bugs or blockers.

Update the **Inspection date** and add a short change note at the top when revising. Keep the [VERIFIED] / [HISTORICAL] / [PLANNED] legend accurate. Never mark a stage PASS without runtime evidence where the stage produces runnable mobile behavior.

---

*Generated from repository inspection on 2026-11-18 and maintained through the Stage 16 freeze on 2026-11-29.*
