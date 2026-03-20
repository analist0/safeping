import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../services/api';

export interface GeoPosition {
  lat: number;
  lng: number;
  accuracy: number;
  city: string | null;
}

interface UseGeolocationReturn {
  position: GeoPosition | null;
  error: string | null;
  loading: boolean;
  request: () => void;
}

/** Haversine distance in km. Also used by MapView for distance-to-shelter. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function useGeolocation(): UseGeolocationReturn {
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const lastGeocodeRef = useRef<{ lat: number; lng: number; city: string | null } | null>(null);

  const startWatching = useCallback(() => {
    if (!navigator.geolocation) {
      setError('הדפדפן לא תומך במיקום');
      return;
    }
    setLoading(true);
    setError(null);

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;

        // Only re-geocode if moved >100m from last geocode point
        let city = lastGeocodeRef.current?.city ?? null;
        const prev = lastGeocodeRef.current;
        const movedFar = !prev || haversineKm(prev.lat, prev.lng, lat, lng) > 0.1;
        if (movedFar) {
          city = await api.reverseGeocode(lat, lng);
          lastGeocodeRef.current = { lat, lng, city };
        }

        setPosition({ lat, lng, accuracy, city });
        setLoading(false);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setError('הרשאת מיקום נדחתה');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setError('מיקום לא זמין');
        } else {
          setError('שגיאה בקבלת מיקום');
        }
        setLoading(false);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );
  }, []);

  const request = useCallback(() => {
    if (watchIdRef.current !== null) return; // already watching
    startWatching();
  }, [startWatching]);

  useEffect(() => {
    // Auto-start on mount
    startWatching();
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [startWatching]);

  return { position, error, loading, request };
}
