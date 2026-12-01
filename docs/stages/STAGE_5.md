# Stage 5 — Workout / Exercise Logger: Completion Report

> **Status:** PASS — emulator-verified and frozen.
> **Authority:** This is the authoritative Stage 5 completion evidence, produced on 2026-11-13. It is referenced by `docs/PROJECT_CONTEXT.md`. Do not extend it with unverified claims.

## Stage information

- **Stage:** 5 — Workout / Exercise Logger
- **Date:** 2026-11-13
- **Branch:** `repo/github-setup`
- **HEAD:** `2f2fe9f`
- **Commit created:** No
- **Schema change:** None (`DATABASE_VERSION` remains 3)
- **Status:** PASS — emulator-verified and frozen.

## Files created

- `src/app/workout.tsx` — workout logger route (`/workout?dayId=`).
- `src/app/exercise-picker.tsx` — exercise search/selection route (`/exercise-picker?workoutId=`).
- `tests/workout.test.ts` — 9 Stage 5 data-layer tests.

## Files modified

- `src/lib/data/workouts.ts` — lifecycle, ordering, and deletion support; duplicate guards.
- `src/app/home.tsx` — enabled logger entry point; focus refresh so returning from the logger reflects mutations.
- `src/app/day-overview.tsx` — logger/continue entry point for the selected day; focus refresh.
- `docs/PROJECT_CONTEXT.md` — routes, stage status, verification results.
- `docs/stages/STAGE_5.md` — this report.

Generated, gitignored: `.expo/types/router.d.ts` (typed routes regenerated for the two new routes). `src/lib/data/index.ts` already re-exported `./workouts`, so no change was needed.

## Data-layer functions reused

- `createWorkout`, `getWorkoutById`, `getActiveWorkoutForDay`, `getCompletedWorkoutsForDay`
- `addExerciseToWorkout`, `addWorkoutSet`, `updateWorkoutSet`, `completeWorkout`
- `getLastWorkoutForExercise`
- `getExercises`
- `getDayById`
- Validation helpers (`validateWorkoutSet`, `assertPositiveInteger`, `assertText`, `ValidationError`)
- Formatting helpers (`formatWorkoutSet`, `formatNumber`, `formatIsoDate`)

## New / changed data-layer functions

- **New** `startWorkoutForDay(db, dayId, title?)` — validates the day, reuses an existing active workout, otherwise creates one with `started_at` set. Returns `{ workoutId, created }`. This is the single lifecycle entry point, so rapid taps or re-entry cannot create duplicate active sessions.
- **New** `getNextExerciseSortOrder(db, workoutId)` — returns the next `sort_order` for appending an exercise.
- **New** `getNextSetNumber(db, workoutExerciseId)` — returns `MAX(set_number) + 1`.
- **New** `deleteWorkoutExercise(db, workoutExerciseId)` — deletes dependent sets explicitly inside a transaction, removes the exercise, then compacts the remaining `sort_order` values.
- **Changed** `addExerciseToWorkout` — rejects duplicate exercise additions to the same workout (established policy: one instance of an exercise per workout).
- **Changed** `deleteWorkoutSet` — renumbers the remaining sets so numbering stays contiguous.

## Stage 5 functionality

- Start a workout for a specific day (Home or Day Overview entry), with title input.
- Auto-resume of the active workout for that day; no duplicate active sessions.
- Exercise picker: full built-in library (62 seeded exercises), search by name, category labels, grouped browsing, empty search state.
- Duplicate-exercise prevention enforced in both the data layer and the picker UI (`ADDED` disabled).
- Strength sets: weight in kg and repetitions, with per-set completion.
- Cardio sets: duration in minutes (stored as seconds) and distance in km (stored as metres), rendered as `20 min · 3 km`.
- Add multiple exercises and multiple sets per exercise; sets default to completed and prefill from the latest set or last session.
- Edit set values inline; toggle DONE/PENDING; delete a set (remaining sets renumbered); remove an exercise (sets deleted, order compacted).
- Compact `LAST TIME` line per exercise, excluding the current day.
- Complete workout with a confirmation dialog; completion is idempotent and returns to the day's Day Overview.
- Loading, error/retry, missing-`dayId`, invalid-`workoutId`, and `DAY NOT FOUND` states.
- Rapid-tap protection via in-flight guards on all write actions; inline error text on failed writes.
- Focus-based refresh on Home and Day Overview so returned screens reflect mutations.
- No rest timer, no PR highlighting, no Exercise History, no templates UI.

## Automated verification

| Check | Result |
|---|---|
| TypeScript (`npm run typecheck`) | PASS |
| Tests (`npm test`) | 28/28 PASS (9 new Stage 5 tests) |
| Lint (`npm run lint`) | 0 errors, 19 pre-existing warnings (all `@typescript-eslint/array-type`) |
| Android export (`npx expo export --platform android`) | PASS (Hermes bundle 3.9 MB) |
| Dependency changes | None |
| Lockfile changes | None |

### Stage 5 test cases (`tests/workout.test.ts`)

1. `startWorkoutForDay` creates one active session and reuses it.
2. Workout completion is idempotent and keeps logged data.
3. Exercises preserve order and reject duplicate additions.
4. Strength sets validate, update, toggle, and renumber on delete.
5. Set validation rejects impossible values.
6. Cardio sets store duration and distance and format readably.
7. Deleting an exercise removes its sets and compacts ordering.
8. Workouts stay isolated by day and session.
9. Last-workout lookup ignores the current day and active sessions.

Tests run against an in-memory `node:sqlite` adapter (`tests/sqlite-test-db.ts`); they do not touch the user database.

## Android runtime verification

**Device:**

- Pixel 6 emulator (`emulator-5554`).
- Android 14 / API 34.
- Expo Go 58.0.5.
- Metro running from WSL; app driven with `adb shell input` and inspected with `uiautomator dump`.

**Verified:**

- Home logger entry opens the start panel; start creates one session; a repeated start reuses it.
- Exercise picker search for `bench`, `squat`, and `running` returns correct results.
- Strength exercise added (`Bench Press`, category `Chest`).
- Multiple sets logged (`60 kg × 10`, `65 kg × 8`), a set edited to `70 kg × 6`, a third set added (`75 kg × 4`).
- DONE ↔ PENDING toggled in both directions and persisted.
- Set 1 deleted; remaining sets renumbered to 1 and 2.
- Cardio exercise added (`Running`, `CARDIO`); set saved as `20 min · 3 km`.
- Navigated away and back; the active workout resumed with all exercises and sets.
- Workout completed via confirmation; Day Overview showed `COMPLETED` and every set.
- Force-stopped and relaunched Expo Go; Nov 12 data survived (2 sessions, all sets).
- Day Overview logger entry for Nov 12 opened the logger with the correct date; a `Squat 80 kg × 5` session was completed (3 sessions for the day).
- Duplicate picker guard: `Bench Press` displayed `ADDED` and was disabled.
- Regression: Home (nutrition, water, bodyweight, note, quick-add, logger entry), Calendar (month grid, selection, legend), Day Overview (nutrition/macros, meals, water, bodyweight, note) all render and behave correctly.

**Not verified:**

- Physical Redmi Note 11 SE.
- Screen-reader behavior.
- Pixel-level visual fidelity.
- Performance profiling.

**Important caveat:**

The emulator's Expo Go database contains verification workout, meal, and target data. This is emulator-only test data and must not be confused with repository fixtures or production defaults.

## Remaining limitations

- No UI-level automated tests; Stage 5 UI coverage is runtime/manual only.
- No workout timer, rest timer, PR detection, templates UI, or Exercise History (all out of scope for Stage 5).
- Workout title is optional and free text; no title suggestions.
- `LAST TIME` shows the most recent prior completed session only, not full history.

## Environment cleanup

- Metro stopped.
- Emulator shut down.
- ADB devices list empty.
- Temporary scripts remained outside the repository.

## Freeze declaration

Stage 5 is complete and frozen.

No Stage 6 implementation has been started or authorized.
