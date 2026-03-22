import { useEffect, useState, useRef, useCallback } from 'react';
import { api } from '../services/api';
import type { Alert } from '../services/api';
import { supabase } from '../lib/supabase';
import { AlertTimer } from './AlertTimer';

const STYLE_ID = 'sp-alertbar-css';
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    @keyframes alertTicker {
      0%   { transform: translateX(0); }
      100% { transform: translateX(-50%); }
    }
    body.alert-bar-active { padding-top: 36px !important; }
  `;
  document.head.appendChild(s);
}

interface AlertBarProps {
  userCity?: string | null;
}

export function AlertBar({ userCity }: AlertBarProps) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const notifiedRef = useRef<Set<string>>(new Set());
  const permRef = useRef<NotificationPermission>('default');

  useEffect(() => {
    injectStyles();
    if ('Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().then(p => { permRef.current = p; });
      } else {
        permRef.current = Notification.permission;
      }
    }
  }, []);

  const fetchAlerts = useCallback(async () => {
    try {
      const data = await api.getAlerts(true);
      setAlerts(data.alerts);

      if (userCity && data.alerts.length > 0) {
        const userCityLower = userCity.toLowerCase();
        for (const alert of data.alerts) {
          const key = String(alert.id);
          if (notifiedRef.current.has(key)) continue;
          const cities = alert.location.split(',').map(c => c.trim().toLowerCase());
          const match = cities.some(c => c.includes(userCityLower) || userCityLower.includes(c));
          if (match) {
            notifiedRef.current.add(key);
            if ('Notification' in window && permRef.current === 'granted') {
              new Notification('🚨 SafePing — התראה באזורך', {
                body: `${alert.title || 'צבע אדום'} — ${alert.location}`,
              });
            }
          }
        }
      }
    } catch { /* network error — keep previous state */ }
  }, [userCity]);

  // Initial fetch + polling fallback (every 10s)
  useEffect(() => {
    fetchAlerts();
    const id = setInterval(fetchAlerts, 10000);
    return () => clearInterval(id);
  }, [fetchAlerts]);

  // Supabase Realtime — two layers:
  // 1. postgres_changes: fires on any DB INSERT (no manual broadcast needed)
  // 2. broadcast fallback: fires when backend explicitly calls broadcast()
  useEffect(() => {
    const handleNewAlert = (row: Record<string, unknown>) => {
      const alert = row as unknown as Alert;
      setAlerts(prev => {
        if (prev.some(a => a.id === alert.id)) return prev;
        return [alert, ...prev];
      });
      if (userCity && 'Notification' in window && permRef.current === 'granted') {
        const cities = String(alert.location).split(',').map(c => c.trim().toLowerCase());
        if (cities.some(c => c.includes(userCity.toLowerCase()) || userCity.toLowerCase().includes(c))) {
          new Notification('🚨 SafePing — התראה באזורך', {
            body: `${alert.title || 'צבע אדום'} — ${alert.location}`,
          });
        }
      }
    };

    const channel = supabase
      .channel('alerts-realtime')
      .on(
        'postgres_changes' as any,
        { event: 'INSERT', schema: 'public', table: 'alerts' },
        ({ new: row }: any) => handleNewAlert(row)
      )
      .on('broadcast', { event: 'new_alert' }, ({ payload }) => handleNewAlert(payload as Record<string, unknown>))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userCity]);

  const hasAlerts = alerts.length > 0;

  useEffect(() => {
    if (hasAlerts) {
      document.body.classList.add('alert-bar-active');
    } else {
      document.body.classList.remove('alert-bar-active');
    }
    return () => { document.body.classList.remove('alert-bar-active'); };
  }, [hasAlerts]);

  if (!hasAlerts) return null;

  const cities = [...new Set(alerts.flatMap(a => a.location.split(',').map(c => c.trim())))].filter(Boolean);
  const doubled = [...cities, ...cities]; // duplicate for seamless loop

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 9100,
      height: 36,
      display: 'flex',
      alignItems: 'center',
      background: 'rgba(220,38,38,0.97)',
      borderBottom: '1px solid rgba(255,255,255,0.25)',
      backdropFilter: 'blur(8px)',
      overflow: 'hidden',
      direction: 'rtl',
    }}>
      {/* Label badge */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '0 12px',
        flexShrink: 0,
        height: '100%',
        background: 'rgba(0,0,0,0.25)',
        borderLeft: '1px solid rgba(255,255,255,0.2)',
      }}>
        <span style={{ fontSize: 14 }}>🚨</span>
        <span style={{ fontSize: 11, fontWeight: 800, color: 'white', letterSpacing: '0.05em', fontFamily: 'Heebo, sans-serif' }}>
          צבע אדום
        </span>
        <span style={{
          background: 'rgba(255,255,255,0.2)',
          borderRadius: 10,
          padding: '1px 6px',
          fontSize: 10,
          fontWeight: 700,
          color: 'white',
          fontFamily: 'Heebo, sans-serif',
        }}>
          {alerts.length}
        </span>
      </div>

      {/* Compact elapsed timer — always anchored between badge and ticker */}
      <AlertTimer compact startedAt={alerts[0]?.timestamp ?? null} />

      {/* Scrolling ticker (LTR for consistent animation direction) */}
      <div style={{ flex: 1, overflow: 'hidden', direction: 'ltr' }}>
        <div style={{
          display: 'inline-flex',
          gap: 40,
          whiteSpace: 'nowrap',
          animation: `alertTicker ${Math.max(12, cities.length * 3)}s linear infinite`,
        }}>
          {doubled.map((city, i) => (
            <span key={i} style={{
              fontSize: 12,
              color: 'rgba(255,255,255,0.95)',
              fontWeight: 500,
              fontFamily: 'Heebo, sans-serif',
            }}>
              📍 {city}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
