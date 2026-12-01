import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CLOSED_DRAWER,
  DRAWER_DESTINATIONS,
  isDestinationActive,
  reduceDrawer,
} from '../src/lib/drawer-state';

describe('drawer state', () => {
  it('opens, closes, and toggles', () => {
    const opened = reduceDrawer(CLOSED_DRAWER, 'open');
    assert.equal(opened.isOpen, true);
    assert.equal(reduceDrawer(opened, 'open'), opened, 'open is idempotent');

    const closed = reduceDrawer(opened, 'close');
    assert.equal(closed.isOpen, false);
    assert.equal(reduceDrawer(closed, 'close'), closed, 'close is idempotent');

    assert.equal(reduceDrawer(CLOSED_DRAWER, 'toggle').isOpen, true);
    assert.equal(reduceDrawer(opened, 'toggle').isOpen, false);
  });

  it('starts closed', () => {
    assert.equal(CLOSED_DRAWER.isOpen, false);
  });
});

describe('drawer destinations', () => {
  it('exposes exactly the six implemented destinations', () => {
    assert.deepEqual(
      DRAWER_DESTINATIONS.map((destination) => destination.key),
      ['home', 'calendar', 'workout', 'nutrition', 'progress', 'stats'],
    );
  });

  it('uses unique labels and hrefs', () => {
    assert.equal(new Set(DRAWER_DESTINATIONS.map((item) => item.label)).size, 6);
    assert.equal(new Set(DRAWER_DESTINATIONS.map((item) => item.href)).size, 6);
  });

  it('marks only the day-scoped routes as needing the current day', () => {
    const needingDay = DRAWER_DESTINATIONS.filter((item) => item.needsDay).map(
      (item) => item.key,
    );
    assert.deepEqual(needingDay, ['workout', 'nutrition']);
  });
});

describe('current destination highlighting', () => {
  it('treats the splash route as Home', () => {
    assert.equal(isDestinationActive('/', '/home'), true);
    assert.equal(isDestinationActive('/home', '/home'), true);
    assert.equal(isDestinationActive('/calendar', '/home'), false);
  });

  it('highlights nested routes under their section', () => {
    assert.equal(isDestinationActive('/calendar/2026-11-27', '/calendar'), true);
    assert.equal(isDestinationActive('/workout', '/workout'), true);
    assert.equal(isDestinationActive('/nutrition', '/workout'), false);
  });

  it('does not highlight navigation for preference screens', () => {
    for (const destination of DRAWER_DESTINATIONS) {
      assert.equal(isDestinationActive('/settings', destination.href), false);
      assert.equal(isDestinationActive('/about', destination.href), false);
    }
  });
});
