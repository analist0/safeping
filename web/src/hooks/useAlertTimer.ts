/**
 * useAlertTimer
 *
 * Tracks elapsed seconds since the most recent alert started and derives
 * the current safety phase from that time.
 *
 * State machine:
 *   0–15 s   → 'run_to_shelter'   (RUN NOW)
 *  15–90 s   → 'stay_inside'      (STAY INSIDE)
 *  90+ s     → 'safe_to_exit'     (SAFE TO EXIT — CAUTION)
 *
 * The timer resets only when `startedAt` changes to a genuinely newer value.
 * If `startedAt` is null (no active alert) the hook returns phase = null.
 */

import { useState, useEffect, useRef } from 'react';

export type AlertPhase = 'run_to_shelter' | 'stay_inside' | 'safe_to_exit';

export interface AlertTimerResult {
  /** Seconds elapsed since the alert started. */
  seconds: number;
  /** Current safety phase, or null when no alert is active. */
  phase: AlertPhase | null;
  /**
   * Seconds remaining until the NEXT phase boundary.
   * • run_to_shelter → remaining until 15 s
   * • stay_inside    → remaining until 90 s  (= Math.max(0, 90 - seconds))
   * • safe_to_exit   → 0 (no next boundary)
   */
  phaseRemaining: number;
  /** Human-readable Hebrew instruction for the current phase. */
  instruction: string;
  /** Tailwind-style hex color for the phase (red / amber / green). */
  color: string;
}

const PHASE_RUN_END  = 15;   // seconds
const PHASE_STAY_END = 90;   // seconds

function derivePhase(seconds: number): AlertPhase {
  if (seconds < PHASE_RUN_END)  return 'run_to_shelter';
  if (seconds < PHASE_STAY_END) return 'stay_inside';
  return 'safe_to_exit';
}

function phaseRemaining(seconds: number, phase: AlertPhase): number {
  if (phase === 'run_to_shelter') return Math.max(0, PHASE_RUN_END  - seconds);
  if (phase === 'stay_inside')    return Math.max(0, PHASE_STAY_END - seconds);
  return 0;
}

const PHASE_META: Record<AlertPhase, { instruction: string; color: string }> = {
  run_to_shelter: { instruction: 'רוץ למקלט!',              color: '#dc2626' },
  stay_inside:    { instruction: 'הישאר במקלט',             color: '#d97706' },
  safe_to_exit:   { instruction: 'ניתן לצאת — בזהירות',    color: '#16a34a' },
};

export function useAlertTimer(startedAt: string | null): AlertTimerResult {
  const [seconds, setSeconds] = useState<number>(() => {
    if (!startedAt) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  });

  // Track whether startedAt changed to a strictly newer timestamp
  const prevStartedAtRef = useRef<string | null>(startedAt);

  useEffect(() => {
    if (!startedAt) {
      setSeconds(0);
      prevStartedAtRef.current = null;
      return;
    }

    const prev = prevStartedAtRef.current;
    const isNewer =
      !prev || new Date(startedAt).getTime() > new Date(prev).getTime();

    if (isNewer) {
      // Reset counter from the alert's origin time
      const elapsed = Math.max(
        0,
        Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000),
      );
      setSeconds(elapsed);
      prevStartedAtRef.current = startedAt;
    }

    const id = setInterval(() => {
      setSeconds(Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
    }, 1000);

    return () => clearInterval(id);
  }, [startedAt]);

  if (!startedAt) {
    return { seconds: 0, phase: null, phaseRemaining: 0, instruction: '', color: '' };
  }

  const phase    = derivePhase(seconds);
  const remaining = phaseRemaining(seconds, phase);
  const { instruction, color } = PHASE_META[phase];

  return { seconds, phase, phaseRemaining: remaining, instruction, color };
}
