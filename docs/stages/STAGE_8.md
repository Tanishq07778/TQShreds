# Stage 8 — Food Details & Macro Estimate: Completion Report

> **Status:** PASS — emulator-verified and frozen.
> **Authority:** This is the authoritative Stage 8 completion evidence, produced 2026-11-14 to 2026-11-15. It is referenced by `docs/PROJECT_CONTEXT.md`. Do not extend it with unverified claims.

## Stage information

- **Stage:** 8 — Food Details & Macro Estimate
- **Date:** 2026-11-14 (implementation) / 2026-11-15 (runtime verification)
- **Branch:** `repo/github-setup`
- **HEAD:** `2f2fe9f`
- **Commit created:** No
- **Schema change:** None (`DATABASE_VERSION` remains 3; no migration added)
- **Dependency changes:** None (`package-lock.json` unmodified)
- **Status:** PASS — emulator-verified and frozen.

## Objective

Connect Stage 7 food discovery to accurate quantity-based nutrition insertion: a dedicated food-details screen with identity/provenance, base nutrition, a unit-aware quantity editor, immediate proportional macro recalculation, meal selection, and a guarded add-to-meal that returns to the existing nutrition workflow.

## Files created

- `src/lib/data/food-serving.ts` — authoritative serving-basis interpretation, stepper steps, amount↔quantity conversion, quantity validation, and scaled-nutrition calculation.
- `src/app/food-details.tsx` — `/food-details?foodId=&dayId=` route.
- `tests/food-details.test.ts` — 14 Stage 8 data/domain tests.
- `docs/stages/STAGE_8.md` — this report.

## Files modified

- `src/lib/data/index.ts` — re-exports `./food-serving`.
- `src/app/food-search.tsx` — **minimal Stage 7 compatibility change**: a result row now opens Food Details; the pre-existing one-serving quick-add panel is preserved behind a dedicated `+` control (`foodRowWrap`, `quickAddButton`, `quickAddText`, `quickAddButtonActive`, `quickAddTextActive`; `foodRowSelected`/`chevronOpen` removed). Search, categories, recents, custom-food creation, and the quick-add behaviour are otherwise untouched.
- `docs/PROJECT_CONTEXT.md` — routes, data-layer notes, stage status, verification results, current state.

Generated, gitignored: `.expo/types/router.d.ts` (typed route regenerated for `/food-details`), `dist/`.

**Frozen stages:** no Stage 1–7 screen was rewritten beyond the Food Search row/quick-add change described above. No Home, Calendar, Day Overview, Workout, Exercise Picker, Exercise History, or Nutrition behaviour changed.

## Route and navigation

- Route: `/food-details?foodId=<id>&dayId=<id>` (`src/app/food-details.tsx`, default export).
- Entry point: Food Search result row → `router.navigate({ pathname: '/food-details', params: { foodId, dayId } })`. `dayId` is the day resolved by Food Search (`getTodayDayId`); it is omitted if unresolved, which surfaces the `DAY NOT SELECTED` state.
- After a successful add: success message is shown for `AUTO_RETURN_DELAY_MS = 1200`, then
  - `router.replace('/nutrition')` when the target day is the latest day (the normal path from Food Search), otherwise
  - `router.back()` (falling back to `/food-search` when there is no history).
- Back control: `router.back()`, falling back to `/food-search`.
- The screen refreshes its load with `useFocusEffect` (same pattern as Food Search) so totals are re-read when it regains focus.

## Screen states

| State | Trigger | UI |
|---|---|---|
| `loading` | initial load | spinner + "Opening food details" |
| `error` | DB read failure | "DETAILS UNAVAILABLE", message, `TRY AGAIN`, `BACK` |
| `invalid-food` | `foodId` missing / not a positive integer | "FOOD NOT FOUND" / "That food link is not valid." |
| `food-not-found` | id resolves to no row | "FOOD NOT FOUND" / "This food is not in the local library…" |
| `day-missing` | `dayId` absent | "DAY NOT SELECTED" / "Open the food from your journal…" |
| `day-not-found` | `dayId` resolves to no row | "DAY NOT FOUND" / "That journal day no longer exists." |
| `ready` | food + day loaded | full details screen |

## Quantity and unit interpretation

`parseServingBasis` derives an editable unit from the stored `foods.serving_basis` text. It never invents a conversion.

| Stored basis | Interpretation | Editor |
|---|---|---|
| `Per 100 g raw` / `Per 100 g cooked` / `Per 100 g dry` / `Per 30 g` | 100 g (etc.) | grams |
| `Per 250 ml` | 250 ml | millilitres |
| `Per 1 bowl (200 g)`, `Per 1 medium banana (118 g)`, `Per 1 cup (150 ml)` | parenthetical weight/volume; label keeps the container (`1 bowl`, `1 medium banana`, `1 cup`) | grams / millilitres |
| `50g`, `50 g`, `100 g cooked`, `250 ml` (custom-food free text) | the stated weight/volume | grams / millilitres |
| `Per 1 serving`, `Per portion`, `1 bowl`, `Per 1 cup`, empty | no declared weight → **1 serving** | servings |

The `Per ` prefix is optional because custom foods use free text. A container without a declared weight (`Per 1 cup`) deliberately stays in servings — no universal cup/piece weight is assumed.

Stepper increments (`getServingStep`):

- servings: `0.25`
- grams/ml, base amount ≥ 200 → `25`; ≥ 100 → `10`; ≥ 50 → `5`; ≥ 10 → `1`; otherwise `0.5`

Decrement floors at one step, so the quantity can never reach zero. Direct entry accepts any positive decimal; `RESET` restores exactly one base serving. The amount field formats up to four decimals (a local `formatAmount`) so quarter-servings survive a stepper round-trip (`formatNumber` would render `0.25` as `0.3`).

## Macro calculation formula

Single authoritative function: `calculateScaledNutrition(food, quantity)` in `src/lib/data/food-serving.ts`.

```
quantity   = enteredAmount / basis.amount      (amountToQuantity, rounded to 4 dp)
calories   = calories_per_serving × quantity
protein_g  = protein_g_per_serving × quantity
carbs_g    = carbs_g_per_serving   × quantity
fat_g      = fat_g_per_serving     × quantity
```

- Values are always computed from the **stored per-serving base values**, never from previously displayed values, so repeated edits cannot accumulate rounding drift.
- `calculateScaledNutrition` returns unrounded values; presentation rounds calories to whole numbers and macros to one decimal via `formatNumber`.
- No nutrition arithmetic exists in React components.
- `assertFoodQuantity` rejects `0`, negatives, `NaN`, and `Infinity` with `ValidationError` instead of clamping.

## Persistence model

Unchanged from Stage 7:

- `meal_items(meal_id, food_id, quantity REAL CHECK > 0)` stores `quantity` as a **multiple of the food's base serving**.
- No macro snapshot is written. Nutrition is derived at read time by joining `meal_items → foods` and summing `calculateNutritionTotals`.
- Meals are created on demand with `getOrCreateMeal(db, dayId, name, sortOrder)` using the existing `Breakfast/Lunch/Dinner/Snack` names and sort orders.
- Insertion uses `addFoodToMeal(db, mealId, foodId, quantity)`, which already validated `quantity > 0` and the food/meal references.
- Food rows are never written by this stage; built-in and custom records are read-only here.

**Database changes:** none. The existing schema already supported fractional quantities, so no migration was required and `DATABASE_VERSION` was not touched.

## Double-tap protection

- `isAdding` disables the add button and shows a spinner.
- A `useRef` lock (`addLock`) is checked and set before the first `await`, closing the window between tap and React state commit, so a fast double-tap cannot insert twice.
- After success, `pendingNavigation` keeps the action disabled until the screen leaves.

## Tests

`tests/food-details.test.ts` — 14 tests:

1. `parseServingBasis` interprets weights, volumes and containers.
2. `parseServingBasis` never invents a conversion (portion/serving/`Per 1 cup`/empty).
3. Custom-food serving bases honour explicitly stated weights (`50g`, `100 g cooked`, `250 ml`, `1 serving (50 g)`, `1 scoop (30 g)`).
4. Every one of the 129 built-in serving bases is interpretable.
5. Stepper increments scale sensibly with the base amount.
6. Gram and millilitre amounts convert to base servings.
7. Quantity conversions round-trip without inventing precision.
8. Invalid quantities are rejected instead of clamped (0, negative, `NaN`, `Infinity`).
9. Scaled nutrition uses one authoritative formula (base, 0.5, 2, 1.5, 0.1, 3.33, repeatability, invalid).
10. Fractional quantity persists and scales totals correctly (150 g → 1.5× → 300/15/45/7.5; meal and daily totals agree).
11. Adding a fractional quantity preserves existing foods and meal items (built-in/custom counts unchanged, existing item untouched).
12. Meal selection creates the chosen meal on the chosen day and nothing on another day.
13. Fractional meal items persist across a database reopen (file-backed DB, quantity `0.25`).
14. Zero quantity cannot be inserted through the data layer.

**Results:** `npm test` → **63 tests, 63 pass, 0 fail** (49 pre-existing + 14 Stage 8).

## Quality gates

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **PASS** (exit 0, no errors) |
| Test compile | `tsc -p tests/tsconfig.json` (via `npm test`) | **PASS** |
| Tests | `npm test` | **PASS** — 63/63 |
| Lint | `npm run lint` | **PASS** — 0 errors, 19 warnings (all pre-existing `@typescript-eslint/array-type`; unchanged baseline) |
| Android export | `npx expo export --platform android` | **PASS** — Hermes bundle `entry-2b036f7404bbc702316e95065dc5ce59.hbc` (4 MB), 1543 modules, 26 assets; `food-details` present in the bundle |

Lint findings fixed during the stage: one `react-hooks/set-state-in-effect` error (initial load moved to `useFocusEffect`, matching Food Search) and one `react-hooks/exhaustive-deps` warning (stale `food` guard in the quantity `useMemo`).

## Android runtime verification (2026-11-15)

Environment: Windows Android emulator AVD `Pixel_6_2` (Pixel 6 profile, Android 14 / API 34, x86_64), Expo Go `58.0.5`, Metro served from WSL (`npx expo start --port 8081 --offline`), app opened with `exp://<wsl-ip>:8081` and driven with `adb shell input`; screens inspected with `uiautomator dump` plus one screenshot of the success state.

### Built-in gram food — `Brown rice, cooked` (`Per 100 g cooked`)

| Check | Result |
|---|---|
| Identity | **PASS** — `GRAINS & STAPLES`, `BUILT-IN`, `SOURCE REFERENCE`, `SERVING BASIS PER 100 G COOKED`, `BASE SERVING 100 G COOKED` |
| Base nutrition | **PASS** — 123 kcal, P 2.7 g · C 25.6 g · F 1 g; provenance note `USDA FoodData Central, brown long-grain rice, cooked in water.` |
| Initial quantity | **PASS** — `100` with unit `G`, hint `1 × 100 g cooked` |
| Increment | **PASS** — `+` → `110` G, `1.1 ×`, 135 kcal / 3.0 g / 28.2 g / 1.1 g |
| Direct entry | **PASS** — typed `150` → `1.5 ×`, 185 kcal / 4.1 g / 38.4 g / 1.5 g |
| Invalid entry | **PASS** — typed `0` → `Amount must be a number greater than zero.` and the action is disabled |
| Reset | **PASS** — `RESET` → `100` G and base values |
| Add to meal | **PASS** — `ADD 100 G TO LUNCH` → auto-return to `NUTRITION LOG` |
| Totals | **PASS** — `Lunch · Brown rice, cooked: 1x Per 100 g cooked`, `Cal: 123`; totals `388/2000`, `21/150`, `29/200`, `21.8/70` |

### Custom food — `Verification oats` (stored basis `50g`)

| Check | Result |
|---|---|
| Identity/provenance | **PASS** — `CUSTOM`, `SOURCE USER ENTRY` (stored confidence `NULL`, no invented value) |
| Serving basis | **PASS** — `SERVING BASIS 50G`, `BASE SERVING 50 G`, editor in `g` (the parser honours the stated weight without a `Per ` prefix) |
| Scaling | **PASS** — `150` G → `3 × 50 g` → 570 kcal / 18 g / 96 g / 12 g |
| Add to meal | **PASS** — added to `Snack`; nutrition showed `Verification oats: 3x 50g`, `Cal: 570` |

### Millilitre food — `Milk, toned` (`Per 250 ml`)

| Check | Result |
|---|---|
| Identity/provenance | **PASS** — `DAIRY & PROTEIN`, `BUILT-IN`, `SOURCE ESTIMATE`, note `Typical Indian toned milk at 3% fat; brand-dependent.` |
| Serving basis | **PASS** — `PER 250 ML`, `BASE SERVING 250 ML`, editor unit `ML` |
| Stepper | **PASS** — `+` → `275` ml (`25` ml step), `1.1 ×`, 160 kcal |
| Add + feedback | **PASS** — `ADD 250 ML TO DINNER`; screenshot shows `Milk, toned added to Dinner.` and the action disabled (double-tap protection) |
| Fractional persistence | **PASS** — nutrition shows `Milk, toned: 1.1x Per 250 ml`, `Cal: 160` |

### Navigation, totals, and states

| Check | Result |
|---|---|
| Auto-return | **PASS** — after each add the app returned to `NUTRITION LOG` within ~1.2 s |
| Daily totals | **PASS** — after three adds: `Calories: 875 / 2000` (570 + 160 + 145), `Protein: 34.8 / 150`, meals listed under `Lunch`, `Dinner`, `Snack` |
| Unknown food id | **PASS** — `/food-details?foodId=999999&dayId=1` → `FOOD NOT FOUND` |
| Malformed food id | **PASS** — `/food-details?foodId=abc&dayId=1` → `FOOD NOT FOUND` / `That food link is not valid.` |
| Missing day id | **PASS** — `/food-details?foodId=999999` → `DAY NOT SELECTED` |
| Force-stop / relaunch | **PASS** — after `am force-stop` and relaunch, `/nutrition` still showed all three entries and `875 kcal` |

### Persistence evidence (pulled database)

`/data/data/host.exp.exponent/files/SQLite/tq-shreds.db` (+ `-wal`) pulled and queried read-only:

- `days` now includes `id 47 = 2026-11-15`.
- `meals` 4/5/6 = `Snack`, `Lunch`, `Dinner` on day 47.
- `meal_items` 4 = `Verification oats` × **3**, 5 = `Milk, toned` × **1.1**, 6 = `Milk, toned` × **1**.
- Pre-existing rows intact: `1.5 × Verification oats` (Nov 12), `1 × Paneer` and `1 × Brown rice, cooked` (Nov 14).
- `foods`: 129 built-in + 2 custom (unchanged); 5 pre-existing workouts unchanged.

> Note: the emulator uses WAL, so the main `.db` file alone does not contain recent writes. Pull `tq-shreds.db`, `-wal`, and `-shm` together when inspecting.

## Stage 2–7 regression

| Area | Result |
|---|---|
| Home (Stage 2) | **PASS** — date, day status, workout panel, nutrition panel, logger entry render normally |
| Calendar (Stage 3) | **PASS** — `TRAINING MONTH`, November 2026 grid, month controls |
| Day Overview (Stage 4) | **PASS** — Nov 14 snapshot intact: `1 SESSION`, `IN PROGRESS`, `388 kcal` |
| Workout Logger (Stage 5) | **PASS** — `/workout?dayId=29` resumes the existing active session; missing `dayId` still shows `WORKOUT UNAVAILABLE` |
| Exercise History (Stage 6) | **PASS** — `TRAINING ARCHIVE`, `61 EXERCISES`, grouped library |
| Food Search (Stage 7) | **PASS** — 131 foods, category chips/counts, recents, partial search, row → details, `+` quick-add |
| Custom-food form (Stage 7) | **PASS** — form opens with name, serving basis, and macro fields |
| Existing nutrition data | **PASS** — Nov 14 meals/totals preserved (`388 kcal`) |

## Known limitations

- Serving bases with a container but no declared weight (`Per 1 cup`, `1 bowl`, `Per portion`) stay in **servings**; no cup/piece/portion weight is assumed.
- Presentation rounds calories to whole numbers and macros to one decimal place; the stored `quantity` keeps 4 decimal places.
- After a successful add the screen always returns automatically after 1200 ms; there is no "keep editing" option.
- Recent-food cards in Food Search still quick-add one serving (Stage 7 behaviour); details open from the list rows.
- Quantity entry is a free-text decimal field; no spinner/wheel picker.
- No meal editing/deletion or food-diary management (Stage 9 scope).
- Physical hardware (Redmi Note 11 SE) not verified; screen-reader traversal and visual fidelity were not audited beyond structural inspection and one screenshot.

## Verification-data caveat

The emulator database now also contains a `2026-11-15` day with `Snack · Verification oats ×3`, `Lunch · Milk, toned ×1.1`, and `Dinner · Milk, toned ×1`, plus a `Brown rice, cooked ×1` item added to the Nov 14 lunch during verification. This is emulator-only test data, not part of the repository.

## Git state

- Branch `repo/github-setup`, HEAD `2f2fe9f` (unchanged).
- No commit, push, stage, reset, clean, stash, or amend was performed.
- `package-lock.json` unmodified; no dependency changes.
- New untracked file: `src/app/food-details.tsx`. All Stage 2–8 work remains uncommitted, as before.

## Stage 9

**Not started.** No Nutrition Log redesign, meal editing, diary management, planning, recipe builder, estimation, barcode, progress, stats, or settings work was performed.
