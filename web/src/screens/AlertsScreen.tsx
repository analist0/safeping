import React, { useState } from 'react';
import { api } from '../services/api';
import { useNormalizedAlerts } from '../hooks/useNormalizedAlerts';
import type { NormalizedAlert } from '../hooks/useNormalizedAlerts';
import { AlertTimer } from '../components/AlertTimer';
import { AnimatedBackground, ShieldLogo, LiveDot, toast, SkeletonCard, EmptyState } from '../components';
import { Link } from 'react-router-dom';

function AlertCard({ alert, userCity }: { alert: NormalizedAlert; userCity: string | null }) {
  const cityLower = alert.city.toLowerCase();
  const isMyArea = userCity ? (cityLower.includes(userCity.toLowerCase()) || userCity.toLowerCase().includes(cityLower)) : false;

  return (
    <div style={{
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
        }}>⚠ האזור שלך</div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: 20 }}>🚨</span>
            <div>
              <h3 style={{ color: 'var(--text-1)', fontSize: 15, fontWeight: 700, margin: 0 }}>
                {alert.title || 'ירי רקטות וטילים'}
              </h3>
              <p style={{ color: 'var(--text-2)', fontSize: 12, margin: '2px 0 0' }}>
                היכנסו למרחב המוגן
              </p>
            </div>
          </div>

          <span style={{
            display: 'inline-block',
            background: isMyArea ? 'var(--danger-dim)' : 'var(--surface-2)',
            border: `1px solid ${isMyArea ? 'var(--danger-border)' : 'var(--border-2)'}`,
            borderRadius: 6, padding: '2px 10px',
            fontSize: 13, fontWeight: 600, color: 'var(--text-1)',
            marginBottom: 8,
          }}>📍 {alert.city}</span>

          <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
            {new Date(alert.started_at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            {(alert.source === 'realtime' || alert.source === 'broadcast') && (
              <span style={{ marginRight: 6, color: 'var(--success)', fontWeight: 600 }}>· זמן אמת</span>
            )}
          </div>
        </div>

        <AlertTimer startedAt={alert.active ? alert.started_at : null} compact />
      </div>
    </div>
  );
}

export function AlertsScreen() {
  const { alerts, latestActive, loading, lastUpdated } = useNormalizedAlerts();
  const [userCity, setUserCity] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) { toast.error('הדפדפן לא תומך בזיהוי מיקום'); return; }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const city = await api.reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        setUserCity(city); setLocationLoading(false);
        if (city) toast.success(`מיקום זוהה: ${city}`);
        else toast.warning('לא ניתן לזהות את העיר');
      },
      () => { toast.error('אנא אפשר גישה למיקום'); setLocationLoading(false); },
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
                התראות פיקוד העורף
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <LiveDot color="var(--success)" />
                <span style={{ fontSize: 11, color: 'var(--text-2)' }}>
                  שידור חי {lastUpdated && `· ${lastUpdated.toLocaleTimeString('he-IL')}`}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link to="/dashboard" style={{
              background: 'var(--brand-dim)', border: '1px solid var(--brand-border)',
              borderRadius: 8, padding: '5px 12px', color: 'var(--brand)',
              fontSize: 12, fontWeight: 600, fontFamily: 'Heebo, sans-serif', textDecoration: 'none',
            }}>לוח בקרה</Link>

            <button onClick={handleDetectLocation} disabled={locationLoading} style={{
              background: userCity ? 'var(--success-dim)' : 'var(--brand-dim)',
              border: `1px solid ${userCity ? 'var(--success-border)' : 'var(--brand-border)'}`,
              borderRadius: 8, padding: '5px 12px', cursor: 'pointer',
              color: userCity ? 'var(--success)' : 'var(--brand)',
              fontSize: 12, fontWeight: 600, fontFamily: 'Heebo, sans-serif',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {locationLoading ? '...' : userCity ? `📍 ${userCity}` : '📍 זהה מיקום'}
            </button>
          </div>
        </div>

        {/* Loading state */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                    {activeAlerts.length} התר{activeAlerts.length > 1 ? 'אות' : 'אה'} פעיל{activeAlerts.length > 1 ? 'ות' : 'ה'}
                  </span>
                  <span style={{ color: 'var(--text-2)', fontSize: 12, marginRight: 'auto' }}>
                    הישארו במרחב המוגן
                  </span>
                </div>

                {/* Full alert timer for most urgent alert */}
                {latestActive && (
                  <div style={{ marginBottom: 16 }}>
                    <AlertTimer startedAt={latestActive.started_at} />
                  </div>
                )}

                {activeAlerts.map(alert => (
                  <AlertCard key={alert.id} alert={alert} userCity={userCity} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon="🛡️"
                title="אין התראות — המצב רגוע"
                subtitle="מתעדכן בזמן אמת. תישארו בבטחה."
              />
            )}

            {/* History */}
            {historyAlerts.length > 0 && (
              <div>
                <h3 style={{ color: 'var(--text-2)', fontSize: 11, fontWeight: 700, marginBottom: 8, marginTop: 16, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  היסטוריית התראות
                </h3>
                {historyAlerts.slice(0, 10).map(alert => (
                  <div key={alert.id} style={{
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    borderRadius: 8, padding: '10px 14px', marginBottom: 6,
                    opacity: 0.6, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}>
                    <div>
                      <span style={{ color: 'var(--text-1)', fontSize: 13 }}>{alert.title || 'התראה'}</span>
                      <span style={{ color: 'var(--text-3)', fontSize: 11, marginRight: 8 }}>📍 {alert.city}</span>
                    </div>
                    <span style={{ color: 'var(--text-3)', fontSize: 11 }}>
                      {new Date(alert.started_at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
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
