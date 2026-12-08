import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import type { Bar, BarWithDistance, Coordinates } from '../types/bar';
import { fetchNearbyBars } from '../services/overpass';
import {
  calculateBearingDegrees,
  calculateDistanceMeters,
  normalizeAngle,
} from '../utils/geo';

export type PermissionStatus = 'checking' | 'granted' | 'denied';

export interface BarCompassState {
  permissionStatus: PermissionStatus;
  userCoords: Coordinates | null;
  headingDegrees: number | null;
  bars: BarWithDistance[];
  selectedBar: BarWithDistance | null;
  isLoadingBars: boolean;
  errorMessage: string | null;
  selectBar: (barId: string) => void;
  refreshBars: () => Promise<void>;
  requestPermission: () => Promise<void>;
}

const REFETCH_DISTANCE_METERS = 150;
const ARRIVED_DISTANCE_METERS = 25;

export function useBarCompass(): BarCompassState {
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('checking');
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [headingDegrees, setHeadingDegrees] = useState<number | null>(null);
  const [rawBars, setRawBars] = useState<Bar[]>([]);
  const [selectedBarId, setSelectedBarId] = useState<string | null>(null);
  const [isLoadingBars, setIsLoadingBars] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const lastFetchCoordsRef = useRef<Coordinates | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isFetchingRef = useRef<boolean>(false);
  const arrivedHapticSentRef = useRef<string | null>(null);

  const loadBars = useCallback(async (coords: Coordinates, force = false) => {
    if (!force && isFetchingRef.current) {
      return;
    }
    if (!force && lastFetchCoordsRef.current) {
      const moved = calculateDistanceMeters(lastFetchCoordsRef.current, coords);
      if (moved < REFETCH_DISTANCE_METERS) {
        return;
      }
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    isFetchingRef.current = true;

    setIsLoadingBars(true);
    setErrorMessage(null);

    try {
      const found = await fetchNearbyBars(coords, controller.signal);
      if (controller.signal.aborted) return;

      lastFetchCoordsRef.current = coords;
      setRawBars(found);
      if (found.length === 0) {
        setErrorMessage('Ingen barer fundet inden for 5 km.');
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      console.warn('BarPas fetchNearbyBars error:', err);
      const message =
        err instanceof Error && err.message !== 'Aborted'
          ? 'Kunne ikke hente barer. Tjek din internetforbindelse.'
          : null;
      if (message) {
        setErrorMessage(message);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        isFetchingRef.current = false;
      }
      if (!controller.signal.aborted) {
        setIsLoadingBars(false);
      }
    }
  }, []);

  const requestPermission = useCallback(async () => {
    setPermissionStatus('checking');
    setErrorMessage(null);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === Location.PermissionStatus.GRANTED) {
      setPermissionStatus('granted');
    } else {
      setPermissionStatus('denied');
    }
  }, []);

  useEffect(() => {
    void requestPermission();
  }, [requestPermission]);

  useEffect(() => {
    if (permissionStatus !== 'granted') return;

    let isMounted = true;
    let positionSub: Location.LocationSubscription | null = null;
    let headingSub: Location.LocationSubscription | null = null;

    const startTracking = async () => {
      try {
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (isMounted && lastKnown) {
          const coords = {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
          };
          setUserCoords(coords);
          void loadBars(coords);
        }

        positionSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            distanceInterval: 3,
            timeInterval: 2000,
          },
          (loc) => {
            if (!isMounted) return;
            const coords = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            };
            setUserCoords(coords);
            void loadBars(coords);
          }
        );

        headingSub = await Location.watchHeadingAsync((heading) => {
          if (!isMounted) return;
          const rawHeading =
            heading.trueHeading >= 0 ? heading.trueHeading : heading.magHeading;
          if (typeof rawHeading === 'number' && !Number.isNaN(rawHeading)) {
            setHeadingDegrees(normalizeAngle(rawHeading));
          }
        });
      } catch {
        if (isMounted) {
          setErrorMessage('Kunne ikke starte GPS eller kompas på enheden.');
        }
      }
    };

    void startTracking();

    return () => {
      isMounted = false;
      positionSub?.remove();
      headingSub?.remove();
      abortControllerRef.current?.abort();
    };
  }, [permissionStatus, loadBars]);

  const bars = useMemo<BarWithDistance[]>(() => {
    if (!userCoords) return [];
    return rawBars
      .map((bar) => ({
        ...bar,
        distanceMeters: calculateDistanceMeters(userCoords, bar),
        bearingDegrees: calculateBearingDegrees(userCoords, bar),
      }))
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [rawBars, userCoords]);

  const selectedBar = useMemo<BarWithDistance | null>(() => {
    if (bars.length === 0) return null;
    if (selectedBarId) {
      const match = bars.find((b) => b.id === selectedBarId);
      if (match) return match;
    }
    return bars[0];
  }, [bars, selectedBarId]);

  useEffect(() => {
    if (
      selectedBar &&
      selectedBar.distanceMeters <= ARRIVED_DISTANCE_METERS &&
      arrivedHapticSentRef.current !== selectedBar.id
    ) {
      arrivedHapticSentRef.current = selectedBar.id;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [selectedBar]);

  const selectBar = useCallback((barId: string) => {
    setSelectedBarId(barId);
    void Haptics.selectionAsync();
  }, []);

  const refreshBars = useCallback(async () => {
    if (!userCoords) return;
    await loadBars(userCoords, true);
  }, [userCoords, loadBars]);

  return {
    permissionStatus,
    userCoords,
    headingDegrees,
    bars,
    selectedBar,
    isLoadingBars,
    errorMessage,
    selectBar,
    refreshBars,
    requestPermission,
  };
}
