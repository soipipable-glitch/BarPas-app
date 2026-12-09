import assert from 'node:assert/strict';
import test from 'node:test';
import { getOpenStatus, getOpenStatusEmoji } from './openingHours.ts';

test('getOpenStatus handles missing and 24/7 opening hours', () => {
  assert.equal(getOpenStatus(undefined), 'unknown');
  assert.equal(getOpenStatus(''), 'unknown');
  assert.equal(getOpenStatus('24/7'), 'open');
});

test('getOpenStatus handles standard day and time ranges', () => {
  // Wednesday 2026-12-09 18:00
  const wedEvening = new Date(2026, 11, 9, 18, 0);
  // Wednesday 2026-12-09 10:00
  const wedMorning = new Date(2026, 11, 9, 10, 0);

  assert.equal(getOpenStatus('Mo-Fr 15:00-23:00', wedEvening), 'open');
  assert.equal(getOpenStatus('Mo-Fr 15:00-23:00', wedMorning), 'closed');
});

test('getOpenStatus handles overnight bar hours past midnight', () => {
  // Saturday 2026-12-12 01:30 (Friday night shift 16:00-03:00)
  const satEarlyMorning = new Date(2026, 11, 12, 1, 30);
  // Saturday 2026-12-12 04:00 (after 03:00 close)
  const satLateNight = new Date(2026, 11, 12, 4, 0);

  assert.equal(
    getOpenStatus('Mo-Th 16:00-01:00; Fr-Sa 16:00-03:00', satEarlyMorning),
    'open'
  );
  assert.equal(
    getOpenStatus('Mo-Th 16:00-01:00; Fr-Sa 16:00-03:00', satLateNight),
    'closed'
  );
});

test('getOpenStatus handles off overrides', () => {
  const wedEvening = new Date(2026, 11, 9, 19, 0);
  assert.equal(getOpenStatus('Mo-Su 15:00-23:00; We off', wedEvening), 'closed');
});

test('getOpenStatusEmoji returns requested emojis', () => {
  assert.equal(getOpenStatusEmoji('open'), '🍻');
  assert.equal(getOpenStatusEmoji('closed'), '🫗');
  assert.equal(getOpenStatusEmoji('unknown'), null);
});
