import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';
import type { Alert } from '../services/api';
import { AnimatedBackground, ShieldLogo, LiveDot, toast, SkeletonCard, EmptyState } from '../components';
import { Link } from 'react-router-dom';

// Shelter countdown: 10 minutes per alert
function CountdownTimer({ alertTime }: { alertTime: string }) {
  const SHELTER_SECS = 600;
  const [secsLeft, setSecsLeft] = useState(() => {
    const elapsed = Math.floor((Date.now() - new Date(alertTime).getTime()) / 1000);
    return Math.max(0, SHELTER_SECS - elapsed);
  });

  useEffect(() => {
    if (secsLeft <= 0) return;
    const t = setInterval(() => setSecsLeft(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [secsLeft]);

  const mins = Math.floor(secsLeft / 60);
  const secs = secsLeft % 60;
  const pct = (secsLeft / SHELTER_SECS) * 100;
  const expired = secsLeft === 0;
  const color = expired ? 'var(--success)' : secsLeft < 120 ? 'var(--danger)' : 'var(--warning)';

  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ position: 'relative', width: 64, height: 64, margin: '0 auto 4px' }}>
        <svg width="64" height="64" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="32" cy="32" r="28" fill="none" stroke="var(--surface-2)" strokeWidth="4"/>
          <circle cx="32" cy="32" r="28" fill="none" stroke={color}
            strokeWidth="4" strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 28}`}
            strokeDashoffset={`${2 * Math.PI * 28 * (1 - pct / 100)}`}
            style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }}
          />
        </svg>
        <div style={{
          position: 'absolute', inset: 0, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 700, color,
        }}>
          {expired ? '\u2713' : `${mins}:${String(secs).padStart(2, '0')}`}
        </div>
      </div>
      <div style={{ fontSize: 10, color: 'var(--text-3)' }}>
        {expired ? '\u05E0\u05D9\u05EA\u05DF \u05DC\u05E6\u05D0\u05EA' : '\u05D6\u05DE\u05DF \u05D1\u05DE\u05E7\u05DC\u05D8'}
      </div>
    </div>
  );
}

function AlertCard({ alert, userCity }: { alert: Alert; userCity: string | null }) {
  const cities = alert.location ? alert.location.split(',').map(s => s.trim()) : [];
  const isMyArea = userCity ? cities.some(c => c.includes(userCity) || userCity.includes(c)) : false;
  const cardRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to user's area match
  useEffect(() => {
    if (isMyArea && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [isMyArea]);

  return (
    <div ref={cardRef} style={{
      background: isMyArea ? 'var(--danger-dim)' : 'var(--surface)',
      border: `1px solid ${isMyArea ? 'var(--danger-border)' : 'var(--border)'}`,
      borderRadius: 12, padding: '14px 16px', marginBottom: 10,
      animation: 'fadeInUp 0.3s ease forwards',
      boxShadow: isMyArea ? 'var(--glow-danger)' : 'none',
      position: 'relative' as const, overflow: 'hidden' as const,
    }}>
      {isMyArea && (
        <div style={{
          position: 'absolute', top: 8, left: 12,
          background: 'var(--danger)', color: '#fff', fontSize: 10, fontWeight: 700,
          padding: '1px 8px', borderRadius: 12,
        }}>{'\u26A0 \u05D4\u05D0\u05D6\u05D5\u05E8 \u05E9\u05DC\u05DA'}</div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: 20 }}>{'\uD83D\uDEA8'}</span>
            <div>
              <h3 style={{ color: 'var(--text-1)', fontSize: 15, fontWeight: 700, margin: 0 }}>
                {alert.title || '\u05D9\u05E8\u05D9 \u05E8\u05E7\u05D8\u05D5\u05EA \u05D5\u05D8\u05D9\u05DC\u05D9\u05DD'}
              </h3>
              <p style={{ color: 'var(--text-2)', fontSize: 12, margin: '2px 0 0' }}>
                {alert.description || '\u05D4\u05D9\u05DB\u05E0\u05E1\u05D5 \u05DC\u05DE\u05E8\u05D7\u05D1 \u05D4\u05DE\u05D5\u05D2\u05DF'}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: 4, marginBottom: 8 }}>
            {cities.map(city => (
              <span key={city} style={{
                background: (userCity && (city === userCity || city.includes(userCity)))
                  ? 'var(--danger-dim)' : 'var(--surface-2)',
                border: `1px solid ${(userCity && (city === userCity || city.includes(userCity))) ? 'var(--danger-border)' : 'var(--border-2)'}`,
                borderRadius: 6, padding: '1px 8px',
                fontSize: 12, color: 'var(--text-1)',
              }}>{city}</span>
            ))}
          </div>

          <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
            {new Date(alert.timestamp).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        </div>

        <CountdownTimer alertTime={alert.timestamp} />
      </div>
    </div>
  );
}

export function AlertsScreen() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [userCity, setUserCity] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchAlerts = useCallback(async () => {
    try {
      const data = await api.getAlerts(false);
      const sorted = [...data.alerts].sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      });
      setAlerts(sorted);
      setLastUpdated(new Date());
    } catch (err) {
      toast.error('\u05E9\u05D2\u05D9\u05D0\u05D4 \u05D1\u05D8\u05E2\u05D9\u05E0\u05EA \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA');
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
    intervalRef.current = setInterval(fetchAlerts, 5000);
    setIsLive(true);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [fetchAlerts]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) { toast.error('\u05D4\u05D3\u05E4\u05D3\u05E4\u05DF \u05DC\u05D0 \u05EA\u05D5\u05DE\u05DA \u05D1\u05D6\u05D9\u05D4\u05D5\u05D9 \u05DE\u05D9\u05E7\u05D5\u05DD'); return; }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const city = await api.reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        setUserCity(city); setLocationLoading(false);
        if (city) { toast.success(`\u05DE\u05D9\u05E7\u05D5\u05DD \u05D6\u05D5\u05D4\u05D4: ${city}`); }
        else { toast.warning('\u05DC\u05D0 \u05E0\u05D9\u05EA\u05DF \u05DC\u05D6\u05D4\u05D5\u05EA \u05D0\u05EA \u05D4\u05E2\u05D9\u05E8'); }
      },
      () => { toast.error('\u05D0\u05E0\u05D0 \u05D0\u05E4\u05E9\u05E8 \u05D2\u05D9\u05E9\u05D4 \u05DC\u05DE\u05D9\u05E7\u05D5\u05DD'); setLocationLoading(false); },
      { timeout: 10000 }
    );
  };

  const activeAlerts = alerts.filter(a => a.active);
  const historyAlerts = alerts.filter(a => !a.active);

  return (
    <div style={{ minHeight: '100vh', position: 'relative', direction: 'rtl' }}>
      <AnimatedBackground />

      <div style={{ position: 'relative', zIndex: 1, maxWidth: 760, margin: '0 auto', padding: '16px 16px' }}>

        {/* Header */}
        <div style={{
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12,
          padding: '12px 16px', marginBottom: 16,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldLogo size={24} />
            <div>
              <h1 style={{ color: 'var(--text-1)', fontSize: 16, fontWeight: 700, margin: 0 }}>
                {'\u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05E4\u05D9\u05E7\u05D5\u05D3 \u05D4\u05E2\u05D5\u05E8\u05E3'}
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <LiveDot color={isLive ? 'var(--success)' : 'var(--text-3)'} />
                <span style={{ fontSize: 11, color: 'var(--text-2)' }}>
                  {isLive ? '\u05E9\u05D9\u05D3\u05D5\u05E8 \u05D7\u05D9' : '\u05DE\u05EA\u05E0\u05EA\u05E7...'} {lastUpdated && `\u00B7 ${lastUpdated.toLocaleTimeString('he-IL')}`}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link to="/dashboard" style={{
              background: 'var(--brand-dim)', border: '1px solid var(--brand-border)',
              borderRadius: 8, padding: '5px 12px', color: 'var(--brand)',
              fontSize: 12, fontWeight: 600, fontFamily: 'Heebo, sans-serif', textDecoration: 'none',
            }}>{'\u05DC\u05D5\u05D7 \u05D1\u05E7\u05E8\u05D4'}</Link>

            <button onClick={handleDetectLocation} disabled={locationLoading} style={{
              background: userCity ? 'var(--success-dim)' : 'var(--brand-dim)',
              border: `1px solid ${userCity ? 'var(--success-border)' : 'var(--brand-border)'}`,
              borderRadius: 8, padding: '5px 12px', cursor: 'pointer',
              color: userCity ? 'var(--success)' : 'var(--brand)',
              fontSize: 12, fontWeight: 600, fontFamily: 'Heebo, sans-serif',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {locationLoading ? '...' : userCity ? `\uD83D\uDCCD ${userCity}` : '\uD83D\uDCCD \u05D6\u05D4\u05D4 \u05DE\u05D9\u05E7\u05D5\u05DD'}
            </button>
          </div>
        </div>

        {/* Loading state */}
        {initialLoading ? (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : (
          <>
            {/* Active alerts */}
            {activeAlerts.length > 0 ? (
              <div>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12,
                  padding: '8px 12px', background: 'var(--danger-dim)',
                  border: '1px solid var(--danger-border)', borderRadius: 8,
                }}>
                  <LiveDot color="var(--danger)" />
                  <span style={{ color: 'var(--danger)', fontWeight: 700, fontSize: 14 }}>
                    {activeAlerts.length} {'\u05D4\u05EA\u05E8\u05D0'}{activeAlerts.length > 1 ? '\u05D5\u05EA' : '\u05D4'} {'\u05E4\u05E2\u05D9\u05DC'}{activeAlerts.length > 1 ? '\u05D5\u05EA' : '\u05D4'}
                  </span>
                  <span style={{ color: 'var(--text-2)', fontSize: 12, marginRight: 'auto' }}>
                    {'\u05D4\u05D9\u05E9\u05D0\u05E8\u05D5 \u05D1\u05DE\u05E8\u05D7\u05D1 \u05D4\u05DE\u05D5\u05D2\u05DF'}
                  </span>
                </div>
                {activeAlerts.map(alert => (
                  <AlertCard key={alert.id} alert={alert} userCity={userCity} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={'\uD83D\uDEE1\uFE0F'}
                title={'\u05D0\u05D9\u05DF \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u2014 \u05D4\u05DE\u05E6\u05D1 \u05E8\u05D2\u05D5\u05E2'}
                subtitle={'\u05DE\u05EA\u05E2\u05D3\u05DB\u05DF \u05DB\u05DC 5 \u05E9\u05E0\u05D9\u05D5\u05EA. \u05EA\u05D9\u05E9\u05D0\u05E8\u05D5 \u05D1\u05D1\u05D8\u05D7\u05D4.'}
              />
            )}

            {/* History */}
            {historyAlerts.length > 0 && (
              <div>
                <h3 style={{ color: 'var(--text-2)', fontSize: 11, fontWeight: 700, marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {'\u05D4\u05D9\u05E1\u05D8\u05D5\u05E8\u05D9\u05D9\u05EA \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA'}
                </h3>
                {historyAlerts.slice(0, 10).map(alert => (
                  <div key={alert.id} style={{
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    borderRadius: 8, padding: '10px 14px', marginBottom: 6,
                    opacity: 0.6, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}>
                    <div>
                      <span style={{ color: 'var(--text-1)', fontSize: 13 }}>{alert.title || '\u05D4\u05EA\u05E8\u05D0\u05D4'}</span>
                      <span style={{ color: 'var(--text-3)', fontSize: 11, marginRight: 8 }}>
                        {alert.location?.split(',').slice(0, 3).join(', ')}
                        {(alert.location?.split(',').length ?? 0) > 3 ? '...' : ''}
                      </span>
                    </div>
                    <span style={{ color: 'var(--text-3)', fontSize: 11 }}>
                      {new Date(alert.timestamp).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
