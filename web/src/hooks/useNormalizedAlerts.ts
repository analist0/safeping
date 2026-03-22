/**
 * useNormalizedAlerts
 *
 * Aggregates alerts from two sources:
 *   1. REST polling (via api.getAlerts)
 *   2. Supabase Realtime postgres_changes + broadcast
 *
 * Both are normalised into NormalizedAlert and deduplicated:
 *   - Same city within 60 s  →  one record (earliest started_at wins)
 *   - Expired alerts (active=false AND older than VISIBLE_AFTER_MS) are hidden
 *
 * The hook also tracks the single "most urgent" alert for the timer.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../services/api';
import type { Alert } from '../services/api';
import { supabase } from '../lib/supabase';

// Keep last alert visible for 2 minutes after it becomes inactive
const VISIBLE_AFTER_MS = 2 * 60 * 1000;

// Deduplicate window: same city within 60 s = same event
const DEDUP_WINDOW_MS = 60 * 1000;

export interface NormalizedAlert {
  /** Stable dedup key — city + bucket (floor to nearest 60 s) */
  id: string;
  city: string;
  started_at: string;   // ISO — earliest timestamp seen for this event
  source: 'polling' | 'realtime' | 'broadcast';
  active: boolean;
  title?: string;
  raw?: Alert;
}

function normalise(alert: Alert, source: NormalizedAlert['source']): NormalizedAlert[] {
  const cities = (alert.location || '')
    .split(',')
    .map(c => c.trim())
    .filter(Boolean);

  // Round down to the nearest 60-second bucket for dedup key
  const bucket = Math.floor(new Date(alert.timestamp).getTime() / DEDUP_WINDOW_MS);

  return cities.map(city => ({
    id:         `${city}::${bucket}`,
    city,
    started_at: alert.timestamp,
    source,
    active:     alert.active,
    title:      alert.title || undefined,
    raw:        alert,
  }));
}

function merge(
  existing: Map<string, NormalizedAlert>,
  incoming: NormalizedAlert[],
): Map<string, NormalizedAlert> {
  const next = new Map(existing);
  for (const a of incoming) {
    const prev = next.get(a.id);
    if (!prev) {
      next.set(a.id, a);
    } else {
      // Keep earliest started_at, prefer active=true, prefer higher-fidelity source
      const earlierTime =
        new Date(a.started_at).getTime() < new Date(prev.started_at).getTime()
          ? a
          : prev;
      next.set(a.id, {
        ...prev,
        started_at: earlierTime.started_at,
        active: prev.active || a.active,
        source: a.source === 'realtime' || a.source === 'broadcast' ? a.source : prev.source,
      });
    }
  }
  return next;
}

function isVisible(alert: NormalizedAlert): boolean {
  if (alert.active) return true;
  return (
    Date.now() - new Date(alert.started_at).getTime() < VISIBLE_AFTER_MS
  );
}

export interface UseNormalizedAlertsResult {
  alerts: NormalizedAlert[];
  /** Most recent active alert, sorted by started_at desc — used for the timer */
  latestActive: NormalizedAlert | null;
  loading: boolean;
  lastUpdated: Date | null;
}

export function useNormalizedAlerts(): UseNormalizedAlertsResult {
  const storeRef = useRef<Map<string, NormalizedAlert>>(new Map());
  const [alerts, setAlerts] = useState<NormalizedAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const flush = useCallback(() => {
    const visible = [...storeRef.current.values()]
      .filter(isVisible)
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return new Date(b.started_at).getTime() - new Date(a.started_at).getTime();
      });
    setAlerts(visible);
    setLastUpdated(new Date());
  }, []);

  // ── Source 1: REST polling ──────────────────────────────────────────────
  const poll = useCallback(async () => {
    try {
      const data = await api.getAlerts(false);
      const incoming = data.alerts.flatMap(a => normalise(a, 'polling'));
      storeRef.current = merge(storeRef.current, incoming);
      flush();
    } catch { /* network error — keep stale state */ }
    finally { setLoading(false); }
  }, [flush]);

  useEffect(() => {
    poll();
    const id = setInterval(poll, 10_000);
    return () => clearInterval(id);
  }, [poll]);

  // ── Source 2: Supabase Realtime ─────────────────────────────────────────
  useEffect(() => {
    const handleRow = (row: Record<string, unknown>, source: NormalizedAlert['source']) => {
      const alert = row as unknown as Alert;
      const incoming = normalise(alert, source);
      storeRef.current = merge(storeRef.current, incoming);
      flush();
    };

    const channel = supabase
      .channel('alerts-normalised')
      .on(
        'postgres_changes' as Parameters<typeof supabase.channel>[0] extends never ? never : any,
        { event: 'INSERT', schema: 'public', table: 'alerts' },
        ({ new: row }: any) => handleRow(row as Record<string, unknown>, 'realtime'),
      )
      .on('broadcast', { event: 'new_alert' }, ({ payload }) =>
        handleRow(payload as Record<string, unknown>, 'broadcast'),
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [flush]);

  const latestActive = alerts.find(a => a.active) ?? null;

  return { alerts, latestActive, loading, lastUpdated };
}
