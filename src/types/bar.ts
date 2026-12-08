export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type BarCategory = 'Bar' | 'Pub' | 'Biergarten' | 'Natklub';

export interface Bar {
  id: string;
  name: string;
  category: BarCategory;
  latitude: number;
  longitude: number;
  address?: string;
  openingHours?: string;
}

export interface BarWithDistance extends Bar {
  distanceMeters: number;
  bearingDegrees: number;
}
