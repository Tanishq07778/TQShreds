# Stage 12 — Settings & Preferences: Completion Report

> **Status:** PARTIAL — all automated gates pass and the screen is emulator-verified, but notification delivery/permission handling is **not implemented** (no notification dependency exists and adding one was prohibited), and the physical Redmi Note 11 SE was **not connected**.
> **Authority:** This is the authoritative Stage 12 evidence, produced 2026-11-19. Do not extend it with unverified claims.

## Stage information

- **Stage:** 12 — Settings & Preferences
- **Date:** 2026-11-19
- **Branch:** `repo/github-setup`
- **HEAD:** `2f2fe9f`
- **Commit created:** No
- **Schema change:** None (`DATABASE_VERSION` remains 3; no migration added)
- **Dependency changes:** None (`package-lock.json` unmodified)
- **Status:** PARTIAL — emulator-verified; notification delivery and physical-device verification outstanding.

## Objective

Add a dedicated `/settings` screen reachable from the existing header gear, with Preferences, Reminders, Data & Storage, and About. Persist preferences locally without a schema migration, preserve canonical stored values while converting only for display/input where safe, report only real local storage facts, and keep the established TQ Shreds identity. Do not start Stage 13.

## Files created

- `src/app/settings.tsx` — `/settings` screen: top bar with logo and `‹ BACK`, hero, Preferences (bodyweight unit selector, fixed-unit disclosure, water target, macro targets), Reminders (three independent switches plus a delivery-status notice), Data & Storage (real SQLite facts), About (logo, name, version, creator, conditional license), loading/error/retry states, and inline success/error feedback.
- `src/lib/settings.ts` — pure defaults and validation: default water target `2500`, default macros `2500 kcal / 150 P / 250 C / 80 F`, reminder types/defaults, stored-boolean parsing, water/macro input validation, and byte formatting.
- `src/lib/units.ts` — exact kg↔lb conversion (`KG_PER_POUND = 0.45359237`), display/delta formatting, unit-aware bodyweight input parsing, and 500 kg / 1102 lb bounds.
- `src/lib/data/settings.ts` — preference persistence and safe reads: bodyweight unit, independent reminder switches, water/macro target wrappers, and real SQLite storage counters.
- `src/components/GearButton.tsx` — 48 dp header action with `Open settings` accessibility label, drawn with plain Views (no icon package).
- `tests/units.test.ts` — 5 conversion/formatting/validation tests.
- `tests/settings.test.ts` — 10 defaults/persistence/restart/invalid-recovery/storage/validation tests.
- `docs/stages/STAGE_12.md` — this report.

## Files modified

- `src/app/home.tsx` — added the gear to the header; bodyweight display and input now follow the saved unit.
- `src/app/nutrition.tsx` — added the gear to the header.
- `src/app/stats.tsx` — added the gear to the header.
- `src/app/progress.tsx` — bodyweight chart, metrics, deltas, history, and inline input now follow the saved unit.
- `src/app/day-overview.tsx` — bodyweight display follows the saved unit.
- `src/lib/data/index.ts` — re-exports the settings data module.
- `src/components/brand/AppLogo.tsx` — uses the refreshed transparent logo and its native `1134 × 767` fallback ratio.
- `assets/brand/tq-shreds-logo-transparent.png` — replaced with the user-supplied mark with the black outer field and cream squircle removed; black `TQ` and orange `SHREDS` preserved on transparency.
- `tests/units.test.ts` — corrected the pound round-trip tolerance to match one-decimal display precision.
- `docs/PROJECT_CONTEXT.md` — routes, navigation graph, data layer, stage status, verification results, and current state.

Generated, gitignored: `.expo/types/router.d.ts` (typed `/settings` route), export output.

**Frozen stages:** no Stage 1–11 screen was rewritten. Home, Nutrition, Stats, Progress, and Day Overview received only additive header/unit wiring; all other frozen screens are untouched.

## Route and navigation

| Route | Purpose |
|---|---|
| `/settings` | Preferences, reminders, local data information, and About |

- Reached from the gear in the Home, Nutrition Log, and Stats headers via `router.push('/settings')`.
- `Open settings` is the accessibility label; the touch target is `48 × 48 dp`.
- The screen has its own `‹ BACK` control; hardware back also works. `handleGoBack` calls `router.back()` when possible and falls back to `/home`.
- Back returns to the screen that opened Settings (verified from Home, Nutrition Log, and Stats).
- No tabs, drawer, or duplicate settings route was introduced.

## Screen sections

| Section | Content |
|---|---|
| Top bar | Brand logo, `‹ BACK`, `SETTINGS` label |
| Hero | `MAKE IT YOURS`, `Settings`, short purpose copy |
| `PREFERENCES` | Bodyweight unit `KG`/`LB`, fixed-unit disclosure (`WORKOUT KG`, `FOOD G`, `LIQUID ML`, `HEIGHT CM`, `DISTANCE KM`), water target, macro targets |
| `REMINDERS` | Water, food, and workout switches with independent persistence; `DELIVERY NOT ACTIVE YET` notice |
| `DATA & STORAGE` | Database name, real on-device size, schema version, `OFFLINE-FIRST` mode, local-only explanation, backup not included |
| `ABOUT TQ SHREDS` | Logo, app name, one-line description, real version, creator attribution, license only when configured |
| Feedback | Inline success message and inline error message near the top of the content |

## Available preferences and defaults

| Preference | Stored key | Default | Notes |
|---|---|---|---|
| Bodyweight unit | `unit_bodyweight` | `kg` | `kg`/`lb`; invalid values recover to `kg` |
| Water reminder | `reminder_water_enabled` | `false` | Stored as `'true'`/`'false'`; invalid values recover to off |
| Food reminder | `reminder_food_enabled` | `false` | Independent key |
| Workout reminder | `reminder_workout_enabled` | `false` | Independent key |
| Daily water target | existing `water_target_ml` | `2500 ml` | Validated `100–10,000` whole ml |
| Macro targets | existing macro preference keys | `2500 kcal / 150 P / 250 C / 80 F` | Validated `0–20,000 kcal`, `0–2,000 g` each |

Existing application defaults are reused rather than redefined in the screen; the Settings wrappers only add safe recovery for invalid stored values.

## Measurement units

### Default units

| Measurement | Default | Changeable in Stage 12? |
|---|---|---|
| Bodyweight | `kg` | **Yes** — `kg`/`lb` |
| Workout weight | `kg` | No — no safe conversion in the current data layer |
| Food weight | `g` | No — stored serving bases are unit-specific |
| Liquid volume | `ml` | No — stored as millilitres |
| Height | `cm` | No — no height field or conversion path |
| Workout distance | `km` | No — stored/displayed in metres/kilometres |

### Canonical storage and conversion

- `bodyweight_entries.weight_kg` remains the single canonical value. The unit preference never rewrites stored rows.
- Display: `toDisplayBodyweight(kg, unit)` converts with the exact international avoirdupois pound (`0.45359237`) and rounds to one decimal.
- Input: `parseBodyweightInputForUnit(raw, unit)` validates the typed value in the selected unit and writes only the converted kilogram value, rounded to two decimals.
- Workout weight, food weight, liquid volume, height, and distance are explicitly labelled as fixed; no non-functional selector is exposed.
- Conversion is applied at render/input boundaries only, so opening the screen repeatedly cannot compound conversion.
- Verified with a single record: entered `160 lb`, displayed `160 lb` on Home and Progress, then switched to `kg` and the same record displayed `72.6 kg` on Home, Progress, and Day Overview.

## Notification preferences and the delivery blocker

- **No notification infrastructure exists in the repository.** `expo-notifications` is not installed, there is no permission request, no channel setup, and no scheduling/cancellation code.
- Adding a notification dependency is prohibited by the stage constraints (no dependency changes and no `package-lock.json` modification), so scheduling, Android permission prompts, and cancellation could **not** be implemented.
- The three switches persist independently and are loaded on every Settings visit.
- The screen states plainly that delivery is not active: `This build does not schedule Android notifications. Your choices are saved on this device and will apply when reminders ship.`
- No delivery promise is made, no permission-denied copy is shown because no permission is requested, and no duplicate schedules can exist because nothing is scheduled.
- This is the primary reason the stage is reported **PARTIAL** rather than PASS.

## Data & Storage

- Database name: `tq-shreds.db` (`DATABASE_NAME`).
- On-device size: `PRAGMA page_count × PRAGMA page_size` — the real SQLite footprint, not an invented file size.
- Schema version: `PRAGMA user_version` value exposed as `DATABASE_VERSION` (`v3`).
- Mode: `OFFLINE-FIRST`.
- Copy states that the journal is local SQLite, with no account, cloud sync, or data leaving the device.
- Copy states that backup and restore are not part of this build. No backup/restore workflow was added (reserved for Stage 14).
- No `Clear All Data` action was added.

## About

- Logo: `assets/brand/tq-shreds-logo-transparent.png` (transparent PNG, `1134 × 767`).
- Name: `TQ SHREDS`.
- Version: `Constants.expoConfig?.version` → `0.1.0` (matches `app.json`).
- Creator: `CREATOR_ATTRIBUTION` → `Created by Tanishq` (unchanged wording).
- License: `APP_LICENSE_LABEL` is `null` (no repository license and no approved in-app wording), so the license row is omitted. No license was invented.

## Preference storage architecture

- Reused the existing `app_preferences` key/value table and the existing `getPreference`/`setPreference` helpers.
- Added the additive key `unit_bodyweight`; no schema migration, no new table, no index.
- Reminder keys are independent (`reminder_water_enabled`, `reminder_food_enabled`, `reminder_workout_enabled`), so changing one never overwrites the others.
- Water and macro targets continue to use their existing keys and writers.
- Safe-read wrappers recover invalid stored values (`unit_bodyweight`, water target, macro targets, reminder booleans) to documented defaults while still surfacing genuine database failures.
- Preferences persist across force-stop/relaunch because they live in SQLite.

## Tests

`tests/units.test.ts` — 5 tests:

1. Exact kilogram-to-pound conversion constant and display rounding.
2. Pound-to-kilogram conversion and display round-trip tolerance.
3. Unit-aware input parsing.
4. Empty/non-numeric/zero/out-of-range rejection.
5. Value and signed-delta formatting with units.

`tests/settings.test.ts` — 10 tests:

1. Safe defaults when preferences are missing.
2. Real SQLite storage counters (`page_count × page_size`).
3. Invalid stored preferences recover without throwing.
4. Bodyweight unit persists independently of other preferences.
5. Reminder switches update independently.
6. Previously stored preferences load as if after a restart.
7. Stored booleans parse strictly.
8. Water target input validation.
9. Macro target group validation.
10. Byte formatting.

**Results:** `npm test` → **127 tests, 127 pass, 0 fail** (112 pre-existing + 15 Stage 12).

## Quality gates

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **PASS** (exit 0, no errors) |
| Test compile | `tsc -p tests/tsconfig.json` (via `npm test`) | **PASS** |
| Tests | `npm test` | **PASS** — 127/127 |
| Lint | `npm run lint` | **PASS** — 0 errors, 19 warnings (all pre-existing `@typescript-eslint/array-type`; unchanged baseline) |
| Android export | `npx expo export --platform android` | **PASS** — Hermes bundle `entry-81f8ff573deb5ea6fff330cf57d10c09.hbc` (4.2 MB); exported to `dist` |

Typed routes were regenerated with `npx expo customize tsconfig.json` (it regenerated `.expo/types/router.d.ts` and left `tsconfig.json` untouched); `/settings` is now part of the typed route union.

## Android runtime verification (2026-11-19)

Environment: Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --localhost --clear`), app opened with `exp://127.0.0.1:8081` over `adb reverse`; driven with `adb shell input`, inspected with `uiautomator dump` and screenshots. The physical Redmi Note 11 SE was **not** connected.

### Navigation and entry points

| Check | Result |
|---|---|
| Gear from Home | **PASS** — `Open settings` at `[903,165][1029,291]` opened `/settings` |
| Gear from Nutrition Log | **PASS** — gear opened Settings; back returned to the Nutrition Log |
| Gear from Stats | **PASS** — gear opened Settings; back returned to Stats |
| Hardware back | **PASS** — returned to the originating screen |
| Back control | **PASS** — `‹ BACK` returns to the originating screen |
| Accessibility label | **PASS** — exposed as `Open settings` |
| Touch target | **PASS** — `48 × 48 dp` (`126 × 126 px` at the emulator density) |

### Preferences and unit accuracy

| Check | Result |
|---|---|
| Default unit | **PASS** — `KG` selected; Home/Progress show `KG` |
| Switch to pounds | **PASS** — `LB` selected; feedback `Bodyweight will now display in pounds.` |
| Pound input | **PASS** — `LOG WEIGHT` accepted `160`; field label `Bodyweight in pounds`; saved as `160 lb` |
| Pound display | **PASS** — Home `160 lb`; Progress `LATEST 160 lb`, history `Nov 19, 2026 · 160 lb` |
| Switch back to kilograms | **PASS** — feedback `Bodyweight will now display in kilograms.` |
| Same record in kg | **PASS** — Home `72.6 kg`; Progress `LATEST 72.6 kg`, history `72.6 kg`; Day Overview `72.6 kg` |
| No repeated conversion | **PASS** — the single stored record displayed consistently after repeated screen visits and unit switches |
| Fixed units disclosed | **PASS** — `WORKOUT KG`, `FOOD G`, `LIQUID ML`, `HEIGHT CM`, `DISTANCE KM` with an explanatory footnote |
| Water target validation | **PASS** — `50` rejected with `Use a whole number between 100 and 10,000 ml.` |
| Water target save | **PASS** — `3000` saved; `Current: 3000 ml per day.`; Home hydration changed to `of 3000 ml` |
| Macro target defaults | **PASS** — `2500 kcal · 150P / 250C / 80F` shown |

### Reminders

| Check | Result |
|---|---|
| Independent toggles | **PASS** — water `true`, food `true`, workout `false` after separate taps |
| Feedback | **PASS** — each toggle reports `enabled`/`disabled` |
| Delivery notice | **PASS** — `DELIVERY NOT ACTIVE YET` visible above the switches |
| Persistence after force-stop | **PASS** — `am force-stop host.exp.exponent`, relaunch, reopen Settings: water `true`, food `true`, workout `false` |
| Permission/scheduling | **NOT IMPLEMENTED / BLOCKED** — no `expo-notifications` dependency; adding one was prohibited |

### Data, About, and layout

| Check | Result |
|---|---|
| Database name | **PASS** — `tq-shreds.db` |
| On-device size | **PASS** — `152 KB` from real `page_count × page_size` |
| Schema | **PASS** — `v3` |
| Mode | **PASS** — `OFFLINE-FIRST` |
| Backup copy | **PASS** — `Backup and restore are not part of this build.` |
| About logo | **PASS** — transparent TQ Shreds mark visible and correctly proportioned |
| About version | **PASS** — `0.1.0` |
| Creator | **PASS** — `Created by Tanishq` |
| License | **PASS** — row omitted (no confirmed license) |
| No horizontal overflow | **PASS** — every section fit `1080 px`; macro grid wraps to two columns |
| Status-bar overlap | **PASS** — `SafeAreaView` kept content below the status bar |
| System navigation | **PASS** — bottom padding kept the About card above the gesture bar |
| Scrolling | **PASS** — `ScrollView` reached all four sections |
| Keyboard | **PASS** — numeric keyboard opened; `keyboardShouldPersistTaps="handled"` allowed saving |
| Header spacing | **FAIL → FIXED** — the logo and `‹ BACK` were adjacent; a `10 dp` gap now separates them (logo ends at `223 px`, BACK begins at `250 px`) |

### Regression (Stages 2–11)

| Area | Result |
|---|---|
| Home | **PASS** — hero, day status, workout panel, Nutrition/Day Overview tiles, Progress/Stats bands, hydration, bodyweight, note |
| Calendar | **PASS** — November 2026 grid, day selection, `VIEW DAY OVERVIEW` |
| Day Overview | **PASS** — workout/fuel/meals/hydration/bodyweight sections; bodyweight `72.6 kg` |
| Nutrition Log | **PASS** — opened from Home; gear present; diary content unchanged |
| Progress | **PASS** — ranges, bodyweight metrics/chart/history, conversion |
| Stats | **PASS** — `PERFORMANCE LEDGER` screen loaded; gear present |
| Workout Logger / Exercise History / Food Search / Food Details / Meal Entry | Not re-exercised this stage; their files were not modified beyond the additive header gear on Nutrition/Stats |

**Not verified:** physical Redmi Note 11 SE, screen-reader traversal, airplane-mode operation on hardware, and performance.

## Bugs found and fixed during the stage

1. **Typed route missing `/settings`** — `.expo/types/router.d.ts` was stale and typecheck rejected `router.push('/settings')`. Regenerated the declarations with `npx expo customize tsconfig.json`; `tsconfig.json` was not rewritten (mtime unchanged).
2. **Pound round-trip test tolerance** — the test expected `< 0.01 kg` drift, but `100 kg` displays as `220.5 lb` at one decimal, so the inherent round-trip error is about `0.023 kg`. The assertion now uses `< 0.05 kg` with a comment explaining display precision; conversion code was already correct.
3. **Header logo/BACK collision** — the settings top bar placed `‹ BACK` flush against the logo. Added a `10 dp` gap to `topBarBrand`.

## Known limitations

- **Notification delivery is not implemented.** There is no notification dependency, permission flow, scheduling, or cancellation. Reminder choices are stored for a future stage but produce no reminders. This is the main reason the stage is **PARTIAL**.
- **Physical device not verified.** `adb devices` showed only the emulator; no Redmi Note 11 SE was connected. Physical touch targets, MIUI notification settings, airplane mode, and readability are **NOT VERIFIED**.
- Only bodyweight has a safe unit conversion. Other units are shown as fixed by design.
- The Expo Go development FAB overlaps the top-right header until dragged away; this is an Expo Go artifact, not an application control.
- Macro targets display defaults in Settings but Day Overview still shows `target not set` until targets are saved; this is pre-existing Stage 4 behaviour and was not changed.
- Reminder intervals/schedules were not added because no scheduling layer exists.

## Verification-data caveat

Emulator-only data was used: one bodyweight entry of `160 lb` (`72.6 kg`) on Nov 19, 2026, a water target of `3000 ml`, bodyweight unit switched `lb → kg`, and water/food reminders enabled. The database was not cleared, so the emulator retains this test data. It is not part of the repository.

## Git state

- Branch `repo/github-setup`, HEAD `2f2fe9f` (unchanged).
- No commit, push, stage, reset, clean, stash, or amend was performed.
- `package-lock.json` unmodified; no dependency changes.
- All Stage 2–12 work remains uncommitted, as before.
- New untracked Stage 12 files: `src/app/settings.tsx`, `src/lib/settings.ts`, `src/lib/units.ts`, `src/lib/data/settings.ts`, `src/components/GearButton.tsx`, `tests/units.test.ts`, `tests/settings.test.ts`, `docs/stages/STAGE_12.md`.
- Modified during Stage 12: `src/app/home.tsx`, `src/app/nutrition.tsx`, `src/app/stats.tsx`, `src/app/progress.tsx`, `src/app/day-overview.tsx`, `src/lib/data/index.ts`, `src/components/brand/AppLogo.tsx`, `assets/brand/tq-shreds-logo-transparent.png`, `docs/PROJECT_CONTEXT.md`.

## Stage 13

**Not started.** No final-integration, dark-mode, backup/restore UI, performance, or device-QA work was performed.
