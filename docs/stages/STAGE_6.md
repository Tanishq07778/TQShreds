# Stage 6 — Exercise History: Completion Report

> **Status:** PASS — emulator-verified and frozen.
> **Authority:** This is the authoritative Stage 6 completion evidence, produced on 2026-11-13. It is referenced by `docs/PROJECT_CONTEXT.md`. Do not extend it with unverified claims.

## Stage information

- **Stage:** 6 — Exercise History
- **Date:** 2026-11-13
- **Branch:** `repo/github-setup`
- **HEAD:** `2f2fe9f`
- **Commit created:** No
- **Schema change:** None (`DATABASE_VERSION` remains 3; no migration added)
- **Dependency changes:** None (`package-lock.json` unmodified)
- **Status:** PASS — emulator-verified and frozen.

## Files created

- `src/app/exercise-history.tsx` — Exercise History route (`/exercise-history?exerciseId=`). Serves both the exercise selector (no/invalid param) and the per-exercise history view.
- `tests/exercise-history.test.ts` — 11 Stage 6 data-layer tests.

## Files modified

- `src/lib/data/workouts.ts` — added history types and three history query functions (below). The pre-existing `getExerciseHistory` was left unchanged.
- `src/lib/format.ts` — added `formatCompactIsoDate` and `formatVolumeKg`.
- `src/app/workout.tsx` — per-exercise `HISTORY ›` action on each logger exercise card, plus an `EXERCISE HISTORY ›` entry in the start panel so history is reachable when no session is active.
- `docs/PROJECT_CONTEXT.md` — routes, stage status, verification results, current state.
- `docs/stages/STAGE_6.md` — this report.

Generated, gitignored: `.expo/types/router.d.ts` (typed route regenerated for `/exercise-history`). `src/lib/data/index.ts` already re-exports `./workouts`, `./exercises`, and `./validation`, so no change was needed.

**Frozen stages:** no file belonging to Stages 1–5 was modified except `src/app/workout.tsx` (Stage 5), which received only the two additive history entry points and their styles. No Home, Calendar, Day Overview, or picker behaviour was changed.

## Existing data-layer functions reused

- `getExercises`, `getExerciseById` — exercise catalogue and validation.
- `getOrCreateDay`, `startWorkoutForDay`, `addExerciseToWorkout`, `addWorkoutSet`, `completeWorkout` — used by tests to seed realistic persisted sessions.
- `calculateWorkoutVolume` — completed-set volume policy (`weight × reps`, `completed = 1` only), reused for per-session volume in the UI. No duplicate volume maths was written in the component.
- `formatWorkoutSet`, `formatDuration`, `formatDistance`, `formatIsoDate` — set and date presentation.
- `assertPositiveInteger`, `ValidationError` — parameter validation.

`getExerciseHistory` was inspected and **not reused**: it returns a flat set list with `workout_id` repeated per row and no guaranteed grouping, which would require re-deriving sessions in the component. It remains exported and its existing test (`tests/data.test.ts`) still passes. `getWorkoutVolume` is workout-wide, so it cannot produce per-exercise volume.

## New / changed data-layer functions

- **New** `getExerciseHistorySessions(db, exerciseId, limit = 50)` — returns `ExerciseHistorySession[]`, newest first. A CTE selects completed workouts (`w.completed_at IS NOT NULL`) that contain the exercise and at least one logged set (`EXISTS` on `workout_sets`), ordered by `days.date DESC, completed_at DESC, id DESC` and bounded by `limit`; the outer query then joins the same exercise's sets for exactly those workouts and orders sets by `set_number, id`. Rows are grouped into sessions in the data layer, so components never infer workout boundaries.
- **New** `getExerciseHistoryTotals(db, exerciseId)` — one aggregate row: `COUNT(DISTINCT w.id)` sessions, completed-set count, all-time completed volume (`SUM(weight × reps)` where `completed = 1`), and `MAX(days.date)`. Returns zeroed values and `last_completed_date: null` for an exercise with no history.
- **New** `getExerciseHistorySummaries(db)` — per-exercise `session_count` and `last_completed_date` for exercises with at least one logged set, used to annotate the selector in one query instead of N per-row queries.
- **New** `formatCompactIsoDate(isoDate)` — `Nov 12, 2026`, falling back to the raw string when unparseable.
- **New** `formatVolumeKg(volume)` — grouped thousands with a single trimmed decimal (`1,840 kg`, `12,345.5 kg`, `0 kg`).

All queries are parameterized. Active sessions are excluded from both sessions and totals. Pending sets are returned for display but never contribute to volume or completed-set counts.

## Stage 6 functionality

- **Entry points:** `HISTORY ›` on every exercise card in the workout logger (active session), and `EXERCISE HISTORY ›` in the logger start panel (no active session). History is therefore reachable without navigating unrelated screens.
- **Selector:** full local library (62 seeded exercises) grouped by existing category, name search with clear action, per-row `N SESSIONS · LAST DATE` hint or `NO SESSIONS YET`, empty-search state, library error + retry.
- **Exercise overview:** name, category, session count, all-time completed volume (`TOTAL VOLUME`, strength) or `DONE SETS` (cardio), last session date.
- **Session history:** newest first, `LATEST` tag on the most recent session, workout title where set, per-session volume for strength and set count for cardio, and per-set rows `# · weight × reps` or `duration · distance` with `DONE` / `PENDING`.
- **Exercise switching:** `CHANGE EXERCISE` returns to the selector; selecting updates the `exerciseId` param via `router.setParams`, and the selector's `‹ BACK` returns to the current exercise's history rather than exiting.
- **States:** loading, load error + retry, `EXERCISE NOT FOUND` for both malformed and unknown IDs (with recovery to the selector), `NO SESSIONS YET` empty state, and no misleading zero stats — the stats strip is hidden entirely when an exercise has zero sessions.
- **Out of scope, deliberately absent:** charts, PR detection/highlighting, global state, caching library, pagination beyond a bounded query limit, workout editing.

## Automated verification

| Check | Result |
|---|---|
| TypeScript (`npm run typecheck`) | PASS (exit 0) |
| Tests (`npm test`) | 39/39 PASS (11 new Stage 6 tests) |
| Lint (`npm run lint`) | 0 errors, 19 pre-existing warnings (all `@typescript-eslint/array-type`; no new warnings) |
| Android export (`npx expo export --platform android`) | PASS (Hermes bundle `entry-047c2c06a018cf78af3a5fa493ce44d5.hbc`, 3.9 MB) |
| Dependency changes | None |
| Lockfile changes | None |

### Stage 6 test cases (`tests/exercise-history.test.ts`)

1. Exercise with no history returns empty sessions, zeroed totals, and no summaries.
2. One completed session returns its sets, correct set numbering, formatted set text, session/set counts, volume, and last date.
3. Sessions are returned newest first with correct date and title association; totals aggregate every session.
4. History is filtered per exercise and volumes are never mixed between exercises.
5. Pending sets stay visible but are excluded from completed-set counts and volume.
6. Deleting a set removes it from history and renumbers the remaining sets; volume recalculates.
7. Cardio history keeps duration and distance, formats as `20 min · 3 km`, and reports no strength volume.
8. Active (incomplete) sessions are excluded until the workout is completed.
9. Two workouts on the same day stay separate sessions; the session limit keeps the newest.
10. Invalid exercise IDs and out-of-range limits are rejected.
11. `formatVolumeKg` groups thousands and trims decimals.

Tests run against the existing in-memory `node:sqlite` adapter (`tests/sqlite-test-db.ts`) and seed data through the real Stage 5 write path, so they do not touch the user database.

## Android runtime verification

**Device:**

- Pixel 6 emulator (`emulator-5554`), AVD `Pixel_6_2`.
- Android 14 / API 34.
- Expo Go 58.0.5.
- Metro running from WSL; app driven with `adb shell input` and inspected with `uiautomator dump`.

**Verified:**

- Logger start panel shows `EXERCISE HISTORY ›`; tapping it opens `TRAINING ARCHIVE / Choose a movement` with the grouped library and `NO SESSIONS YET` hints.
- Search `bench` returns `Close-Grip Bench Press`, `Bench Press` (`2 SESSIONS · NOV 12, 2026`), and `Decline Bench Press`.
- Selecting `Bench Press` shows `CHEST`, `2 SESSIONS`, `TOTAL VOLUME 1,840 kg`, `LAST Nov 12, 2026`, and sessions newest first with `LATEST` on the first; session volumes `720 kg` and `1,120 kg` sum to the 1,840 kg total; a `PENDING` set is displayed and excluded from volume.
- `CHANGE EXERCISE` → search `running` → `Running` shows `CARDIO`, `DONE SETS`, and `20 min · 3 km` with `DONE`; no strength volume is shown.
- `Deadlift` (no history) shows `0 SESSIONS`, the intentional `NO SESSIONS YET` copy, and `CHOOSE ANOTHER EXERCISE`; the stats strip is absent (no misleading zeros).
- Selector `‹ BACK` after `CHANGE EXERCISE` returns to the current exercise's history, preserving context.
- With an active session, the per-exercise `HISTORY ›` action on the `Bench Press` card opens the same correct history; `‹ BACK` returns to the logger.
- Deep link `?exerciseId=abc` → `EXERCISE NOT FOUND` / "That exercise link is not valid." with recovery to the selector.
- Deep link `?exerciseId=999999` → `EXERCISE NOT FOUND` / "This exercise is not in the local library." with selector and back actions.
- Navigated away and back repeatedly; history reloaded from SQLite with identical values (focus-based refresh).
- Force-stopped and relaunched Expo Go; Home reported `2 workouts completed today` and history values were unchanged, confirming persistence.
- A Nov 13 workout containing `Bench Press` but **no sets** does not appear in Bench history — matching the "at least one logged set" rule.

**Regression:**

- Stage 5 logger: start session, add exercise via picker, complete workout with confirmation — all unchanged. Exercise removal and completion dialog still behave correctly.
- Stage 4 Day Overview: `2 SESSIONS`, `COMPLETED` chips, and `OPEN WORKOUT LOGGER` render correctly after the new sessions.
- Stage 2 Home: nutrition/water/bodyweight/note/workout-status sections and logger entry unchanged; `2 workouts completed today` updated correctly.
- Stage 3 Calendar: unchanged; not re-exercised beyond normal navigation in this pass.

**Not verified:**

- Physical Redmi Note 11 SE.
- Screen-reader behavior and accessibility traversal.
- Pixel-level visual fidelity (inspected structurally via UI hierarchy, not as images).
- Performance profiling on a large history (queries are bounded and indexed by existing keys, but no large-dataset benchmark was run).

**Verification-data caveat:**

The emulator's Expo Go database contains verification workout data (Nov 12: Bench/Running/Squat sessions; Nov 13: two completed sessions, one with no sets). This is emulator-only test data, not repository fixtures or production defaults.

## Remaining limitations

- No UI-level automated tests; Stage 6 UI coverage is runtime/manual only.
- History is capped at the 50 most recent completed sessions per exercise; there is no "load more" affordance yet.
- Volume is only defined for strength sets that have both weight and reps; cardio contributes zero by design.
- `getExerciseHistory` (flat, ungrouped) remains in the data layer for compatibility; new UI uses the grouped functions.
- No PR detection, charting, or per-exercise trend lines (explicitly out of scope).

## Environment cleanup

- Metro stopped.
- Emulator shut down.
- ADB devices list empty.
- Temporary UI-driving scripts remained outside the repository.

## Freeze declaration

Stage 6 is complete and frozen.

No schema migration, dependency change, or commit was made. Stage 7 has not been started or authorized.
