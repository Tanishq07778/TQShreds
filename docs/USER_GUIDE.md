# TQ Shreds — User Guide

TQ Shreds is a personal, offline training and nutrition journal for Android. Everything you log stays on your phone. There is no account, no login, and no cloud sync.

## First launch

1. Open **TQ Shreds** from your launcher.
2. The app creates its local database and seeds the built-in food catalogue and exercise library. This happens once and needs no network.
3. You land on **Home** for today.

The app works in airplane mode. The only action that uses the internet is tapping the GitHub link on the About screen, which opens your browser.

## The navigation drawer

- Tap the **☰** button in the top-left of any screen.
- The drawer slides in from the left. Tap a destination, tap the dimmed area, or press Android Back to close it.
- The screen you are currently on is marked with an orange bar and a `CURRENT` tag.

Drawer destinations:

| Entry | What it opens |
|---|---|
| Home | Today's journal |
| Calendar | Month grid of training days |
| Workout | The workout logger for the day you are viewing (or today) |
| Nutrition Log | Meals, water and macros for the day you are viewing (or today) |
| Progress | Bodyweight and trend charts |
| Stats | Lifetime and range statistics |
| Measurement Units | Settings, scrolled to the bodyweight unit |
| Appearance | Settings, scrolled to the theme selector |
| Backup & Restore | Settings, scrolled to the backup tools |
| About TQ Shreds | Version, repository link and offline information |

## Your profile name

The drawer header shows a display name and an initials avatar.

1. Open the drawer and tap **EDIT PROFILE**.
2. Type a name (up to 40 characters) and tap **SAVE**.
3. The default is `Your Name`. Empty names are rejected.

This is only a local label. It is not an account, and it is never shown as the app's creator or owner. It survives closing and reopening the app.

## Themes

Open **Settings → Appearance** (or the drawer's **Appearance** entry):

- **Light** — cream and beige with orange and black accents.
- **Dark** — charcoal with warm orange and warm-white text.
- **System** — follows your Android dark-mode setting while the app is open.

Changes apply immediately; no restart is needed. The logo switches between its ink-on-cream and cream-on-dark variants automatically. The choice is saved on the device.

## Units

**Settings → Preferences → Bodyweight Unit** switches between `kg` and `lb`.

- Bodyweight is stored in kilograms and converted for display and entry, so switching units never rewrites history.
- Workout weight, food weight, liquid volume, height and distance are kept in the units you enter them in; the app does not silently convert them.

## Home

Home summarises today: the date, workout status, nutrition and water, bodyweight, and your note.

- **VIEW DAY** opens the Day Overview for today.
- **OPEN WORKOUT LOGGER** starts or resumes today's workout.
- **NUTRITION** opens today's nutrition log.
- **PROGRESS** and **STATS** open their screens.
- **CALENDAR** (top-right) opens the month view.
- The gear (top-right) opens Settings.

Returning to Home refreshes its data.

## Calendar

- Use the arrows to move between months.
- Days with recorded activity are marked.
- Today and the selected day are indicated separately.
- Tap a day to open its **Day Overview**. Past days are fully editable and stay editable.

## Day Overview

Shows one day's workout, meals, nutrition totals, water, bodyweight and note, with buttons to open the Workout Logger or Nutrition Log for that day.

## Workout Logger

1. Start a workout from Home, Day Overview, or the drawer.
2. Add exercises from the built-in library (search or browse by category) or create your own with **CUSTOM EXERCISE**.
3. For strength exercises, add sets and record weight and reps. For cardio, record duration and distance where applicable.
4. Mark sets complete as you go. You can edit or delete a set before finishing.
5. Complete the workout to save it. The logger closes and the Day Overview reflects it.

Leaving a workout unfinished keeps it resumable from Home.

## Exercise History

Open it from the Workout Logger. It shows previous sessions for the selected exercise, with completed set values, strength volume, and cardio duration/distance. Use the selector or search to switch exercises.

## Food Search

- Search the built-in catalogue by name, or filter by category.
- Recently used foods appear for quick access.
- Create a custom food with its own serving basis and nutrition values.
- Everything works offline.

## Food Details

Choose a serving quantity (including fractions where the serving basis allows), review the recalculated calories and macros, pick a meal, and add it to the day you came from.

## Nutrition Log

- Four meal sections (Breakfast, Lunch, Dinner, Snack) plus any meal names you create.
- Each entry shows its quantity, serving basis and calories; each meal shows calories and protein/carbohydrate/fat.
- Tap an entry to edit its quantity or meal, or delete it.
- Daily totals compare against the macro targets set in Settings.
- **FIND FOOD** adds entries; **WATER** logs hydration.

## Progress

- Ranges: `7D`, `30D`, `90D`, `ALL` (unlocked as your history grows).
- Bodyweight: latest value, change, chart of recorded values, history, and an inline form to log a new dated measurement.
- Workouts: completed sessions, active days and volume, plus recent sessions.
- Nutrition: averages over days you actually logged; unlogged days stay blank instead of showing zero.

## Stats

Lifetime and range totals for completed workouts, sets, exercises and strength volume, cardio totals, nutrition averages, logging consistency, per-exercise summaries, and week/month comparisons. Incomplete workouts and pending sets are excluded, and missing data is never invented.

## Settings

- **Preferences** — bodyweight unit, water target, macro targets.
- **Appearance** — Light, Dark, System.
- **Reminders** — switches save your choices, but this build does **not** schedule Android notifications. The screen says so explicitly.
- **Data & Storage** — database name and size, schema version, offline mode, and backup tools.
- **About** — version, licence label, repository link, and **LICENCES & NOTICES**.

## Licences and notices

Open **Settings → About TQ Shreds → LICENCES & NOTICES**, or the **LICENCES** card on the About screen.

- The screen works entirely offline; nothing is fetched.
- Tap a section to expand it: the app licence (Apache-2.0, full text), third-party components, the Public Suffix List notice under MPL-2.0, the LLVM exception, and a summary of the brand policy.
- The full legal texts also live in the repository as `LICENSE`, `NOTICE` and `THIRD-PARTY-NOTICES`.
- Android Back returns you to the screen you came from.

## Backup and restore

Open **Settings → Data & Storage → Backup & Restore** (or the drawer entry).

- **CREATE BACKUP** writes a complete copy of your journal to the app's private backup folder. Backups contain only your data (days, workouts, sets, meals, water, bodyweight, notes, preferences and custom foods/exercises).
- **SAVE COPY TO FOLDER** exports the same file through Android's file picker so you can keep it in Downloads, Drive, or another folder. **This exported copy is the portable backup.**
- **RESTORE FROM FILE** validates the file first, shows what it contains, and asks for confirmation. It writes a safety copy of your current data before replacing it, and rolls back if anything fails.

Important:

- App-private backups are deleted if you uninstall the app. Only files you exported to a folder survive uninstall.
- Backups are plain JSON files with an FNV-1a checksum that detects accidental corruption. They are **not** encrypted and are not a security control. Treat exported files as personal data.
- There is no automatic scheduled backup. The app reminds you when a backup is due.

## Offline behaviour

Every screen, query, chart and backup operation works without a network connection. No analytics, ads, telemetry or remote services are used.

## Data and privacy

Your journal is stored in a local SQLite database on the device. TQ Shreds does not transmit your data anywhere. Uninstalling the app deletes its local database and private backups, so export a backup first if you want a copy.
