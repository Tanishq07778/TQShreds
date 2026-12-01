# Stage 7 — Food Search & Food Database: Completion Report

> **Status:** PASS — emulator-verified and frozen.
> **Authority:** This is the authoritative Stage 7 completion evidence, produced on 2026-11-14. It is referenced by `docs/PROJECT_CONTEXT.md`. Do not extend it with unverified claims.

## Stage information

- **Stage:** 7 — Food Search & Food Database
- **Date:** 2026-11-14
- **Branch:** `repo/github-setup`
- **HEAD:** `2f2fe9f`
- **Commit created:** No
- **Schema change:** None (`DATABASE_VERSION` remains 3; no migration added)
- **Dependency changes:** None (`package-lock.json` unmodified)
- **Status:** PASS — emulator-verified and frozen.

## Files created

- `src/lib/data/food-catalogue.ts` — typed built-in food dataset (129 entries), category list, category helpers.
- `src/app/food-search.tsx` — `/food-search` route: search, category browsing, recents, inline add-to-meal, and custom-food creation.
- `tests/food-search.test.ts` — 10 Stage 7 data-layer tests.
- `docs/stages/STAGE_7.md` — this report.

## Files modified

- `src/lib/data/nutrition.ts` — added `FoodWithCategory`, `escapeLikePattern`, relevance/escaping `searchFoods`, `getFoodLibrary`, `getFoodByName`, `assertFoodNameAvailable`, `withFoodCategory`, `seedBuiltInFoods`; `createCustomFood` now rejects duplicate names.
- `src/lib/database.ts` — calls `seedBuiltInFoods` on both initialization paths (schema-current and migration). Version unchanged.
- `src/lib/data/index.ts` — re-exports `food-catalogue`.
- `src/app/nutrition.tsx` — inline search/recent block replaced by a `FIND FOOD` entry to `/food-search`; focus-based refresh; corrected meal macro line via `calculateNutritionTotals`; typed `MealWithItems`. Meals, totals, targets and layout preserved.
- `tests/sqlite-test-db.ts` — optional filename for reopen/persistence tests.
- `docs/PROJECT_CONTEXT.md` — routes, schema/seed notes, stage status, verification results, current state.
- `docs/stages/STAGE_7.md` — this report.

Generated, gitignored: `.expo/types/router.d.ts` (typed route regenerated for `/food-search`).

**Frozen stages:** no Stage 1–6 file was rewritten. `src/app/nutrition.tsx` (out-of-order Stage 7–9 partial work, never frozen) received the minimal integration described above. No Home, Calendar, Day Overview, Workout, Exercise Picker, or Exercise History behaviour changed.

## Built-in food dataset

**Size:** 129 entries. A test enforces 100–150 entries and that every category is represented.

| Category | Entries |
|---|---|
| Grains & Staples | 20 |
| Pulses & Legumes | 15 |
| Dairy & Protein | 14 |
| Vegetables | 18 |
| Fruits | 14 |
| Nuts & Seeds | 10 |
| Meals | 22 |
| Other | 16 |
| **Total** | **129** |

Each entry carries `name`, `category`, `serving_basis`, calories, protein, carbs, fat, `confidence` (0–1), and a `notes` attribution string. Values are rounded to one decimal place.

**Source attribution (recorded per food in `notes`):**

- **USDA FoodData Central** — raw/cooked staples, vegetables, fruits, nuts, dairy, oils (e.g. white/brown rice raw and cooked, rolled oats, whole-wheat bread, cheddar).
- **ICMR-NIN Indian Food Composition Tables (IFCT) 2017** — Indian staples and pulses (e.g. poha, dalia, toor/moong/masoor/chana dal, rajma, paneer, idli).
- **Documented recipe estimates** — composite dishes (dal rice, rajma rice, chole, khichdi, paneer bhurji, vegetable pulao, besan chilla, sambar, vegetable curry). These are labelled as estimates with lower confidence; the `serving_basis` states the exact served portion.
- **Brand-dependent packaged foods** (whey protein) carry reduced confidence and a note that the label value varies by brand.

**Confidence distribution:** 72 entries at 0.95, 20 at 0.90 (direct reference-table values); the remaining 37 are 0.85 or lower (recipe estimates, cooked-from-dry derivations, brand-dependent items). No value is invented: every entry either maps to a published reference or is a documented recipe estimate.

### Serving-basis conventions

- Raw ingredients: `Per 100 g raw` (e.g. rice, dal, oats, flour).
- Cooked staples: `Per 100 g cooked` — never mixed with dry values.
- Single items: the item and its weight, e.g. `Per 1 medium (118 g)`, `Per 1 egg (50 g)`.
- Composite dishes: `Per 1 serving (N g)` with a recipe-estimate note.
- Beverages: `Per 1 cup (240 ml)` or `Per 1 tsp` where appropriate.

The UI renders the basis verbatim next to calories, so a user always sees whether a value is raw, cooked, per 100 g, or per serving.

## Seed implementation and duplicate safety

`seedBuiltInFoods(db)` in `src/lib/data/nutrition.ts`:

1. Counts existing `source_type = 'built_in'` rows; returns immediately when the count already meets the catalogue size (fast path on every launch).
2. Otherwise runs one `withTransactionAsync` block.
3. Each entry is inserted with `INSERT … SELECT … WHERE NOT EXISTS (SELECT 1 FROM foods WHERE source_type = 'built_in' AND LOWER(name) = LOWER(?))`.
4. Existing built-in rows are never updated, custom/AI rows are never touched, and a partially seeded database is repaired by inserting only the missing entries.

`src/lib/database.ts` calls it on both paths: the schema-current path (after `assertCurrentSchema` / exercise seeding) and the migration path (after `CREATE_SCHEMA_SQL` and `user_version = 3`). Existing installations therefore gain the catalogue without losing user data.

## Search and recent-food behaviour

- `searchFoods(db, query, limit = 20)` trims and lower-cases the query, returns `[]` for an empty query, escapes `\`, `%` and `_` with `ESCAPE '\'`, and matches `LOWER(name) LIKE '%query%'` (parameterized).
- Ordering: exact match → prefix match → contains; then provenance (built-in → custom → AI estimate); then name. A test asserts this ordering.
- The screen requests up to 50 results with a short debounce; clearing the field returns to browsing.
- `getFoodLibrary(db)` returns the whole catalogue ordered built-in first, then custom, then name — used for browsing and category counts.
- `getRecentFoods(db, 8)` is derived from real `meal_items → meals → days` history, grouped by food (no duplicates), ordered by most recent day, then meal order, then name. It is empty when there is no history, and the UI hides the section in that case.

## Custom-food functionality

- Form lives as a mode inside `/food-search` (`NEW FOOD`), with fields: name, serving basis, calories, protein, carbs, fat.
- Validation before insert: non-empty name, non-empty serving basis, all four numeric fields present, finite, and non-negative. Errors are shown inline in the app's voice (`Give the food a name.`, `Nutrition values cannot be negative.`, …).
- Duplicate names are rejected case-insensitively by `createCustomFood` → `assertFoodNameAvailable` (`A food with this name already exists`), which prevents shadowing a built-in.
- Saved rows use `source_type = 'custom'`, `confidence = NULL`, `notes = NULL`; the UI labels them `CUSTOM` and groups them under the `Custom` category.
- On success the form resets, the library refreshes, the view switches to `Custom`, and a confirmation message names the food.

## Data-layer functions reused or added

Reused unchanged: `getFoodById`, `getOrCreateMeal`, `getMealsForDay`, `getMealItems`, `addFoodToMeal`, `updateMealItemQuantity`, `deleteMealItem`, `calculateNutritionTotals`, `getDailyNutritionTotals`, `getMacroTargets`, `assertPositiveInteger`, `assertLimit`, `assertText`, `assertNonNegativeNumber`, `ValidationError`.

Added: `FoodWithCategory`, `escapeLikePattern`, `searchFoods` (relevance + escaping), `getFoodLibrary`, `getFoodByName`, `assertFoodNameAvailable`, `withFoodCategory`, `seedBuiltInFoods`; `createCustomFood` gained the duplicate guard.

No nutrition maths is duplicated in components: the food-search accordion displays stored per-serving values, and `nutrition.tsx` computes meal calories with `calculateNutritionTotals`.

## Stage 7 functionality

- **Entry:** Nutrition's `FIND FOOD` panel opens `/food-search`; `‹ BACK` returns to Nutrition, which refreshes on focus.
- **Browse:** header count (`N foods · built-in and custom · works offline`), category chips with counts, grouped list (Grains, Pulses, Dairy & Protein, Vegetables, Fruits, Nuts & Seeds, Meals, Other, Custom), recents row when history exists.
- **Results:** name, `BUILT-IN` / `CUSTOM` badge, serving basis with calories (`PER 100 G · 265 KCAL`), and `P n g · C n g · F n g`.
- **Search:** partial and case-insensitive, whitespace trimmed, clear action, no-results state with the query echoed.
- **Selection:** tapping a row expands it inline (accordion) showing the serving line, source note, meal chips (Breakfast/Lunch/Dinner/Snack), and a single `ADD TO <MEAL>` action that creates only the chosen meal and adds exactly 1 serving. This is deliberately not the Stage 8 quantity editor.
- **States:** loading, library error + retry, search error + retry, `NO MATCHES`, `CATALOGUE EMPTY`, empty-category state, empty recents (hidden), and add/save error messages.
- **Accessibility:** labels on back, browse, new food, search, clear, category chips, add, and meal chips; touch targets are 44–50 dp.
- **Out of scope, deliberately absent:** dedicated food-details page, quantity editor, macro recalculation UI, AI estimation, image recognition, external APIs, recipes/meal builder, global state.

## Automated verification

| Check | Result |
|---|---|
| TypeScript (`npm run typecheck`) | PASS (exit 0) |
| Tests (`npm test`) | 49/49 PASS (10 new Stage 7 tests) |
| Lint (`npm run lint`) | 0 errors, 19 pre-existing warnings (all `@typescript-eslint/array-type`; no new warnings) |
| Android export (`npx expo export --platform android`) | PASS (Hermes bundle `entry-74ee6306834696c00d7727f512a41647.hbc`, 4 MB) |
| Dependency changes | None |
| Lockfile changes | None |

### Stage 7 test cases (`tests/food-search.test.ts`)

1. Catalogue is well formed: 100–150 entries, unique non-empty names, valid categories, non-empty serving bases, finite non-negative macros and calories, confidence in range, source notes present, and every category represented.
2. Seeding inserts the catalogue; a second seed creates no duplicates.
3. Seeding preserves custom foods and meal history and repairs a single deleted built-in row without touching the rest.
4. Search is case-insensitive, partial, trimmed, and wildcard-safe (`%`, `_` treated literally).
5. Search orders exact, prefix and contains matches before provenance, then alphabetically.
6. Custom foods are validated and deduplicated: blank names, negative/NaN values and `built_in` source are rejected, zero macros are allowed, and saved rows are tagged `custom` with category `Custom`.
7. Custom foods and built-in seeding persist after closing and reopening the database file.
8. Recent foods come from meal history, newest first, without duplicates.
9. Library browsing and category filtering use the data layer (`getFoodLibrary`, `withFoodCategory`).
10. Nutrition totals, meal creation and meal items still work with built-in foods.

Tests run against the existing `node:sqlite` adapter and seed through the real data-layer write path, so they never touch the user database.

## Android runtime verification

**Device:**

- Pixel 6 emulator (`emulator-5554`), AVD `Pixel_6_2`.
- Android 14 / API 34.
- Expo Go 58.0.5.
- Metro running from WSL; app driven with `adb shell input` and inspected with `uiautomator dump` (structurally, not as images).

**Verified:**

- App launched to Home showing `Saturday, November 14, 2026`; Nutrition opened with `FIND FOOD` and targets 2000/150/200/70 kcal/g.
- Food library showed `130 foods` (129 built-in + 1 pre-existing custom) on an existing install, proving seeding ran on a non-empty database.
- Search `pan` and `PANEER` both returned `Paneer` first (exact/prefix ordering), with `PER 100 G · 265 KCAL` and `P 18.3 g · C 3.4 g · F 20.8 g`.
- Search `zzzz` showed the intentional `NO MATCHES` state; clearing restored recents and the grouped list.
- Category `GRAINS & STAPLES` filtered to its 20 foods; `DAIRY & PROTEIN` filtered to its 14 (first row `Cheese, cheddar`), with the header and counts updating.
- `NEW FOOD` with empty fields showed `Give the food a name.`; a duplicate name (`Paneer`) was rejected with `A food with this name already exists`.
- Saving `Stage7 test food` (Per 100 g, 265/18/3/20) produced `Stage7 test food saved to your foods.`, bumped the count to `131 foods`, and grouped it under `CUSTOM` with the `CUSTOM` badge and correct macros.
- Expanding `Paneer` showed the serving line (`1 × 100 g · 265 kcal`), the source note (`ICMR-NIN IFCT 2017, paneer.`), meal chips, and `ADD TO BREAKFAST`; adding produced `Paneer added to Breakfast.`
- Returning to Nutrition showed `Breakfast · Paneer: 1x Per 100 g`, `Cal: 265`, `P 18.3g · C 3.4g · F 20.8g`, and totals `265/2000`, `18.3/150`, `3.4/200`, `20.8/70` (13% / 12% / 2% / 30%).
- Home reflected `265 kcal` and `IN MOTION`; Day Overview showed the same fuel values and the `Breakfast` meal.
- Force-stop and relaunch: Home still showed `265 kcal`; `/food-search` showed `131 foods`, recents ordered `Paneer` (newest) then `Verification oats`, and the custom food remained under `CUSTOM`.

**Database evidence (pulled from `/data/data/host.exp.exponent/files/SQLite/tq-shreds.db` after relaunch):**

- `foods`: 129 `built_in`, 2 `custom` (pre-existing `Verification oats`, new `Stage7 test food`) — no duplicates.
- `meals`: original Nov 12 `Breakfast` plus new Nov 14 `Breakfast`.
- `meal_items`: original `1.5 × Verification oats` intact plus `1 × Paneer` (food id 41) on the new meal.
- `days` and all 5 pre-existing workouts unchanged; the Nov 12 meal item still resolves to `Verification oats`.
- Built-in rows use the documented serving bases (e.g. `White rice, raw` → `Per 100 g raw`, `White rice, cooked` → `Per 100 g cooked`).

**Regression:**

- Home (Stage 2): date, day status, workout panel, nutrition panel, `FUEL` totals, logger entry — unchanged; totals updated from the new meal.
- Calendar (Stage 3): month grid, activity legend, selected day and `VIEW DAY OVERVIEW` — unchanged.
- Day Overview (Stage 4): workout/fuel/meals sections and loading states — unchanged; new nutrition values render correctly.
- Workout Logger (Stage 5): start panel, title field, `EXERCISE HISTORY ›` entry — unchanged.
- Exercise History (Stage 6): `TRAINING ARCHIVE`, `61 EXERCISES`, grouped library with `NO SESSIONS YET` hints — unchanged.
- Existing custom food, meals, workouts and days survived seeding and relaunch.

**Not verified:**

- Physical Redmi Note 11 SE.
- Screen-reader behaviour and accessibility traversal (labels present, traversal not exercised).
- Pixel-level visual fidelity (inspected structurally via UI hierarchy).
- Search performance on a much larger custom library (129 built-ins + 2 customs is small; the query is indexed by name scan and bounded by `LIMIT`).
- Fresh-install first-launch seeding on a wiped device database (seeding was verified on an existing install and by tests; the emulator database was deliberately preserved).

**Verification-data caveat:**

The emulator database contains verification data (Nov 12–14 days, 5 workouts, `Verification oats`, `Stage7 test food`, one `Paneer` meal item). This is emulator-only test data, not repository fixtures or production defaults.

## Remaining limitations

- No UI-level automated tests; Stage 7 UI coverage is runtime/manual only.
- Categories are application-level metadata resolved by built-in food name (the schema has no category column). Renaming a built-in food in code would move it to `Other` until the mapping is updated.
- Custom foods are always categorized `Custom`; the schema cannot store a user-chosen category without a migration (not approved).
- `foods.name` still has no database-level UNIQUE constraint; duplicates are prevented in the data layer (`assertFoodNameAvailable`) and by seeding's `NOT EXISTS` guard.
- Built-in values are reference-table values or documented estimates; home-cooked variation is real and the confidence/notes fields communicate that.
- Add-to-meal is fixed at 1 serving; quantity editing remains Stage 8 scope.
- No food editing or deletion UI (data-layer functions exist from earlier work).
- No search highlighting of the matched substring.

## Environment cleanup

- Metro stopped.
- Emulator shut down.
- ADB server stopped / device list empty.
- Temporary UI-driving and DB-query scripts remained outside the repository.

## Freeze declaration

Stage 7 is complete and frozen.

No schema migration, dependency change, or commit was made. Stage 8 (Food Details / Macro Estimate) has not been started and remains unauthorized.
