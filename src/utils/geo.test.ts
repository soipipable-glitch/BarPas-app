import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bearingToCardinalDa,
  calculateBearingDegrees,
  calculateDistanceMeters,
  formatDistance,
  normalizeAngle,
  shortestAngleDelta,
  smoothAngle,
} from './geo.ts';

test('normalizeAngle wraps angles into [0, 360)', () => {
  assert.equal(normalizeAngle(0), 0);
  assert.equal(normalizeAngle(360), 0);
  assert.equal(normalizeAngle(-90), 270);
  assert.equal(normalizeAngle(450), 90);
});

test('shortestAngleDelta picks shortest signed rotation', () => {
  assert.equal(shortestAngleDelta(350, 10), 20);
  assert.equal(shortestAngleDelta(10, 350), -20);
  assert.equal(shortestAngleDelta(0, 180), 180);
});

test('calculateDistanceMeters computes accurate short distance', () => {
  const radhuspladsen = { latitude: 55.6761, longitude: 12.5683 };
  const nyhavn = { latitude: 55.6798, longitude: 12.5913 };
  const dist = calculateDistanceMeters(radhuspladsen, nyhavn);
  assert.ok(dist > 1400 && dist < 1600, `Expected ~1500m, got ${dist}`);
});

test('calculateBearingDegrees points North, East, South, West', () => {
  const origin = { latitude: 55.6761, longitude: 12.5683 };
  assert.ok(Math.abs(calculateBearingDegrees(origin, { latitude: 56.6761, longitude: 12.5683 }) - 0) < 0.1);
  assert.ok(Math.abs(calculateBearingDegrees(origin, { latitude: 55.6761, longitude: 13.5683 }) - 90) < 1);
  assert.ok(Math.abs(calculateBearingDegrees(origin, { latitude: 54.6761, longitude: 12.5683 }) - 180) < 0.1);
  assert.ok(Math.abs(calculateBearingDegrees(origin, { latitude: 55.6761, longitude: 11.5683 }) - 270) < 1);
});

test('formatDistance formats meters and Danish comma kilometers', () => {
  assert.deepEqual(formatDistance(42.4), { value: '42', unit: 'm', full: '42 m' });
  assert.deepEqual(formatDistance(1460), { value: '1,5', unit: 'km', full: '1,5 km' });
  assert.deepEqual(formatDistance(12300), { value: '12', unit: 'km', full: '12 km' });
});

test('bearingToCardinalDa returns Danish cardinal abbreviations', () => {
  assert.equal(bearingToCardinalDa(0), 'N');
  assert.equal(bearingToCardinalDa(45), 'NØ');
  assert.equal(bearingToCardinalDa(90), 'Ø');
  assert.equal(bearingToCardinalDa(225), 'SV');
});

test('smoothAngle wraps cleanly across 359/0 degrees', () => {
  assert.equal(smoothAngle(null, 355, 0.25), 355);
  const smoothed = smoothAngle(355, 5, 0.5);
  assert.equal(smoothed, 0);
});
