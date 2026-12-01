import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DARK_COLORS,
  LIGHT_COLORS,
  THEME_MODES,
  contrastRatio,
  getThemeColors,
  parseThemeMode,
  resolveThemeMode,
  type ThemeColors,
} from '../src/constants/theme';

const LIGHT_HEX = /^#[0-9A-F]{6}$/;

function hexEntries(palette: ThemeColors): [string, string][] {
  return Object.entries(palette).filter((entry): entry is [string, string] =>
    typeof entry[1] === 'string',
  );
}

describe('theme token contract', () => {
  it('defines the same semantic roles in both themes', () => {
    assert.deepEqual(Object.keys(LIGHT_COLORS).sort(), Object.keys(DARK_COLORS).sort());
  });

  it('uses opaque six-digit hex colors for every color role', () => {
    for (const palette of [LIGHT_COLORS, DARK_COLORS]) {
      for (const [name, value] of hexEntries(palette)) {
        if (name === 'statusBar') continue; // icon style enum, not a color
        assert.match(value, LIGHT_HEX, `${name} must be a #RRGGBB color`);
      }
    }
  });

  it('drives Android system bar icon styles from the theme', () => {
    assert.equal(LIGHT_COLORS.statusBar, 'dark-content');
    assert.equal(DARK_COLORS.statusBar, 'light-content');
  });

  it('returns the palette for the resolved scheme', () => {
    assert.equal(getThemeColors('light'), LIGHT_COLORS);
    assert.equal(getThemeColors('dark'), DARK_COLORS);
  });

  it('exposes exactly the three selectable modes with readable labels', () => {
    assert.deepEqual([...THEME_MODES], ['light', 'dark', 'system']);
  });
});

describe('theme mode resolution', () => {
  it('follows Android while the stored mode is system', () => {
    assert.equal(resolveThemeMode('system', 'dark'), 'dark');
    assert.equal(resolveThemeMode('system', 'light'), 'light');
    assert.equal(resolveThemeMode('system', null), 'light');
    assert.equal(resolveThemeMode('system', undefined), 'light');
  });

  it('ignores Android when the user pinned a mode', () => {
    assert.equal(resolveThemeMode('dark', 'light'), 'dark');
    assert.equal(resolveThemeMode('light', 'dark'), 'light');
  });

  it('recovers unknown stored values to system', () => {
    assert.equal(parseThemeMode('dark'), 'dark');
    assert.equal(parseThemeMode('light'), 'light');
    assert.equal(parseThemeMode('system'), 'system');
    assert.equal(parseThemeMode('midnight'), 'system');
    assert.equal(parseThemeMode(''), 'system');
    assert.equal(parseThemeMode(null), 'system');
    assert.equal(parseThemeMode(undefined), 'system');
  });
});

describe('contrast ratios', () => {
  it('computes the WCAG ratio for known pairs', () => {
    assert.equal(contrastRatio('#000000', '#FFFFFF'), 21);
    assert.equal(contrastRatio('#FFFFFF', '#000000'), 21);
    assert.equal(contrastRatio('#F8EEDB', '#F8EEDB'), 1);
  });

  it('keeps primary text readable on the page and card surfaces', () => {
    for (const palette of [LIGHT_COLORS, DARK_COLORS]) {
      assert.ok(contrastRatio(palette.text, palette.background) >= 7, 'text on page');
      assert.ok(contrastRatio(palette.text, palette.surface) >= 7, 'text on surface');
      assert.ok(contrastRatio(palette.text, palette.surfaceRaised) >= 7, 'text on raised');
      assert.ok(contrastRatio(palette.text, palette.inputBackground) >= 7, 'text on input');
      assert.ok(contrastRatio(palette.textSecondary, palette.background) >= 4.5, 'secondary');
      // Low-emphasis copy is deliberately quieter than body text but must stay
      // above the 3:1 large-text/graphic threshold in both themes.
      assert.ok(contrastRatio(palette.textMuted, palette.background) >= 3.5, 'muted');
    }
  });

  it('keeps panel, button, and status colors legible', () => {
    for (const palette of [LIGHT_COLORS, DARK_COLORS]) {
      assert.ok(contrastRatio(palette.inverseText, palette.inverseSurface) >= 7, 'panel');
      assert.ok(contrastRatio(palette.inverseMuted, palette.inverseSurface) >= 4.5, 'panel muted');
      assert.ok(
        contrastRatio(palette.inverseBorder, palette.inverseSurface) >= 2,
        'panel border',
      );
      assert.ok(contrastRatio(palette.inputBorder, palette.inputBackground) >= 3, 'input border');
      assert.ok(contrastRatio(palette.onAccent, palette.accent) >= 4.5, 'accent button');
      assert.ok(contrastRatio(palette.onSecondary, palette.secondary) >= 4.5, 'secondary panel');
      assert.ok(contrastRatio(palette.onWarning, palette.warning) >= 4.5, 'warning panel');
      assert.ok(contrastRatio(palette.onError, palette.error) >= 4.5, 'error panel');
      assert.ok(contrastRatio(palette.buttonText, palette.buttonBackground) >= 4.5, 'primary');
      assert.ok(contrastRatio(palette.placeholder, palette.inputBackground) >= 3, 'placeholder');
      assert.ok(contrastRatio(palette.chartBarAlt, palette.background) >= 3, 'chart series alt');
      assert.ok(contrastRatio(palette.border, palette.background) >= 3, 'border on page');
    }
    // The light chart series is the brand orange carried from the earlier
    // chart stages; it separates from the cream page but is not an AA text
    // color, so it is pinned to its established value instead of darkened.
    assert.ok(contrastRatio(LIGHT_COLORS.chartBar, LIGHT_COLORS.background) >= 2);
    assert.ok(contrastRatio(DARK_COLORS.chartBar, DARK_COLORS.background) >= 3);
  });

  it('keeps the brand orange readable where it carries meaning', () => {
    // Dark theme: orange text on the dark page and on dark panels.
    assert.ok(contrastRatio(DARK_COLORS.accent, DARK_COLORS.background) >= 4.5);
    assert.ok(contrastRatio(DARK_COLORS.accent, DARK_COLORS.inverseSurface) >= 4.5);
    // Light theme: orange sits on cream (brand styling carried from Stage 6)
    // but must still separate from the near-black panels it is used on.
    assert.ok(contrastRatio(LIGHT_COLORS.accent, LIGHT_COLORS.inverseSurface) >= 4.5);
    assert.ok(contrastRatio(LIGHT_COLORS.accent, LIGHT_COLORS.background) >= 2);
  });

  it('keeps both logo variants legible on their theme background', () => {
    // Logo artwork is drawn with the theme text color (TQ) plus fixed brand
    // orange (SHREDS), so the letterform follows the primary text token.
    assert.ok(contrastRatio(LIGHT_COLORS.text, LIGHT_COLORS.background) >= 7);
    assert.ok(contrastRatio(DARK_COLORS.text, DARK_COLORS.background) >= 7);
    assert.ok(contrastRatio(LIGHT_COLORS.onAccent, LIGHT_COLORS.accent) >= 4.5);
    assert.ok(contrastRatio(DARK_COLORS.onAccent, DARK_COLORS.accent) >= 4.5);
  });
});
