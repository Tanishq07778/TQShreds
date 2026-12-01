# Stage 16 - Release Audit & Standalone Production Build: Completion Report

> **Status:** **PASS on the Android emulator** for the release audit, the signed standalone APK, the production install/update path and the on-device data checks. **PARTIAL** for runtime stability (one unreproduced native crash, see below) and for physical-device verification (**NOT TESTED** - no Redmi Note 11 SE was connected). Notifications remain unimplemented. No Stage 17 work was started, no feature was added, and nothing was committed.
> **Authority:** This is the authoritative Stage 16 evidence, produced 2026-11-28 → 2026-11-29. Do not extend it with unverified claims.

## Stage information

- **Stage:** 16 - Release audit, production build, release documentation, freeze
- **Dates:** 2026-11-28 → 2026-11-29 (the emulator clock read 2026-11-27)
- **Branch:** `repo/github-setup`
- **HEAD:** `2f2fe9f`
- **Commit created:** No
- **Schema change:** None (`DATABASE_VERSION` remains 3)
- **Feature change:** None. This stage only added release configuration, branding assets and documentation.
- **Dependency changes (approved before installation):** `expo-system-ui ~58.0.7`, `expo-splash-screen ~58.0.15`
- **Status:** PASS (emulator); PARTIAL for stability; physical device NOT TESTED

## Objective

Audit the finished app, produce a standalone signed production APK that runs without Expo Go or Metro, verify it on a clean install and over an existing install, write the release/installation/user documentation, and stop. No new features.

## Release artifacts

| Item | Value |
|---|---|
| APK | `release/tq-shreds-0.1.0.apk` (copy of `android/app/build/outputs/apk/release/app-release.apk`) |
| Size | 96.58 MB |
| SHA-256 | `5388AA5897C348EE872C07321FB4E15DD9A93BDB9400835B0D23EE4D2D8FB0FC` |
| Package | `com.tqshreds.app` |
| Version | `0.1.0` (versionCode `1`) |
| SDK | minSdk 24, targetSdk 36, compileSdk 36 |
| ABI | arm64-v8a, armeabi-v7a, x86, x86_64 |
| Signing | APK Signature Scheme v2; signer `CN=TQ Shreds`; certificate SHA-256 `77a9145843dbe60f4f7a4a595a2404ca0507b59f206d279bbad46c07c8155574` |
| Label | `TQ Shreds` |
| Permissions | `VIBRATE` + one dynamic receiver permission only |
| Build | `assembleRelease`, 599 tasks, 22 m 26 s, **BUILD SUCCESSFUL** |

The signing material lives outside the generated native directory at `signing/tq-shreds-release.jks` + `signing/keystore.properties` (both gitignored, password never printed in any document). The keystore is a newly generated local release key; the user owns it and must back it up, because losing it prevents updating an existing installation.

### AAB

`bundleRelease` is documented in `docs/RELEASE_GUIDE.md` but **was not run**. An AAB is not directly installable, and Play readiness is not claimed: there is no Play Console account, store listing, privacy policy, data-safety declaration, content rating or Play App Signing enrolment. Status: **NOT TESTED / not applicable to a local install**.

## Configuration added

- `app.json`: `versionCode: 1`, `allowBackup: false`, launcher icon `assets/brand/icon.png`, adaptive icon `assets/brand/adaptive-icon.png` on `#F8EEDB`, splash screen via `expo-splash-screen` (light `#F8EEDB`, dark `#121110`), `userInterfaceStyle: "automatic"`.
- Branding assets generated from the existing logo without redesign: `assets/brand/icon.png` (1024 px, cream field), `assets/brand/adaptive-icon.png` (transparent, 58 % width inside the adaptive safe zone), `assets/brand/splash-logo.png`, `assets/brand/splash-logo-dark.png`. The original logo files are untouched.
- Release manifest overlay `android/app/src/release/AndroidManifest.xml` removes `INTERNET`, `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` from production. Debug builds keep them for Metro and the dev menu.
- `android/app/build.gradle`: release `signingConfig` read from `../signing/keystore.properties` with **no debug fallback**, plus `-DCMAKE_OBJECT_PATH_MAX=250` to let CMake generate object paths on Windows.

`android/` is prebuild-generated and gitignored. After `expo prebuild --clean`, the signing block, the CMake argument and the release manifest overlay must be re-applied; `docs/RELEASE_GUIDE.md` documents all three.

## Audit results

### Static audit (source)

| Check | Result |
|---|---|
| `Made by` / `Created by` / creator attribution | PASS - none anywhere; `Tanishq` appears only in the GitHub URL and one code comment |
| Invented version / build / license | PASS - version read from Expo config (`0.1.0`), build from `versionCode`, license row hidden because no license is confirmed |
| `@ts-ignore`, broad `any` | PASS - none added |
| Telemetry / analytics / ads / cloud / notification subsystem | PASS - none present; no `__DEV__`, `localhost`, dev-client or storage permissions in `src/` |
| Database | PASS - `DATABASE_VERSION = 3`, WAL, `foreign_keys = ON`, indexes present |

### Branding

- Launcher icon and adaptive icon render correctly on the Pixel 6 launcher.
- Splash shows the logo on cream (light) and charcoal (dark), no white flash.
- In-app logo is the transparent light logo on cream and the white-`TQ` variant on dark; the orange `SHREDS` artwork is unchanged in both.
- Display name stays `LOCAL PROFILE`; no creator/owner wording.

## Emulator QA

Device: Pixel 6 AVD, Android 14 (API 34), 1080 × 2400, Google APIs x86_64. Airplane mode was **on for the entire session**, so every result below is also an offline result.

| Area | Check | Result |
|---|---|---|
| Install | `adb install -r` of the release APK on a clean device | PASS - `Success`, 5.6 s |
| Launch | Standalone cold launch, no Metro | PASS - first cold start 2180 ms; later cold starts 628-1929 ms |
| Home | Branding, date, status bands, quick actions, calendar/settings/drawer controls | PASS |
| Calendar | Month grid, arrows, day selection | PASS |
| Day Overview | Workout/nutrition/bodyweight/note snapshot | PASS |
| Workout | Session screen, exercise picker, history entry point | PASS |
| Exercise History | Library of 61 exercises, per-exercise "NO SESSIONS YET" state | PASS |
| Food Search | 129 foods, categories, search field, recent-food empty state | PASS |
| Food Details | Serving basis, quantity stepper, recalculation, meal selection, add-to-day | PASS |
| Nutrition | Entry added, totals and per-meal macros updated | PASS |
| Progress | 7D/30D/90D/ALL, bodyweight/workout/exercise empty states, units label | PASS |
| Stats | Completed-only totals, zero states, no invented data | PASS |
| Settings | Preferences, units, appearance, backup, About, Data & Storage (152 KB, schema v3) | PASS |
| Drawer | Open, backdrop tap close, Android Back close, selection close, safe areas | PASS |
| Drawer highlight | Current route marked with accent bar + `CURRENT` | PASS |
| Profile | Edited to `ReleaseCheck`, survived `am force-stop` + relaunch | PASS |
| Units | kg → lb with confirmation, then back to kg | PASS |
| Theme Light | Cream palette applied instantly | PASS |
| Theme Dark | Charcoal palette applied instantly | PASS |
| Theme System | Follows Android; `cmd uimode night yes/no` switched the UI live with the same PID (no restart) | PASS |
| About | Version `0.1.0`, build `1`, GitHub URL, no license row, no creator | PASS |
| Backup | `CREATE BACKUP` produced a file (804 B) and the screen showed "Backup up to date" | PASS |
| Restore | `RESTORE FROM FILE` and `SAVE COPY TO FOLDER` open Android's document picker; cancelling returns to the app | PASS (picker only) |
| Offline | Whole session in airplane mode; every screen, query and backup action worked | PASS |
| Update | `adb install -r` over the existing install; food entry and totals preserved | PASS |
| Data safety | Entry + profile survived force-stop, relaunch and reinstall-over | PASS |
| Notifications | Switches persist; **no Android notification is scheduled or delivered** | NOT IMPLEMENTED (Stage 12 PARTIAL) |
| Physical device | Redmi Note 11 SE | **NOT TESTED** - not connected |

### Performance (real measurements)

| Metric | Value |
|---|---|
| Cold start (`am start -W`) | 2180 ms first launch; 628, 823, 881, 1366, 1929 ms on later launches |
| Hot start (app in memory) | 160 ms |
| Frames during scroll (`dumpsys gfxinfo`) | 199 frames, 7 janky (3.52 %), 0 missed vsync |
| Frame time | 50th 17 ms, 90th 23 ms, 95th 24 ms, 99th 32 ms |
| Memory | TOTAL PSS ≈ 96.9 MB, TOTAL RSS ≈ 199.8 MB |

These are emulator numbers on a software-rendered x86_64 image; a physical device will differ. No frame exceeded 40 ms in the sampled scroll.

### Runtime stability finding

During QA the standalone build crashed once: `SIGSEGV` (`SEGV_ACCERR`) inside `libhermesvm.so`, reported by GWP-ASan as an invalid free, 3 s after launch, while the UI had already stopped responding to taps after selecting **System** appearance. It did **not** recur: the app then survived 6+ cold launches, repeated System/Light/Dark switches, a live night-mode toggle, and an explicit stress pass of 18 rapid theme switches in about 3 s. No crash or ANR appears in the crash buffer afterwards.

Honest classification: **unreproduced native crash, root cause unknown**. It is not claimed fixed, and it is the reason runtime stability is **PARTIAL** rather than PASS. It was not a memory kill (1.3 GB was free in the guest) and no JavaScript exception was logged.

### Pre-existing inconsistencies observed (not changed)

- Day Overview reports macro "target not set" while Nutrition applies the default targets (2500 kcal / 150 P / 250 C / 80 F) and Settings labels those defaults as current.
- On Progress the header logo sits very close to the `< BACK` control.

Both are cosmetic or copy-level and were deliberately left untouched: Stage 16 is an audit, and changing them would be a feature change.

## Gates

| Gate | Result |
|---|---|
| `npm run typecheck` | PASS (exit 0) |
| `npm test` | **176 / 176 pass** (15 suites, 0 fail) |
| `npm run lint` | **0 errors**, 19 pre-existing `array-type` warnings |
| `npx expo export --platform android` | PASS - one Hermes bundle, 4.3 MB, 28 assets |

All four gates were re-run after the Stage 16 configuration and branding changes.

## Documentation delivered

- `docs/RELEASE_GUIDE.md` - build environment, signing, signing block, Windows build notes (CMake long paths, UTF-8 without BOM, memory), APK build/verify/install, versioning, AAB, configuration that must survive prebuild, release checklist, recovery.
- `docs/INSTALLATION_GUIDE.md` - requirements (Android 7.0+/API 24, target 36), where the APK is, file-manager and ADB install, MIUI notes, first launch, updating without data loss, backups, uninstall, troubleshooting, signature verification.
- `docs/USER_GUIDE.md` - first launch, drawer, profile, themes, units, every screen, backup/restore, offline behaviour, privacy.
- `docs/PROJECT_CONTEXT.md` - updated for Stage 16.

## Status summary

| Area | Status |
|---|---|
| Static audit / branding | PASS |
| Production build & signing | PASS |
| Clean install & standalone launch | PASS |
| Feature QA on the release build | PASS |
| Data safety (persistence, update-over-install, backup) | PASS |
| Offline behaviour | PASS |
| Themes, units, profile, About | PASS |
| Performance | PASS (measured, emulator) |
| Runtime stability | **PARTIAL** - one unreproduced Hermes SIGSEGV |
| Notifications | **NOT IMPLEMENTED** (Stage 12 PARTIAL, documented in-app) |
| Physical device | **NOT TESTED** |
| Play Store / AAB distribution | **NOT CLAIMED** |

The APK is fit for local, personal installation on Android 7.0+ and for updating an existing installation signed with the same key. It is **not** described as store-ready, and notification delivery is **not** claimed.

## Limitations and honest notes

- Physical Redmi Note 11 SE was not available; all device evidence is emulator-only.
- The crash above is the only unresolved runtime finding.
- The emulator's test data (`ReleaseCheck` profile, one brown-rice entry, one backup) is local test data, not part of the repository.
- `signing/`, `release/`, `android/`, `*.apk`, `*.jks` are gitignored. The keystore and its password exist only on this machine and in the user's backup.
- Windows PowerShell 5.1 `Set-Content -Encoding UTF8` writes a BOM that breaks Gradle; build files must be UTF-8 without BOM.

## Freeze

Stage 16 is frozen on the basis of the evidence above. There is no Stage 17. Nothing was committed, pushed, staged, reset, cleaned or stashed.
