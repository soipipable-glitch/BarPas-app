import type { Bar, BarCategory, Coordinates } from '../types/bar';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const OVERPASS_TIMEOUT_MS = 6500;
const FAST_API_TIMEOUT_MS = 8000;

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: {
    lat: number;
    lon: number;
  };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
  remark?: string;
}

interface NominatimItem {
  osm_type?: string;
  osm_id?: number;
  lat: string;
  lon: string;
  category?: string;
  type?: string;
  name?: string;
  display_name?: string;
  address?: {
    road?: string;
    house_number?: string;
    city?: string;
    town?: string;
    village?: string;
  };
  extratags?: {
    opening_hours?: string;
  };
}

interface PhotonResponse {
  features?: Array<{
    geometry?: {
      coordinates?: [number, number];
    };
    properties?: {
      osm_type?: string;
      osm_id?: number;
      osm_key?: string;
      osm_value?: string;
      name?: string;
      street?: string;
      housenumber?: string;
      city?: string;
    };
  }>;
}

function mapCategory(amenity?: string): BarCategory {
  switch (amenity) {
    case 'pub':
      return 'Pub';
    case 'biergarten':
      return 'Biergarten';
    case 'nightclub':
      return 'Natklub';
    case 'bar':
    default:
      return 'Bar';
  }
}

function formatAddress(tags?: Record<string, string>): string | undefined {
  if (!tags) return undefined;
  const street = tags['addr:street'];
  const houseNumber = tags['addr:housenumber'];
  if (street && houseNumber) {
    return `${street} ${houseNumber}`;
  }
  if (street) {
    return street;
  }
  return tags['addr:city'] || undefined;
}

function buildViewbox(coords: Coordinates, radiusMeters: number): {
  west: number;
  north: number;
  east: number;
  south: number;
} {
  const latDelta = radiusMeters / 111320;
  const cosLat = Math.max(0.1, Math.cos((coords.latitude * Math.PI) / 180));
  const lonDelta = radiusMeters / (111320 * cosLat);
  return {
    west: coords.longitude - lonDelta,
    north: coords.latitude + latDelta,
    east: coords.longitude + lonDelta,
    south: coords.latitude - latDelta,
  };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit,
  timeoutMs: number,
  outerSignal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const onOuterAbort = () => controller.abort();
  outerSignal?.addEventListener('abort', onOuterAbort);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const text = await response.text();
    const trimmed = text.trimStart();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      throw new Error('Non-JSON response');
    }

    return JSON.parse(text) as T;
  } finally {
    clearTimeout(timeoutId);
    outerSignal?.removeEventListener('abort', onOuterAbort);
  }
}

async function fetchFromOverpass(
  coords: Coordinates,
  radiusMeters: number,
  signal?: AbortSignal
): Promise<Bar[]> {
  const query = `
[out:json][timeout:6];
(
  node["amenity"~"^(bar|pub|biergarten|nightclub)$"](around:${radiusMeters},${coords.latitude},${coords.longitude});
  way["amenity"~"^(bar|pub|biergarten|nightclub)$"](around:${radiusMeters},${coords.latitude},${coords.longitude});
);
out center tags;
`.trim();

  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (signal?.aborted) throw new Error('Aborted');
    try {
      const data = await fetchJsonWithTimeout<OverpassResponse>(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            Accept: 'application/json',
            'User-Agent': 'BarPas/1.0 (Android)',
          },
          body: `data=${encodeURIComponent(query)}`,
        },
        OVERPASS_TIMEOUT_MS,
        signal
      );

      if (data.remark && (!data.elements || data.elements.length === 0)) {
        continue;
      }

      const bars = parseOverpassElements(data.elements ?? []);
      if (bars.length > 0) return bars;
    } catch {
      // Try next Overpass mirror
    }
  }

  return [];
}

async function fetchFromNominatim(
  coords: Coordinates,
  radiusMeters: number,
  signal?: AbortSignal
): Promise<Bar[]> {
  const { west, north, east, south } = buildViewbox(coords, radiusMeters);
  const queries = ['bar', 'pub', 'cocktail'];
  const bars: Bar[] = [];
  const seen = new Set<string>();

  const results = await Promise.allSettled(
    queries.map((q) => {
      const url =
        `https://nominatim.openstreetmap.org/search` +
        `?q=${encodeURIComponent(q)}` +
        `&format=jsonv2&addressdetails=1&extratags=1` +
        `&viewbox=${west},${north},${east},${south}&bounded=1&limit=25`;
      return fetchJsonWithTimeout<NominatimItem[]>(
        url,
        {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'BarPas/1.0 (Android)',
          },
        },
        FAST_API_TIMEOUT_MS,
        signal
      );
    })
  );

  for (const res of results) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value) {
      if (
        item.category !== 'amenity' ||
        !item.type ||
        !['bar', 'pub', 'biergarten', 'nightclub'].includes(item.type)
      ) {
        continue;
      }

      const lat = Number.parseFloat(item.lat);
      const lon = Number.parseFloat(item.lon);
      if (Number.isNaN(lat) || Number.isNaN(lon)) continue;

      const id =
        item.osm_type && item.osm_id
          ? `${item.osm_type}-${item.osm_id}`
          : `nom-${lat.toFixed(5)}-${lon.toFixed(5)}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const road = item.address?.road;
      const house = item.address?.house_number;
      const address =
        road && house
          ? `${road} ${house}`
          : road || item.address?.city || item.address?.town || item.address?.village;

      const category = mapCategory(item.type);
      const name =
        item.name?.trim() ||
        item.display_name?.split(',')[0]?.trim() ||
        `Unavngivet ${category.toLowerCase()}`;

      bars.push({
        id,
        name,
        category,
        latitude: lat,
        longitude: lon,
        address,
        openingHours: item.extratags?.opening_hours,
      });
    }
  }

  return bars;
}

async function fetchFromPhoton(
  coords: Coordinates,
  signal?: AbortSignal
): Promise<Bar[]> {
  const tags = ['amenity:bar', 'amenity:pub'];
  const bars: Bar[] = [];
  const seen = new Set<string>();

  const results = await Promise.allSettled(
    tags.map((tag) => {
      const url =
        `https://photon.komoot.io/api/?q=bar` +
        `&lat=${coords.latitude}&lon=${coords.longitude}` +
        `&limit=20&osm_tag=${encodeURIComponent(tag)}`;
      return fetchJsonWithTimeout<PhotonResponse>(
        url,
        {
          headers: {
            Accept: 'application/json',
          },
        },
        FAST_API_TIMEOUT_MS,
        signal
      );
    })
  );

  for (const res of results) {
    if (res.status !== 'fulfilled') continue;
    for (const feature of res.value.features ?? []) {
      const coordsPair = feature.geometry?.coordinates;
      const props = feature.properties;
      if (!coordsPair || coordsPair.length < 2 || !props) continue;

      const [lon, lat] = coordsPair;
      const osmType = props.osm_type === 'W' ? 'way' : props.osm_type === 'R' ? 'relation' : 'node';
      const id = props.osm_id ? `${osmType}-${props.osm_id}` : `pho-${lat.toFixed(5)}-${lon.toFixed(5)}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const category = mapCategory(props.osm_value);
      const address =
        props.street && props.housenumber
          ? `${props.street} ${props.housenumber}`
          : props.street || props.city;

      bars.push({
        id,
        name: props.name?.trim() || `Unavngivet ${category.toLowerCase()}`,
        category,
        latitude: lat,
        longitude: lon,
        address,
      });
    }
  }

  return bars;
}

/**
 * Fetches nearby bars, pubs, biergartens, and nightclubs from OpenStreetMap.
 * Queries Overpass and Nominatim in parallel (with Photon as fallback) so results
 * arrive quickly even when Overpass servers are overloaded.
 */
export async function fetchNearbyBars(
  coords: Coordinates,
  signal?: AbortSignal
): Promise<Bar[]> {
  const radii = [2500, 6000];

  for (const radius of radii) {
    if (signal?.aborted) throw new Error('Aborted');

    const [overpassRes, nominatimRes] = await Promise.allSettled([
      fetchFromOverpass(coords, radius, signal),
      fetchFromNominatim(coords, radius, signal),
    ]);

    const merged = new Map<string, Bar>();
    if (nominatimRes.status === 'fulfilled') {
      for (const bar of nominatimRes.value) {
        merged.set(bar.id, bar);
      }
    }
    if (overpassRes.status === 'fulfilled') {
      // Overpass has richer tags (e.g. opening_hours), so let it overwrite matching IDs
      for (const bar of overpassRes.value) {
        merged.set(bar.id, bar);
      }
    }

    if (merged.size > 0) {
      return Array.from(merged.values());
    }
  }

  // Final fallback via Photon
  const photonBars = await fetchFromPhoton(coords, signal);
  if (photonBars.length > 0) {
    return photonBars;
  }

  return [];
}

export function parseOverpassElements(elements: OverpassElement[]): Bar[] {
  const seen = new Set<string>();
  const bars: Bar[] = [];

  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (typeof lat !== 'number' || typeof lon !== 'number') {
      continue;
    }

    const id = `${el.type}-${el.id}`;
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);

    const tags = el.tags ?? {};
    const category = mapCategory(tags.amenity);
    const name = tags.name?.trim() || `Unavngivet ${category.toLowerCase()}`;

    bars.push({
      id,
      name,
      category,
      latitude: lat,
      longitude: lon,
      address: formatAddress(tags),
      openingHours: tags.opening_hours,
    });
  }

  return bars;
}
