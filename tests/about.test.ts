import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  APP_LICENSE_LABEL,
  APP_OFFLINE_DESCRIPTION,
  GITHUB_REPOSITORY_URL,
  resolveAppVersion,
  resolveBuildLabel,
} from '../src/constants/app';

describe('about information', () => {
  it('uses the configured version and never invents one', () => {
    assert.equal(resolveAppVersion('0.1.0'), '0.1.0');
    assert.equal(resolveAppVersion(' 1.2.3 '), '1.2.3');
    assert.equal(resolveAppVersion(''), 'Unknown');
    assert.equal(resolveAppVersion('   '), 'Unknown');
    assert.equal(resolveAppVersion(null), 'Unknown');
    assert.equal(resolveAppVersion(undefined), 'Unknown');
  });

  it('shows a build label only when the config provides one', () => {
    assert.equal(resolveBuildLabel(undefined), null);
    assert.equal(resolveBuildLabel(null), null);
    assert.equal(resolveBuildLabel(''), null);
    assert.equal(resolveBuildLabel(7), '7');
    assert.equal(resolveBuildLabel('42'), '42');
  });

  it('points at the real repository', () => {
    assert.equal(GITHUB_REPOSITORY_URL, 'https://github.com/Tanishq07778/TQShreds');
  });

  it('describes the offline-first behaviour without claiming sync', () => {
    assert.match(APP_OFFLINE_DESCRIPTION, /on this device/);
    assert.match(APP_OFFLINE_DESCRIPTION, /No account/);
  });

  it('reports the confirmed licence instead of inventing one', () => {
    // Apache-2.0 was accepted for the application source in 0.1.1. The About
    // screen shows the label; the Licences screen carries the full text.
    assert.equal(APP_LICENSE_LABEL, 'Apache-2.0');
  });
});
