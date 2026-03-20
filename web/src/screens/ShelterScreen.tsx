import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { AnimatedBackground, Avatar, LiveDot, StatusBadge, ShieldLogo } from '../components';
import { API_BASE_URL } from '../services/api';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  SAFE: { label: '\u05D1\u05E1\u05D3\u05E8', color: 'var(--success)', bg: 'var(--success-dim)', icon: '\u2713' },
  IN_SHELTER: { label: '\u05D1\u05DE\u05E7\u05DC\u05D8', color: 'var(--brand)', bg: 'var(--brand-dim)', icon: '\uD83D\uDEE1\uFE0F' },
  NEED_HELP: { label: '\u05E6\u05E8\u05D9\u05DA \u05E2\u05D6\u05E8\u05D4', color: 'var(--warning)', bg: 'var(--warning-dim)', icon: '\u26A0\uFE0F' },
  NO_RESPONSE: { label: '\u05D0\u05D9\u05DF \u05EA\u05D2\u05D5\u05D1\u05D4', color: 'var(--text-3)', bg: 'rgba(71,85,105,0.1)', icon: '\u2753' },
};

interface MemberData {
  id: number;
  user_name: string;
  current_status?: string;
  status_timestamp?: string;
}

interface FamilyData {
  family_name?: string;
  members: MemberData[];
}

export function ShelterScreen() {
  const { familyId } = useParams<{ familyId: string }>();
  const [data, setData] = useState<FamilyData | null>(null);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  const load = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/status/family/${familyId}`);
      const json = await res.json();
      setData(json);
      setLastUpdate(new Date());
    } catch {}
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [familyId]);

  if (!data) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 36, height: 36, border: '3px solid var(--surface-2)', borderTopColor: 'var(--brand)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
        <p style={{ color: 'var(--text-2)', fontSize: 13, fontFamily: 'Heebo, sans-serif' }}>{'\u05D8\u05D5\u05E2\u05DF...'}</p>
      </div>
    </div>
  );

  const members = data.members || [];
  const safeCount = members.filter(m => m.current_status === 'SAFE').length;
  const helpCount = members.filter(m => m.current_status === 'NEED_HELP').length;
  const noResponseCount = members.filter(m => !m.current_status || m.current_status === 'NO_RESPONSE').length;

  return (
    <div style={{ minHeight: '100vh', direction: 'rtl', position: 'relative', fontFamily: 'Heebo, sans-serif' }}>
      <AnimatedBackground />
      <div style={{ position: 'relative', zIndex: 1, maxWidth: 840, margin: '0 auto', padding: '16px 16px' }}>

        {/* Header */}
        <div style={{
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12,
          padding: '16px 20px', marginBottom: 16,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12,
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <ShieldLogo size={22} />
              <h1 style={{ color: 'var(--text-1)', fontSize: 20, fontWeight: 700, margin: 0 }}>
                {data.family_name || `\u05E7\u05D1\u05D5\u05E6\u05D4 #${familyId}`}
              </h1>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <LiveDot />
              <span style={{ color: 'var(--text-2)', fontSize: 12 }}>
                {'\u05E2\u05D3\u05DB\u05D5\u05DF: '}{lastUpdate.toLocaleTimeString('he-IL')}{' \u00B7 \u05DB\u05DC 5 \u05E9\u05E0\u05D9\u05D5\u05EA'}
              </span>
            </div>
          </div>
          {/* Summary badges */}
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ textAlign: 'center', background: 'var(--success-dim)', border: '1px solid var(--success-border)', borderRadius: 8, padding: '8px 16px' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--success)' }}>{safeCount}</div>
              <div style={{ fontSize: 11, color: 'var(--text-2)' }}>{'\u05D1\u05E1\u05D3\u05E8'}</div>
            </div>
            {helpCount > 0 && (
              <div style={{ textAlign: 'center', background: 'var(--warning-dim)', border: '1px solid var(--warning-border)', borderRadius: 8, padding: '8px 16px', animation: 'pulseOrange 1.5s ease-in-out infinite' }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--warning)' }}>{helpCount}</div>
                <div style={{ fontSize: 11, color: 'var(--text-2)' }}>{'\u05E6\u05E8\u05D9\u05DA \u05E2\u05D6\u05E8\u05D4'}</div>
              </div>
            )}
            <div style={{ textAlign: 'center', background: 'rgba(71,85,105,0.1)', border: '1px solid var(--border-2)', borderRadius: 8, padding: '8px 16px' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-3)' }}>{noResponseCount}</div>
              <div style={{ fontSize: 11, color: 'var(--text-2)' }}>{'\u05DC\u05DC\u05D0 \u05EA\u05D2\u05D5\u05D1\u05D4'}</div>
            </div>
          </div>
        </div>

        {/* Members grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10, marginBottom: 16 }}>
          {members.map(m => {
            const status = m.current_status || 'NO_RESPONSE';
            const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.NO_RESPONSE;
            return (
              <div key={m.id} style={{
                background: 'var(--surface)', border: `1px solid var(--border)`,
                borderRadius: 10, padding: '16px 12px', textAlign: 'center',
                animation: 'fadeInUp 0.3s ease forwards',
              }}>
                <Avatar name={m.user_name || '?'} size={48} status={status} />
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)', marginTop: 8, marginBottom: 6 }}>{m.user_name}</div>
                <StatusBadge status={status} />
                {m.status_timestamp && (
                  <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 6 }}>
                    {new Date(m.status_timestamp).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Print action */}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }} className="no-print">
          <button onClick={() => window.print()} style={{
            background: 'var(--brand-dim)', border: '1px solid var(--brand-border)',
            borderRadius: 8, padding: '8px 24px', color: 'var(--brand)',
            cursor: 'pointer', fontFamily: 'Heebo, sans-serif', fontSize: 13, fontWeight: 600,
          }}>{'\uD83D\uDDA8\uFE0F \u05D4\u05D3\u05E4\u05E1'}</button>
        </div>
      </div>
    </div>
  );
}
