import { useEffect, useRef } from 'react';
import { api } from '../services/api';
import type { GeoPosition } from './useGeolocation';
import { haversineKm } from './useGeolocation';

const BROADCAST_INTERVAL_MS = 5000;
/** Skip broadcast if user moved less than 5 metres since last ping. */
const MIN_MOVE_KM = 0.005;

/**
 * Continuously POSTs GPS position to /location/ping while the user's status is
 * HEADING_TO_SHELTER. Stops automatically when status changes or component unmounts.
 * Other family members receive these pings via Supabase Realtime 'location_ping' events.
 * Skips the broadcast if the user has not moved more than MIN_MOVE_KM since the last ping.
 */
export function useLocationBroadcast(
  status: string | null,
  position: GeoPosition | null
): void {
  // Keep a ref to the latest position so the interval closure never goes stale.
  const posRef = useRef<GeoPosition | null>(position);
  const lastBroadcastRef = useRef<{ lat: number; lng: number } | null>(null);
  useEffect(() => { posRef.current = position; }, [position]);

  useEffect(() => {
    if (status !== 'HEADING_TO_SHELTER') {
      lastBroadcastRef.current = null;
      return;
    }

    const tick = async () => {
      const pos = posRef.current;
      if (!pos) return;

      // Skip if user hasn't moved enough since last broadcast
      const last = lastBroadcastRef.current;
      if (last && haversineKm(pos.lat, pos.lng, last.lat, last.lng) < MIN_MOVE_KM) return;

      try {
        await api.postLocation(pos.lat, pos.lng, pos.city ?? undefined);
        lastBroadcastRef.current = { lat: pos.lat, lng: pos.lng };
      } catch {
        // Silently ignore — location broadcast is best-effort
      }
    };

    // Fire once immediately, then every BROADCAST_INTERVAL_MS
    tick();
    const id = setInterval(tick, BROADCAST_INTERVAL_MS);
    return () => clearInterval(id);
  }, [status]); // Only re-register when status changes; posRef handles live position.
}
