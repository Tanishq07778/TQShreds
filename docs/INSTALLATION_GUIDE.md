# TQ Shreds — Installation Guide

This guide installs the standalone production APK. The installed app does **not** need Expo Go, Metro, a development server, or an internet connection.

## Requirements

- Android 7.0 (API 24) or newer.
- About 120 MB of free storage for installation (the APK itself is smaller).
- No Google account, no login, no network.

## Where the APK is

Download the released build from the GitHub Release:

```
https://github.com/Tanishq07778/TQShreds/releases/tag/v0.1.1
```

The attached asset is `tq-shreds-0.1.1.apk` (99,686,008 bytes, SHA-256
`9353B1636EFA2898F6F3DA2053C3044872EC807997918DC2A37A34D1B6D3A9B5`).

If you build it yourself, the Gradle output is:

```
android/app/build/outputs/apk/release/app-release.apk
```

and the copy kept for release is:

```
release/tq-shreds-<version>.apk
```

The package identifier is `com.tqshreds.app`. This release is version `0.1.1` (version code `2`).

## Install on the phone

### Option A — copy the file to the phone

1. Connect the phone by USB or transfer the APK with any file method you trust.
2. Open the APK from your file manager (usually **Downloads**).
3. Android asks permission to install unknown apps for that file manager or browser. Allow it once, then continue.
4. Tap **Install**.
5. If Play Protect shows a warning for an app it does not recognise, choose **Install anyway** only if you built or received this APK yourself.
6. Open **TQ Shreds** from the launcher.

### Option B — install over ADB (developer setup)

```bash
adb install -r release/tq-shreds-0.1.1.apk
```

Then launch it from the launcher. Do not launch it through Expo Go.

### MIUI / Redmi notes

- MIUI may require **Settings → Privacy protection → Special permissions → Install unknown apps** for the app you install from.
- If MIUI blocks USB installation, enable **Developer options → Install via USB** (a Xiaomi account may be required by MIUI).
- MIUI's battery optimisation does not affect this app: it performs no background work.

## First launch

1. The splash screen shows the TQ Shreds logo on a cream (light) or charcoal (dark) background.
2. The local database is created and the built-in food catalogue and exercise library are seeded.
3. Home opens on today's date.
4. Open the drawer (☰) and optionally set a display name with **EDIT PROFILE**.

First launch needs no network. Airplane mode is fine.

## Licences and notices

Everything is bundled in the app; nothing is downloaded.

- **Settings → About TQ Shreds → LICENCES & NOTICES**, or the same card on the **About** screen.
- The screen expands into sections: the app's own licence (Apache-2.0), third-party component notices, the Public Suffix List / Mozilla Public License 2.0 notice, the LLVM exception, and a summary of the brand and trademark policy.
- The canonical copies ship in the repository as `LICENSE`, `NOTICE` and `THIRD-PARTY-NOTICES`.

The Apache-2.0 licence covers the application source code. The name, wordmark, logo, icons, splash artwork and other brand assets are **not** licensed for reuse; see `docs/BRAND_AND_TRADEMARK_POLICY.md`.

## Updating the app

- Install the new APK **over** the existing app. Do not uninstall first.
- Android keeps the database, custom foods, custom exercises, workouts, nutrition history, profile name and preferences as long as the package id and signing key are unchanged.
- A version code higher than the installed one is required for an update.
- If Android reports **App not installed** or a signature mismatch, the APK was signed with a different key. Uninstalling to install it would delete your data, so export a backup first.

## Your data and backups

- The journal lives in the app's private storage. Uninstalling the app deletes it.
- Use **Settings → Data & Storage → Backup & Restore**:
  - **CREATE BACKUP** keeps a copy in app-private storage.
  - **SAVE COPY TO FOLDER** exports a portable copy through Android's file picker (for example Downloads or Drive). This exported file survives uninstall.
  - **RESTORE FROM FILE** validates the file and asks for confirmation before replacing data.
- App-private backups do not survive uninstall. Exported copies do.
- Backups are plain JSON files with an FNV-1a checksum that detects accidental corruption. They are **not** encrypted and **not** a security control.

## Uninstalling

Uninstalling removes the local database and app-private backups. Export a backup first if you may reinstall later.

## Troubleshooting

| Problem | What to do |
|---|---|
| "App not installed" | Free storage, or an existing install is signed with another key. Export a backup before uninstalling anything. |
| Install blocked by MIUI | Allow installs from the file manager / browser you used, and enable **Install via USB** if using ADB. |
| App opens to a blank screen | Reinstall the APK. A standalone build must not be launched through Expo Go. |
| Data looks missing after reinstall | App-private data was removed with the uninstall. Restore an exported backup from **Backup & Restore**. |
| Dark mode does not follow Android | Set **Settings → Appearance → System**, and make sure Android's dark theme is enabled. |

## Verifying the build (optional)

```bash
adb shell dumpsys package com.tqshreds.app | grep versionName
```

The signature can be checked with `apksigner verify --print-certs app-release.apk`. Keep the release keystore and its password safe: losing them prevents future updates to the same installation.
