import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  KG_PER_POUND,
  bodyweightUnitName,
  formatBodyweightDelta,
  formatBodyweightValue,
  fromDisplayBodyweight,
  parseBodyweightInputForUnit,
  toDisplayBodyweight,
} from '../src/lib/units';

describe('bodyweight units', () => {
  it('converts kilograms to pounds with the exact avoirdupois constant', () => {
    assert.equal(KG_PER_POUND, 0.45359237);
    assert.equal(toDisplayBodyweight(100, 'lb'), 220.5);
    assert.equal(toDisplayBodyweight(72.5, 'lb'), 159.8);
    assert.equal(toDisplayBodyweight(72.5, 'kg'), 72.5);
  });

  it('converts typed pounds back to canonical kilograms without drift', () => {
    assert.equal(fromDisplayBodyweight(160, 'lb'), 72.57);
    // 100 kg is shown as 220.5 lb at one decimal place, so a display round trip
    // can only be accurate to half a tenth of a pound (about 0.023 kg).
    const roundTripKg = fromDisplayBodyweight(220.5, 'lb');
    assert.ok(Math.abs(roundTripKg - 100) < 0.05);
    assert.equal(fromDisplayBodyweight(72.5, 'kg'), 72.5);
  });

  it('parses bodyweight input in the selected display unit', () => {
    assert.deepEqual(parseBodyweightInputForUnit('72.5', 'kg'), { valueKg: 72.5 });
    const pounds = parseBodyweightInputForUnit('160', 'lb');
    assert.ok('valueKg' in pounds);
    assert.ok(Math.abs(pounds.valueKg - 72.57) < 0.01);
  });

  it('rejects empty, non-numeric, zero, and out-of-range values', () => {
    assert.deepEqual(parseBodyweightInputForUnit('', 'kg'), {
      error: 'Enter a bodyweight.',
    });
    assert.deepEqual(parseBodyweightInputForUnit('abc', 'lb'), {
      error: 'Enter a number for bodyweight.',
    });
    assert.deepEqual(parseBodyweightInputForUnit('0', 'kg'), {
      error: 'Bodyweight must be greater than zero.',
    });
    assert.ok('error' in parseBodyweightInputForUnit('-5', 'kg'));
    assert.ok('error' in parseBodyweightInputForUnit('501', 'kg'));
    assert.ok('error' in parseBodyweightInputForUnit('1103', 'lb'));
  });

  it('formats values and signed deltas with the selected unit', () => {
    assert.equal(formatBodyweightValue(100, 'lb'), '220.5 lb');
    assert.equal(formatBodyweightValue(72.5, 'kg'), '72.5 kg');
    assert.equal(formatBodyweightDelta(2, 'kg'), '+2 kg');
    assert.equal(formatBodyweightDelta(-1.2, 'kg'), '−1.2 kg');
    assert.equal(formatBodyweightDelta(2, 'lb'), '+4.4 lb');
    assert.equal(formatBodyweightDelta(0, 'kg'), '0 kg');
    assert.equal(bodyweightUnitName('lb'), 'pounds');
    assert.equal(bodyweightUnitName('kg'), 'kilograms');
  });
});
