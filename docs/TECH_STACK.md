# TQ Shreds — Tech Stack

> Verified on 2026-12-01 from `package.json`, `app.json`, the installed
> `node_modules` tree, the generated `android/` project and the signed
> `release/tq-shreds-0.1.1.apk`. Nothing here is aspirational.

## 1. Application

| Area | Choice | Version |
|---|---|---|
| Framework | Expo SDK | 58.0.17 |
| Runtime | React Native (Hermes, New Architecture) | 0.88.0 |
| UI runtime | React | 19.3.0 |
| Routing | Expo Router (file-based, typed routes) | 58.0.25 |
| Language | TypeScript (`strict: true`) | 6.0.3 |
| Animation | React Native Reanimated | 4.7.1 |
| Navigation primitives | react-native-screens | 4.30.0 |
| Insets | react-native-safe-area-context | 5.10.1 |
| Worklets | react-native-worklets | 0.13.0 |

## 2. Persistence and files

| Area | Choice | Version |
|---|---|---|
| Database | `expo-sqlite` (SQLite 3.53.3) | 58.0.13 |
| Schema version | 3 (14 tables + 9 indexes) | — |
| File I/O | `expo-file-system` | 58.0.14 |
| File picker / SAF | `expo-document-picker` | 58.0.5 |

There is no ORM, no query builder, no migration library and no state container.
SQL is written explicitly in `src/lib/data/`, and state is ordinary React state
plus a small theme and drawer context.

## 3. Platform modules

| Module | Version | Purpose |
|---|---|---|
| `expo-splash-screen` | 58.0.15 | Native splash, light and dark art |
| `expo-system-ui` | 58.0.7 | Root background colour |
| `expo-navigation-bar` | 58.0.4 | Android navigation-bar contrast |
| `expo-linking` | 58.0.14 | Deep links into routes |
| `expo-constants` | 58.0.13 | App config and version at runtime |

## 4. Build and verification tooling

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22.22.2 | Used for tests, typecheck and Expo CLI |
| npm | 10.9.7 | Lockfile is `package-lock.json` |
| TypeScript | 6.0.3 | `tsc --noEmit` for the app, `tsc -p tests` for tests |
| ESLint | 9.39.5 (`eslint-config-expo` 58.0.4) | Flat config |
| Test runner | Node built-in `node --test` | 24 files, 189 tests |
| Test database | `node:sqlite` | Adapter in `tests/sqlite-test-db.ts` |
| Expo export | Hermes bundle, ~4.4 MB | `npx expo export --platform android` |

No Jest, Vitest, Testing Library, Detox or Maestro is installed. UI behaviour is
verified by running the app, not by component snapshots.

## 5. Android toolchain

| Tool | Version |
|---|---|
| Gradle | 9.4.1 |
| Android Gradle Plugin | 9.2.1 |
| Kotlin | 2.2.10 (Expo's Gradle catalog; the build log reports the plugin at 2.2.10) |
| JDK | 25.0.3 (Android Studio JBR) |
| NDK | 27.1.12297006 |
| Build tools | 37.0.0 |
| compileSdk | 37 |
| targetSdk | 36 |
| minSdk | 24 (Android 7.0) |

Release configuration: R8 minification on, resource shrinking off, Hermes on,
New Architecture on, edge-to-edge on, PNG crunching on, and one extra CMake
argument (`-DCMAKE_OBJECT_PATH_MAX=250`) for long Windows build paths.

## 6. Shipped artefact

| Field | Value |
|---|---|
| File | `release/tq-shreds-0.1.1.apk` |
| Package | `com.tqshreds.app` |
| Version | 0.1.1 (versionCode 2) |
| Size | 99,686,008 bytes |
| Signature | APK Signature Scheme v2, one signer |
| Signer DN | `CN=TQ Shreds, OU=Personal, O=TQ Shreds, C=IN` |
| Permissions | `VIBRATE` + app-scoped dynamic-receiver permission |

## 7. What is deliberately absent

| Not used | Why |
|---|---|
| Backend / API client | The app is offline-only by design |
| Accounts or auth | Single-user local journal |
| Cloud sync / Drive SDK | Backups are explicit files, not sync |
| Chart library | Charts are small and drawn from `View`s |
| UI kit | One bespoke component set keeps the visual language consistent |
| State library (Redux, Zustand…) | React state and two contexts are enough |
| Notification library | Reminder preferences are stored; delivery is not implemented |
| Analytics / crash reporting | No telemetry in any build |
