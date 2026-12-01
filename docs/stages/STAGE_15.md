# Stage 15 - Persistent Theme System & Navigation Drawer: Completion Report

> **Status:** PASS on the Android emulator for the theme system, the shared drawer, the local profile, the About screen and the removal of creator attribution. Physical Redmi Note 11 SE verification was **not performed** this stage. No Stage 16 work was started, backup/restore was not rewritten, no schema changed, and nothing was committed.
> **Authority:** This is the authoritative Stage 15 evidence, produced 2026-11-27 → 2026-11-28. Do not extend it with unverified claims.

## Stage information

- **Stage:** 15 - Persistent Light/Dark/System theme, plus the supplemental left navigation drawer (treated as an extension of Stage 15, not a new stage)
- **Dates:** 2026-11-27 → 2026-11-28
- **Branch:** `repo/github-setup`
- **HEAD:** `2f2fe9f`
- **Commit created:** No
- **Schema change:** None (`DATABASE_VERSION` remains 3; both `theme_mode` and `display_name` reuse the existing `app_preferences` key/value table)
- **Dependency changes:** `expo-navigation-bar ~58.0.4` (approved before installation, used only for Android system-bar icon contrast). `app.json` gained `userInterfaceStyle: "automatic"` (configuration only, no dependency).
- **Status:** PASS (emulator-verified); physical device not verified.

## Objective

Replace the single hard-coded palette with a real light/dark theme that persists and follows Android without restarting, then add the requested left drawer: profile header, main navigation, measurement units, appearance, backup entry, About page, and removal of the creator line from every page. Verify, document, freeze, and stop.

## Files created

- `src/constants/theme.ts` - semantic `ThemeColors` contract, `LIGHT_COLORS` / `DARK_COLORS`, `THEME_MODES`, `resolveThemeMode`, `getThemeColors`, and a `contrastRatio` helper.
- `src/lib/theme.tsx` - `ThemeProvider`, `useTheme`, `useThemeStyles`; loads `theme_mode`, follows `useColorScheme()` while the app is open, and persists changes.
- `src/lib/drawer-state.ts` - pure drawer reducer, the six destinations, and `isDestinationActive`.
- `src/lib/drawer.tsx` - `DrawerProvider` / `DrawerHost` / drawer content: animated slide, backdrop, Android Back handling, safe areas, profile card, navigation and preference entries.
- `src/lib/profile.ts` - display-name parsing/validation, default, corruption recovery, persistence, avatar initials.
- `src/components/DrawerButton.tsx` - hamburger trigger drawn with plain Views (the app still has no icon font).
- `src/app/about.tsx` - About TQ Shreds route.
- `assets/brand/tq-shreds-logo-dark.png` - dark-theme logo variant (neutral dark pixels recoloured white; the orange `SHREDS` artwork is untouched).
- `tests/theme.test.ts`, `tests/drawer.test.ts`, `tests/profile.test.ts`, `tests/about.test.ts` - 37 new tests.
- `docs/stages/STAGE_15.md` - this report.

## Files modified

- `src/app/_layout.tsx` - `ThemeProvider` + `DrawerProvider` around the stack, `DrawerHost` above it, theme-driven `StatusBar`, and `NavigationBar` icon style.
- `src/app/*.tsx` (21 screens and route files) - hard-coded `COLORS.*` replaced with `useThemeStyles(createStyles)` tokens; the same `DrawerButton` inserted into every header.
- `src/app/settings.tsx` - Appearance selector (Light/Dark/System), section scroll targets (`?section=units|appearance|backup`), creator row removed, version resolved from Expo config.
- `src/components/brand/AppLogo.tsx` - selects the light or dark logo from the active theme.
- `src/components/AppFooter.tsx` - creator attribution removed; renders only a confirmed license, so it currently renders nothing.
- `src/constants/app.ts` - creator constant deleted; About copy, GitHub URL, version/build resolvers, optional license label.
- `tests/ui-content.test.ts`, `tests/settings.test.ts`, `tests/tsconfig.json` - updated for the removed constant and the new theme tests.
- `app.json` - `userInterfaceStyle: "automatic"`.
- `package.json`, `package-lock.json` - `expo-navigation-bar ~58.0.4`.
- `docs/PROJECT_CONTEXT.md` - Stage 15 status, routes, source tree, git state.

## Theme system

### Token contract

Screens no longer name colours. `ThemeColors` carries semantic roles (`background`, `surface`, `surfaceRaised`, `surfaceAlt`, `text`, `textSecondary`, `textMuted`, `accent`, `onAccent`, `accentSoft`, `secondary`, `onSecondary`, `success*`, `warning*`, `error*`, `info*`, `inverseSurface`, `inverseText`, `inverseMuted`, `border`, `borderStrong`, `separator`, `inputBackground`, `inputBorder`, `placeholder`, `switchThumbOff`, `disabled*`, `buttonBackground`, `buttonText`, `shadow`, `scrim`, `statusBar`). `useThemeStyles(createStyles)` memoizes one `StyleSheet` per scheme, so a theme change re-creates styles instead of patching individual views.

### Palettes

- **Light** keeps the existing identity: `#F8EEDB` beige background, `#FBF3E4` cream surfaces, `#191816` ink, `#F47738` brand orange, cyan `#8AD9E5` secondary, warm borders.
- **Dark** is a deliberate design, not an inversion: `#121110` background, `#1B1917` / `#241F1B` surfaces, warm-white `#F6EEDF` text, warm-grey secondary text, `#FF8A4C` accent, and dark warm tints for `accentSoft` (`#3A2418`), success/warning/error/info surfaces. Borders (`#746857`, `#8A7E6C`) and the switch thumb remain visible against the dark surfaces.

### Persistence and following Android

`theme_mode` (`light` | `dark` | `system`) lives in the existing `app_preferences` table; corrupt or missing values recover to `system`. Selecting a mode applies immediately and then persists. In `system` mode `useColorScheme()` is subscribed while the app runs.

**Configuration finding:** on Android, `useColorScheme()` only reports the system appearance when the app config opts in. Without `userInterfaceStyle: "automatic"` the emulator was in night mode while the app stayed light (observed directly). Adding the key fixed it; toggling `cmd uimode night yes|no` with the app open switched the entire UI, status-bar icons and logo with no restart and no white flash.

### Contrast work

Every screen was converted to tokens, then audited with a contrast script and manual screenshots. Genuine issues were fixed by choosing the correct semantic token rather than changing the palette:

- Text on accent/orange buttons and selected chips now uses `colors.inverseText` or `colors.onAccent` (exercise history primary button, food search active mode chip, progress/stats selected range chip, settings active segment, workout save button).
- Home quick-add and settings success messages use `colors.onSecondary`.
- `exercise-picker` create-button plus uses `onAccent`.
- Light `onError` (`#FFF1EC`), light `inverseSurface` (`#332E29`), dark borders and switch thumb corrected.
- Three `ActivityIndicator`s use `onAccent` so they stay visible on orange.
- **Dark regression found in QA and fixed:** Home's cyan workout band used `colors.text`, which is cream in dark mode (about 1.6:1 on cyan). The band's label, status, title, copy and status mark now use `colors.onSecondary`, which is dark in both themes.

Two pre-existing brand-orange-on-cream labels on Home (`home.linkButtonLabel`, `home.statsLinkLabel`, 2.52:1) were **not** changed: they are the established Stage 6 accent treatment and changing them is a redesign, not a theme fix. They are documented rather than silently altered.

### Logo

`AppLogo` picks `tq-shreds-logo-transparent.png` (light) or `tq-shreds-logo-dark.png` (dark). The dark variant was produced by recolouring only neutral dark pixels (max channel < 110, channel spread < 50) to white; the orange artwork is pixel-identical. It is transparent and keeps the original geometry.

## Navigation drawer

- **Single instance:** `DrawerProvider` / `DrawerHost` are mounted once in `src/app/_layout.tsx`, above the router stack. No screen owns a drawer.
- **Trigger:** the same `DrawerButton` (`☰`, 44 × 44, `Open navigation menu`) is the first item in every screen's existing header. The logo stays where it was and the gear keeps its own settings action.
- **Behaviour:** slides in over a scrim, closes on backdrop tap, Android Back (`BackHandler`) and after any selection. Safe-area top and bottom padding are applied to the panel. Animation is 220 ms `Easing.out(Easing.cubic)` on the native driver and becomes instant when the OS reports reduced motion.
- **Current destination:** an accent bar plus a `CURRENT` tag and `accessibilityState.selected`; not colour alone.
- **Navigation:** Home, Calendar, Workout, Nutrition Log, Progress, Stats - all existing routes. Workout and Nutrition Log reuse the `dayId` already on screen, otherwise they resolve today; there are no placeholder routes.
- **App preferences:** Measurement Units, Appearance and Backup & Restore navigate to `/settings` with a `section` scroll target and a monotonic token so re-selecting an entry still scrolls; About TQ Shreds opens `/about`.
- **Profile:** logo, display name, initials avatar and inline Edit Profile. The default is `Your Name`; input is trimmed, must be non-empty and at most 40 characters; errors are shown inline. The name is stored as `display_name` in `app_preferences`, survives a force-stop/relaunch, and is labelled `LOCAL PROFILE` - never creator/owner. There are no accounts.
- **Accessibility:** every control has a label and role; headers use `accessibilityRole="header"`; the overlay sets `accessibilityViewIsModal` while open; there is no focus trap and no hidden focusable content when closed (`pointerEvents="none"`).

## Units, backup, About

- **Units:** only the bodyweight `kg`/`lb` preference is exposed, because it is the only unit the data layer genuinely converts (canonical kilograms in storage, conversion at display/input). The dormant `UnitPreferences` fields (`unit_weight`, `unit_distance`, `unit_volume`) are unused and were deliberately not surfaced as decorative selectors. Settings continues to disclose that workout weight, food weight, liquid volume, height and distance stay in their stored units.
- **Backup:** Stage 14's workflow is untouched - same screen, same confirmations, same files, no auto-scheduling. The drawer entry only scrolls to it. App-private backups still do not survive uninstall, and the UI still says so.
- **About:** logo, name, `TRAIN / EAT / TRACK`, offline-first description, version read from `Constants.expoConfig.version` (`0.1.0`), a build row only when a build identifier exists (none is configured, so the row is hidden), the real repository link `https://github.com/Tanishq07778/TQShreds`, and no license row because no license has been confirmed. Version and build helpers return `Unknown` / `null` instead of inventing values.
- **Creator attribution:** removed from `AppFooter`, the Settings About card and the new About page; the `CREATOR_ATTRIBUTION` constant was deleted and a test asserts no creator key remains. Motivational copy, the logo and content are unchanged.

## Tests

37 new tests, 176 total, all passing:

- `tests/theme.test.ts` - token completeness for both schemes, mode resolution, `system` following, distinct light/dark backgrounds, and text/background contrast floors.
- `tests/drawer.test.ts` - open/close/toggle idempotence, the six destinations and their uniqueness, day-scoped entries, and route highlighting (splash counts as Home, nested routes keep their section, preference screens highlight nothing).
- `tests/profile.test.ts` - trimming, empty rejection, length limit, default and corruption recovery, initials (including `?` for blank), first-run default, persistence, rejected saves leaving the old value, and a simulated restart.
- `tests/about.test.ts` - version resolution never invents a value, build label only when present, the exact GitHub URL, offline copy wording, and the license row staying absent.
- `tests/settings.test.ts` - theme persistence, corruption recovery, and the existing settings coverage.

## Gates

| Gate | Result |
|---|---|
| `npm run typecheck` | PASS (exit 0) |
| `npm test` | **176 / 176 pass** (15 suites) |
| `npm run lint` | **0 errors**, 19 pre-existing `array-type` warnings |
| `npx expo export --platform android` | PASS (single Android bundle exported) |

## Emulator QA (Pixel 6, Android 14 / API 34, Expo Go 58.0.5)

| Check | Result |
|---|---|
| Hamburger opens the drawer from Home | PASS - profile card, six destinations, four preference entries |
| Current route marking | PASS - Home showed accent bar + `CURRENT`; after navigating, Calendar showed it |
| Selecting Calendar | PASS - drawer closed, Calendar rendered, no duplicate drawer |
| Appearance entry | PASS - opened `/settings` scrolled to PREFERENCES |
| Dark mode | PASS - system night mode switched the whole app live (no restart); dark logo, charcoal surfaces, warm orange accents |
| Light mode | PASS - switching back while the app stayed open restored the cream palette and black/orange logo |
| Profile edit | PASS - replaced `Your Name` with `Tanishq`, avatar changed to `T`, and the name was still there after `am force-stop` + relaunch |
| About | PASS - version `0.1.0`, no build row, no license row, GitHub URL, offline description |
| Creator attribution | PASS - absent from Home footer, Settings and About |
| Home cyan band in dark mode | FAIL → FIXED - cream-on-cyan text replaced with `onSecondary` |

Screenshots: `C:\Users\Lenovo\AppData\Local\Temp\opencode\s15-qa\` (`07-drawer-light`, `09-drawer-calendar`, `10/11-settings-appearance`, `16-dark-drawer`, `17-dark-about`, `19/20-profile-edit`, `21-profile-persisted`, `22-live-light`).

**Not exercised on the emulator:** tapping the GitHub link (the emulator was offline; the URL is asserted by test and rendered correctly), the Backup & Restore drawer entry beyond the shared `/settings` scroll mechanism, screen-reader traversal, and a full dark-mode sweep of every individual screen (Home, Settings, drawer and About were inspected; the remaining screens use the same token contract and are covered by the token tests).

## Limitations and honest notes

- Physical Redmi Note 11 SE was **not** verified for this stage; the device was not used, and MIUI still blocks `adb` input injection for automated taps.
- Notification delivery remains unimplemented (Stage 12 is still PARTIAL).
- The two 2.52:1 brand-orange labels on Home remain, by design decision.
- `userInterfaceStyle: "automatic"` is configuration, not code; a production build must keep it for System mode to work.
- Metro on this WSL setup needs the user-space watchman installed at `~/.local/bin/watchman`; without it Metro fails to start watch mode. This is an environment fix, not a repository change.
- The emulator database now contains a test display name (`Tanishq`). It is local test data, not part of the repository.

## Freeze

Stage 15 is frozen on the basis of the emulator evidence above. No Stage 16 work was started. Nothing was committed, pushed, reset, cleaned or stashed.
