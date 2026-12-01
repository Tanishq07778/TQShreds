# TQ Shreds — Brand Asset Inventory

Status: current for **v0.1.1**. Every asset below is generated from original
vector geometry by `tools/brand/generate_brand_assets.py`. Nothing is traced,
embedded, or derived from an existing logo, typeface file, character, or
franchise artwork. Licence terms for these files are in
`docs/BRAND_AND_TRADEMARK_POLICY.md`; they are **not** covered by Apache-2.0.

## 1. Palette

| Role | Light theme | Dark theme |
|---|---|---|
| Ink (TQ, dark variant text) | `#191816` | — |
| Cream (field / dark-variant text) | `#F8EEDB` | `#F6EEDF` |
| Orange (wordmark, accent bar) | `#F47738` | `#FF8A4C` |

These values match the app's semantic theme tokens (`src/constants/theme.ts`),
so the artwork and the interface share one identity.

## 2. Asset table

All PNGs are 8-bit RGBA, non-interlaced, with straight alpha.

| File | Pixels | Size | SHA-256 (first 16) | Used by |
|---|---|---|---|---|
| `tq-shreds-logo.png` | 900×698 | 25,288 B | `D1477D335015CAA3` | Master lockup on cream. README, press, repository social preview source. |
| `tq-shreds-logo-transparent.png` | 820×618 | 19,596 B | `3D79ED980361D30B` | In-app logo, light theme (`AppLogo`). |
| `tq-shreds-logo-dark.png` | 820×618 | 19,595 B | `6DE0D7042C04EED1` | In-app logo, dark theme (`AppLogo`). |
| `icon.png` | 1024×1024 | 22,861 B | `0CDD860C4E84C0C2` | `app.json` `icon` — legacy launcher icon. |
| `adaptive-icon.png` | 1024×1024 | 12,563 B | `49214C3470EDA5E3` | `app.json` `android.adaptiveIcon.foregroundImage`. |
| `adaptive-icon-background.png` | 1024×1024 | 5,705 B | `E821CEAF5302D23B` | Reference copy of the adaptive background field (`#F8EEDB`). |
| `splash-logo.png` | 1024×1024 | 13,912 B | `EE7A66354DCE2127` | Expo splash, light (`imageWidth` 260 dp). |
| `splash-logo-dark.png` | 1024×1024 | 13,911 B | `6DCC031F07D0144A` | Expo splash, dark. |

The two in-app variants are pixel-identical in geometry and therefore share a
single aspect ratio, which `AppLogo` reads from the bundled asset metadata
(820 / 618 ≈ 1.327) rather than from a hard-coded guess.

## 3. Geometry and safe areas

| Requirement | Result |
|---|---|
| Lockup aspect ratio | 820:618 (1.327). Renders at 26–64 dp height in the app. |
| Legacy icon margin | Monogram cap 430 px on 1024 px, ~108 px clear each side. |
| Adaptive foreground safe zone | Content radius **31.87 dp** on the 108 dp canvas, inside the 66 dp safe circle (radius 33 dp) and the 72 dp visible area. Verified from the alpha channel. |
| Adaptive background | Solid `#F8EEDB`, declared in `app.json`; the PNG is a reference field only. |
| Splash | Monogram centred, 610×382 px of 1024 px, so it stays legible at 260 dp `imageWidth`. |
| Smallest in-app use | 26 dp height on the exercise-history row; the wordmark is not used below 26 dp. |

## 4. Design description

- **Mark:** a heavy italic "TQ" monogram with a forward lean and an orange
  speed bar under the letters. The Q's tail is a cut diagonal, not a ball.
- **Wordmark:** "SHREDS" set in the same custom stroke grid — 22-unit strokes,
  open apertures, chamfered speed bar between the two words. No typeface file
  is shipped or embedded.
- **Composition:** stacked TQ / bar / SHREDS, centred, matching the previous
  layout so screens and splash placement did not need restructuring.
- **Colour behaviour:** light theme uses ink + orange on cream; dark theme uses
  cream + a brighter orange on transparency.

## 5. Regeneration

```bash
# from the repository root; Python 3 only, no third-party packages
python3 tools/brand/generate_brand_assets.py
```

The script is deterministic: the same source produces the same bytes. It
writes every file in §2, so a regeneration must be reviewed as a visual diff
before it is committed. Requires Python 3.10+ (`from __future__` annotations
and `tuple[int, int, int]` hints); no fonts, Pillow, ImageMagick, or network
access are used.

## 6. Retired artwork

`archive/brand-0.1.0-dragonball/` holds the eight PNGs used by v0.1.0,
including `Final_logo.png`. They are kept only for audit and rollback of the
0.1.0 APK. Their origin is not documented, no ownership is claimed, they are
not referenced by the app, and they must not be reused or redistributed.
`archive/` is gitignored, so the retired artwork is **not** part of the public
repository. See `docs/BRAND_AND_TRADEMARK_POLICY.md` §6.
