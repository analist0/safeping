import React, { useState } from 'react';

interface LocationPermissionModalProps {
  onGranted: () => void;
  onDismiss: () => void;
}

export function LocationPermissionModal({ onGranted, onDismiss }: LocationPermissionModalProps) {
  const [status, setStatus] = useState<'idle' | 'requesting' | 'denied'>('idle');

  const requestPermission = () => {
    if (!navigator.geolocation) {
      setStatus('denied');
      return;
    }
    setStatus('requesting');
    navigator.geolocation.getCurrentPosition(
      () => { onGranted(); },
      () => { setStatus('denied'); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'rgba(3,7,18,0.92)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '0 20px',
      direction: 'rtl',
    }}>
      <div style={{
        background: 'linear-gradient(135deg, rgba(14,165,233,0.08) 0%, rgba(3,7,18,0.98) 100%)',
        border: '1px solid rgba(14,165,233,0.25)',
        borderRadius: 20,
        padding: '36px 28px',
        maxWidth: 380,
        width: '100%',
        textAlign: 'center',
        boxShadow: '0 0 60px rgba(14,165,233,0.15), 0 24px 48px rgba(0,0,0,0.6)',
        animation: 'modalPop 0.3s cubic-bezier(0.34,1.56,0.64,1)',
      }}>
        {/* Shield icon with pulse */}
        <div style={{ position: 'relative', display: 'inline-block', marginBottom: 20 }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'rgba(14,165,233,0.12)',
            border: '2px solid rgba(14,165,233,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 32, margin: '0 auto',
            animation: 'locPulse 2s ease-in-out infinite',
          }}>📍</div>
          <div style={{
            position: 'absolute', inset: -8, borderRadius: '50%',
            border: '1px solid rgba(14,165,233,0.2)',
            animation: 'locPulse 2s ease-in-out infinite 0.5s',
          }} />
        </div>

        <h2 style={{ fontSize: 20, fontWeight: 700, color: '#f1f5f9', marginBottom: 10, fontFamily: 'Heebo, sans-serif' }}>
          גישה למיקום
        </h2>

        <p style={{ fontSize: 14, color: '#94a3b8', lineHeight: 1.6, marginBottom: 8, fontFamily: 'Heebo, sans-serif' }}>
          SafePing צריך את מיקומך כדי:
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24, textAlign: 'right' }}>
          {[
            { icon: '🗺️', text: 'להציג אותך על המפה המשפחתית' },
            { icon: '🏃', text: 'לשדר מיקום חי בדרך למקלט' },
            { icon: '🛡️', text: 'לזהות הגעה אוטומטית למקלט' },
            { icon: '🏠', text: 'לסמן את הבית ואת המקלט שלך' },
          ].map(({ icon, text }) => (
            <div key={text} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              background: 'rgba(14,165,233,0.06)', borderRadius: 10,
              padding: '8px 12px', border: '1px solid rgba(14,165,233,0.1)',
            }}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>{icon}</span>
              <span style={{ fontSize: 13, color: '#cbd5e1', fontFamily: 'Heebo, sans-serif' }}>{text}</span>
            </div>
          ))}
        </div>

        {status === 'denied' && (
          <div style={{
            background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.3)',
            borderRadius: 10, padding: '10px 14px', marginBottom: 16, fontSize: 13, color: '#f87171',
            fontFamily: 'Heebo, sans-serif',
          }}>
            ⚠️ ההרשאה נדחתה. אפשר מיקום בהגדרות הדפדפן.
          </div>
        )}

        <button
          onClick={requestPermission}
          disabled={status === 'requesting'}
          style={{
            width: '100%', padding: '13px 24px', borderRadius: 12, border: 'none',
            background: status === 'requesting'
              ? 'rgba(14,165,233,0.3)'
              : 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
            color: 'white', fontSize: 15, fontWeight: 700, cursor: status === 'requesting' ? 'default' : 'pointer',
            fontFamily: 'Heebo, sans-serif', marginBottom: 10, transition: 'all 0.2s',
            boxShadow: status === 'requesting' ? 'none' : '0 4px 20px rgba(14,165,233,0.35)',
          }}
        >
          {status === 'requesting' ? '⏳ מבקש הרשאה...' : '📍 אפשר מיקום'}
        </button>

        <button
          onClick={onDismiss}
          style={{
            width: '100%', padding: '10px', borderRadius: 10,
            background: 'transparent', border: '1px solid rgba(148,163,184,0.2)',
            color: '#64748b', fontSize: 13, cursor: 'pointer',
            fontFamily: 'Heebo, sans-serif', transition: 'all 0.15s',
          }}
        >
          דלג בינתיים
        </button>
      </div>

      <style>{`
        @keyframes modalPop {
          from { opacity: 0; transform: scale(0.85); }
          to   { opacity: 1; transform: scale(1); }
        }
        @keyframes locPulse {
          0%,100% { opacity: 0.6; transform: scale(1); }
          50%      { opacity: 1;   transform: scale(1.08); }
        }
      `}</style>
    </div>
  );
}
