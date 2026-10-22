# TQ Shreds — Product Specification

## 1. Product
TQ Shreds is a personal, mobile-only, offline-first fitness + nutrition journal.

The app is intentionally small in scope. Reliability, responsiveness, polish, and a good daily logging experience are more important than feature volume.

## 2. Platform
- Android only
- Portrait only
- Must run on the user's Redmi Note 11 SE and newer Android devices
- React Native + Expo + TypeScript
- Expo Router
- Hermes
- SQLite via `expo-sqlite`
- No backend
- No login/account
- No cloud dependency

## 3. Core experience
The app behaves like an **anime-style daily fitness journal**, not a SaaS dashboard.

A user should be able to:
1. open a day
2. see the day's fitness state
3. log a workout
4. log exact sets/reps/weights or cardio duration/distance
5. see what they did last time
6. log food and serving quantity
7. see calories/macros
8. log water and bodyweight
9. review progress
10. back up important local data

## 4. Workout
Workout structure:
- day
- workout title
- exercises
- sets

A strength set stores:
- weight in kg
- reps

Workout logging also supports appropriate cardio/activity fields:
- duration
- distance
- sets where applicable

Core workout capabilities:
- free-form workouts
- reusable workout templates
- built-in exercise library
- custom exercises
- last-session comparison
- exercise history
- progression
- total volume
- estimated 1RM
- PR tracking
- workout history
- workout completion summary

PRs should be tracked but not over-emphasized. They are useful data, not the central UI theme.

No rest timer.

## 5. Nutrition
Daily nutrition supports:
- meal logging
- food search
- recent foods
- custom foods
- serving quantity
- automatic macro recalculation
- calories
- protein
- carbohydrates
- fats
- daily macro targets

Use a local food database first, with common Indian foods/dishes represented where practical.

Optional local AI can estimate unknown foods. The AI engine must be pluggable and must not force cloud dependency. Cache accepted results locally.

Do not add food-photo recognition.

## 6. Other tracking
- water
- bodyweight
- optional daily notes
- simple goals/targets

Default units:
- kg
- g
- ml
- cm

## 7. Calendar
Calendar is a **visual fitness history**.

Use restrained indicators for activity such as:
- workout
- nutrition
- weight
- other meaningful tracked activity

The selected/current day should be visually stronger than surrounding dates.

Do not turn the calendar into a dense analytics grid.

## 8. Analytics
Useful charts only:
- exercise progression
- bodyweight trend
- calories over time
- macro adherence
- useful workout statistics

Do not add charts merely to decorate a screen.

## 9. Backup
Backups are:
- local-only
- selective
- designed to survive app uninstall where Android storage behavior permits by placing backup files outside the volatile application sandbox through an explicit export/save flow

Backup should contain only important user-created data, such as:
- workouts
- workout sets
- custom exercises/templates
- meals and food entries
- accepted custom/AI food estimates
- bodyweight
- water
- notes
- goals/settings necessary to restore the journal

Do not back up:
- caches
- temporary files
- generated build artifacts
- logs
- redundant bundled food/exercise databases when they are part of the app itself
- transient UI state

The app should support a lightweight periodic reminder/prompt for backup rather than silently copying everything.

## 10. Notifications
Notifications are user-controlled.

Allow the user to enable/disable relevant categories and configure timing where practical. Do not make notifications mandatory.

Initial useful categories:
- workout reminder
- hydration reminder
- nutrition reminder

## 11. Companion / characters
The app contains a character companion system.

Current direction:
- Goku as the default companion
- contextual appearances/reactions from other Dragon Ball characters where appropriate
- character reactions to meaningful actions

Character reactions can occur on:
- set completion
- workout completion
- PR
- streak/progress milestone
- food logging
- water logging
- taps/interactions

Do not let character animations obstruct core logging flows.

## 12. Audio/haptics
Audio is optional and lightweight.

Use simple Dragon Ball-related sounds supplied by the user/approved repository later. Do not add a giant audio library.

Haptics should be used for meaningful tactile moments:
- button actions
- set completion
- toggles
- PR
- workout completion
- character interaction

## 13. Explicitly out of scope
Do not implement unless the product scope is explicitly changed:
- social feed
- friends/followers
- likes
- leaderboards
- messaging
- trainer marketplace
- public profiles
- cloud accounts
- wearable integrations
- Health Connect / Google Fit / Apple Health
- smartwatch integration
- supplement marketplace
- AI coach chatbot
- workout video library
- gym discovery
- recipe social network
- backend/API infrastructure
- excessive gamification
- giant dashboard
