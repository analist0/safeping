/**
 * AlertTimer
 *
 * Large, urgent display of elapsed time + safety phase during an active alert.
 * Mounts with a shake animation on first render (new alert).
 *
 * Props:
 *   startedAt — ISO timestamp of the alert start (or null = nothing shown)
 *   compact   — smaller variant for inline use inside AlertBar
 */

import { useEffect, useRef } from 'react';
import { useAlertTimer } from '../hooks/useAlertTimer';
import type { AlertPhase } from '../hooks/useAlertTimer';

// Inject keyframes once
const STYLE_ID = 'sp-alert-timer-css';
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    @keyframes timerShake {
      0%,100% { transform: translateX(0); }
      20%      { transform: translateX(-6px) rotate(-1deg); }
      40%      { transform: translateX(6px)  rotate(1deg); }
      60%      { transform: translateX(-4px); }
      80%      { transform: translateX(4px); }
    }
    @keyframes timerPulse {
      0%,100% { opacity: 1; }
      50%     { opacity: 0.55; }
    }
    @keyframes phaseSlide {
      from { opacity:0; transform:translateY(-6px); }
      to   { opacity:1; transform:translateY(0); }
    }
    .alert-timer-shake { animation: timerShake 0.55s ease; }
  `;
  document.head.appendChild(s);
}

const PHASE_LABELS: Record<AlertPhase, { he: string; icon: string }> = {
  run_to_shelter: { he: 'רוץ למקלט!',           icon: '🚨' },
  stay_inside:    { he: 'הישאר במקלט',           icon: '🛡️' },
  safe_to_exit:   { he: 'ניתן לצאת — בזהירות', icon: '✅' },
};

interface AlertTimerProps {
  startedAt: string | null;
  compact?: boolean;
}

export function AlertTimer({ startedAt, compact = false }: AlertTimerProps) {
  useEffect(() => { injectStyles(); }, []);

  const { seconds, phase, phaseRemaining, color } = useAlertTimer(startedAt);
  const containerRef = useRef<HTMLDivElement>(null);
  const prevPhaseRef = useRef<AlertPhase | null>(null);

  // Shake the container when the phase changes
  useEffect(() => {
    if (phase && phase !== prevPhaseRef.current && containerRef.current) {
      const el = containerRef.current;
      el.classList.remove('alert-timer-shake');
      void el.offsetWidth; // reflow
      el.classList.add('alert-timer-shake');
      prevPhaseRef.current = phase;
    }
  }, [phase]);

  if (!startedAt || !phase) return null;

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const timeStr = mins > 0
    ? `${mins}:${String(secs).padStart(2, '0')}`
    : String(secs);

  const { he: phaseHe, icon } = PHASE_LABELS[phase];

  // ── Compact variant (for AlertBar) ──────────────────────────────────────
  if (compact) {
    return (
      <div ref={containerRef} style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '0 10px',
        borderRight: '1px solid rgba(255,255,255,0.2)',
        direction: 'rtl',
        flexShrink: 0,
      }}>
        <span style={{ fontSize: 13 }}>{icon}</span>
        <span style={{
          fontFamily: 'monospace',
          fontWeight: 800,
          fontSize: 14,
          color: 'white',
          letterSpacing: '0.05em',
          animation: phase === 'run_to_shelter' ? 'timerPulse 0.8s ease-in-out infinite' : undefined,
        }}>
          {timeStr}
        </span>
        <span style={{
          fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.85)',
          fontFamily: 'Heebo, sans-serif',
        }}>
          {phaseHe}
        </span>
      </div>
    );
  }

  // ── Full variant (for AlertsScreen / DashboardScreen) ───────────────────
  return (
    <div ref={containerRef} style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
      padding: '20px 24px',
      background: `${color}15`,
      border: `2px solid ${color}40`,
      borderRadius: 16,
      direction: 'rtl',
    }}>
      {/* Big elapsed timer */}
      <div style={{
        fontFamily: 'monospace',
        fontWeight: 900,
        fontSize: compact ? 28 : 52,
        color,
        lineHeight: 1,
        letterSpacing: '-0.02em',
        animation: phase === 'run_to_shelter' ? 'timerPulse 0.6s ease-in-out infinite' : undefined,
      }}>
        {timeStr}
        <span style={{ fontSize: '0.35em', fontWeight: 600, color: `${color}99`, marginRight: 4 }}>שניות</span>
      </div>

      {/* Phase instruction */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '6px 16px',
        background: color,
        borderRadius: 999,
        animation: 'phaseSlide 0.3s ease',
      }}>
        <span style={{ fontSize: 16 }}>{icon}</span>
        <span style={{
          fontSize: 15, fontWeight: 800, color: 'white',
          fontFamily: 'Heebo, sans-serif', letterSpacing: '0.03em',
        }}>
          {phaseHe}
        </span>
      </div>

      {/* Phase countdown bar */}
      {phase !== 'safe_to_exit' && (
        <div style={{ width: '100%', textAlign: 'center' }}>
          <div style={{
            height: 4, borderRadius: 2,
            background: `${color}25`,
            overflow: 'hidden',
          }}>
            <div style={{
              height: '100%',
              background: color,
              borderRadius: 2,
              width: `${phase === 'run_to_shelter'
                ? (phaseRemaining / 15) * 100
                : (phaseRemaining / 75) * 100}%`,
              transition: 'width 1s linear',
            }} />
          </div>
          <div style={{
            fontSize: 11, color: `${color}cc`, marginTop: 4,
            fontFamily: 'Heebo, sans-serif',
          }}>
            {phase === 'run_to_shelter'
              ? `${phaseRemaining} שניות לכניסה למקלט`
              : `${Math.max(0, 90 - seconds)} שניות עד לאפשרות יציאה`}
          </div>
        </div>
      )}
    </div>
  );
}
