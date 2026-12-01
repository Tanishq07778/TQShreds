import test from 'node:test';
import assert from 'node:assert/strict';

import {
  IMPLEMENTED_PRIMARY_SCREENS,
  MOTIVATIONAL_FALLBACK,
  PRIMARY_SCREEN_PHRASES,
  getScreenPhrase,
} from '../src/constants/motivation';
import { APP_LICENSE_LABEL } from '../src/constants/app';
import * as appCopy from '../src/constants/app';
import { getProgressPercent } from '../src/lib/format';

test('every implemented primary screen has its own motivational phrase', () => {
  for (const screen of IMPLEMENTED_PRIMARY_SCREENS) {
    const phrase = PRIMARY_SCREEN_PHRASES[screen];
    assert.ok(phrase, `missing phrase for ${screen}`);
    assert.ok(phrase.trim().length > 0, `empty phrase for ${screen}`);
  }
});

test('motivational phrases are unique across screens', () => {
  const phrases = Object.values(PRIMARY_SCREEN_PHRASES);
  assert.equal(new Set(phrases).size, phrases.length);
});

test('unknown screens fall back to a shared training phrase', () => {
  assert.equal(getScreenPhrase('does-not-exist'), MOTIVATIONAL_FALLBACK);
  assert.ok(MOTIVATIONAL_FALLBACK.trim().length > 0);
});

test('creator attribution is removed and the license line reports the decision', () => {
  // Creator attribution must not be part of the app copy any more.
  assert.equal(
    Object.keys(appCopy).some((key) => /creator/i.test(key)),
    false,
  );
  // The source licence is confirmed, so the footer and About screen show it.
  assert.equal(APP_LICENSE_LABEL, 'Apache-2.0');
});

test('progress percent is clamped and safe against invalid targets', () => {
  assert.equal(getProgressPercent(0, 2500), 0);
  assert.equal(getProgressPercent(1250, 2500), 50);
  assert.equal(getProgressPercent(3000, 2500), 100);
  assert.equal(getProgressPercent(10, 0), 0);
  assert.equal(getProgressPercent(10, -5), 0);
  assert.equal(getProgressPercent(Number.NaN, 100), 0);
});
