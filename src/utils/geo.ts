import type { Coordinates } from '../types/bar';

const EARTH_RADIUS_METERS = 6371000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

/**
 * Normalizes any angle in degrees into the [0, 360) range.
 */
export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/**
 * Returns the shortest signed angular difference from `fromDeg` to `toDeg` in (-180, 180].
 * Used to avoid 359° -> 0° wrap-around jumps in compass animations.
 */
export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  const diff = normalizeAngle(toDeg - fromDeg);
  return diff > 180 ? diff - 360 : diff;
}

/**
 * Smooths an angle toward `targetDeg` using shortest-path exponential smoothing.
 * `factor` in (0, 1]: smaller = smoother/more damped, larger = faster response.
 */
export function smoothAngle(
  previousDeg: number | null,
  targetDeg: number,
  factor = 0.25
): number {
  const normalizedTarget = normalizeAngle(targetDeg);
  if (previousDeg === null) {
    return normalizedTarget;
  }
  const delta = shortestAngleDelta(previousDeg, normalizedTarget);
  if (Math.abs(delta) < 0.2) {
    return previousDeg;
  }
  return normalizeAngle(previousDeg + delta * factor);
}

/**
 * Calculates great-circle distance in meters between two coordinates using the Haversine formula.
 */
export function calculateDistanceMeters(from: Coordinates, to: Coordinates): number {
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const deltaLat = toRadians(to.latitude - from.latitude);
  const deltaLon = toRadians(to.longitude - from.longitude);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Calculates initial forward azimuth (bearing) in degrees [0, 360) from `from` to `to`.
 * 0° = North, 90° = East, 180° = South, 270° = West.
 */
export function calculateBearingDegrees(from: Coordinates, to: Coordinates): number {
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const deltaLon = toRadians(to.longitude - from.longitude);

  const y = Math.sin(deltaLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon);

  return normalizeAngle(toDegrees(Math.atan2(y, x)));
}

/**
 * Formats a distance in meters into a readable Danish string and split parts.
 */
export function formatDistance(meters: number): {
  value: string;
  unit: string;
  full: string;
} {
  if (meters < 1000) {
    const rounded = Math.max(1, Math.round(meters));
    return {
      value: `${rounded}`,
      unit: 'm',
      full: `${rounded} m`,
    };
  }

  const km = meters / 1000;
  const formatted = km < 10 ? km.toFixed(1).replace('.', ',') : `${Math.round(km)}`;
  return {
    value: formatted,
    unit: 'km',
    full: `${formatted} km`,
  };
}

const CARDINALS_DA = ['N', 'NØ', 'Ø', 'SØ', 'S', 'SV', 'V', 'NV'] as const;

/**
 * Converts a bearing in degrees to a Danish 8-point cardinal direction.
 */
export function bearingToCardinalDa(degrees: number): string {
  const index = Math.round(normalizeAngle(degrees) / 45) % 8;
  return CARDINALS_DA[index];
}
