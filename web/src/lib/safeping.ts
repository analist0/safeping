/**
 * SafePing Supabase client helpers
 *
 * Covers:
 *   loadFamilyDashboard()    — RPC family_dashboard_view
 *   joinFamilyByCode()       — RPC join_family_by_code
 *   insertAlert()            — RPC insert_alert (backend / admin)
 *   subscribeToFamilyStatus() — Realtime postgres_changes on user_status
 */

import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export interface FamilyMember {
  family_id: string;
  family_name: string;
  user_id: string;
  full_name: string;
  role: 'admin' | 'member' | string;
  status: string | null;
  lat: number | null;
  lng: number | null;
  updated_at: string | null;
}

export interface AlertInput {
  city: string;
  area: string;
  source: string;
  external_id: string;
  started_at: string;        // ISO-8601
  payload?: Record<string, unknown>;
}

export type StatusChangeHandler = (
  change: { user_id: string; status: string; lat: number | null; lng: number | null; updated_at: string }
) => void;

// ─────────────────────────────────────────────
// Error helpers
// ─────────────────────────────────────────────

function rpcError(fnName: string, msg: string): Error {
  const e = new Error(msg);
  e.name = `SupabaseRPCError(${fnName})`;
  return e;
}

const KNOWN_CODES: Record<string, string> = {
  not_authenticated:    'עליך להתחבר כדי להצטרף למשפחה',
  family_not_found:     'קוד ההזמנה לא נמצא — בדוק שוב',
  insufficient_privilege: 'אין הרשאה לבצע פעולה זו',
};

function friendly(message: string): string {
  for (const [key, val] of Object.entries(KNOWN_CODES)) {
    if (message.toLowerCase().includes(key)) return val;
  }
  return message;
}

// ─────────────────────────────────────────────
// 1. loadFamilyDashboard
// ─────────────────────────────────────────────

/**
 * Returns all members of a family with their current status + GPS.
 * Requires the caller to be a member of the family (enforced by RPC).
 */
export async function loadFamilyDashboard(familyId: string): Promise<FamilyMember[]> {
  const { data, error } = await supabase
    .rpc('family_dashboard_view', { p_family_id: familyId });

  if (error) throw rpcError('family_dashboard_view', error.message);
  return (data ?? []) as FamilyMember[];
}

// ─────────────────────────────────────────────
// 2. joinFamilyByCode
// ─────────────────────────────────────────────

/**
 * Joins the authenticated user to a family by invite code.
 * Idempotent — calling again when already a member is safe.
 * Returns the family_id string on success.
 */
export async function joinFamilyByCode(code: string): Promise<string> {
  const { data, error } = await supabase
    .rpc('join_family_by_code', { code: code.trim().toUpperCase() });

  if (error) throw rpcError('join_family_by_code', friendly(error.message));
  if (!data) throw rpcError('join_family_by_code', 'No family_id returned');
  return data as string;
}

// ─────────────────────────────────────────────
// 3. insertAlert  (backend worker / admin only)
// ─────────────────────────────────────────────

/**
 * Upserts an alert with deduplication by (source, external_id).
 * Designed to be called from a server-side worker with the
 * service-role key, or from an authenticated admin client.
 * Returns the alert UUID.
 */
export async function insertAlert(alert: AlertInput): Promise<string> {
  const { data, error } = await supabase.rpc('insert_alert', {
    city:        alert.city,
    area:        alert.area,
    source:      alert.source,
    external_id: alert.external_id,
    started_at:  alert.started_at,
    payload:     alert.payload ?? {},
  });

  if (error) throw rpcError('insert_alert', friendly(error.message));
  if (!data) throw rpcError('insert_alert', 'No alert id returned');
  return data as string;
}

// ─────────────────────────────────────────────
// 4. subscribeToFamilyStatus
// ─────────────────────────────────────────────

/**
 * Opens a Supabase Realtime channel that fires `onUpdate` whenever
 * any member of the family changes their status or location.
 *
 * Returns the channel so the caller can unsubscribe:
 *   const ch = subscribeToFamilyStatus(id, handler);
 *   // later:
 *   supabase.removeChannel(ch);
 *
 * Uses postgres_changes (no manual broadcast needed — the DB
 * trigger fires automatically on every user_status INSERT/UPDATE).
 */
export function subscribeToFamilyStatus(
  familyId: string,
  onUpdate: StatusChangeHandler,
): RealtimeChannel {
  const channel = supabase
    .channel(`family-status:${familyId}`)
    .on(
      // Cast required until @supabase/supabase-js types land this overload
      'postgres_changes' as Parameters<typeof channel.on>[0],
      {
        event:  '*',          // INSERT + UPDATE
        schema: 'public',
        table:  'user_status',
        filter: `family_id=eq.${familyId}`,
      },
      (payload: { new: Record<string, unknown> }) => {
        const row = payload.new;
        onUpdate({
          user_id:    row.user_id    as string,
          status:     row.status     as string,
          lat:        row.lat        as number | null,
          lng:        row.lng        as number | null,
          updated_at: row.updated_at as string,
        });
      },
    )
    .subscribe();

  return channel;
}

// ─────────────────────────────────────────────
// 5. Usage example (remove before production)
// ─────────────────────────────────────────────
//
// import { loadFamilyDashboard, joinFamilyByCode, subscribeToFamilyStatus } from './safeping';
//
// // Load dashboard
// const members = await loadFamilyDashboard('family-uuid-here');
//
// // Join by code
// const familyId = await joinFamilyByCode('ABC123');
//
// // Subscribe — remember to unsubscribe on component unmount
// const ch = subscribeToFamilyStatus(familyId, (change) => {
//   console.log('status update:', change);
// });
// return () => { supabase.removeChannel(ch); };
