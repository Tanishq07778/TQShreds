import test from 'node:test';
import assert from 'node:assert/strict';

import { getTargetPercent } from '../src/lib/home';

test('target progress returns a rounded percentage for valid targets', () => {
  assert.equal(getTargetPercent(375, 500), 75);
  assert.equal(getTargetPercent(600, 500), 100);
});

test('target progress stays safe when a target is missing or invalid', () => {
  assert.equal(getTargetPercent(100, 0), null);
  assert.equal(getTargetPercent(100, -1), null);
  assert.equal(getTargetPercent(100, Number.NaN), null);
});
