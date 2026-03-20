import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatedBackground, ShieldLogo } from '../components';

function useReveal() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); }),
      { threshold: 0.15 }
    );
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);
}

export function LandingPage() {
  const navigate = useNavigate();
  useReveal();

  const features = [
    { icon: '\uD83D\uDEA8', title: '\u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05D1\u05D6\u05DE\u05DF \u05D0\u05DE\u05EA', desc: '\u05E7\u05D1\u05DC \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05E4\u05D9\u05E7\u05D5\u05D3 \u05D4\u05E2\u05D5\u05E8\u05E3 \u05D9\u05E9\u05D9\u05E8\u05D5\u05EA \u05DC\u05D8\u05DC\u05E4\u05D5\u05DF, \u05DC\u05E4\u05D9 \u05D4\u05D0\u05D6\u05D5\u05E8 \u05D4\u05D2\u05D9\u05D0\u05D5\u05D2\u05E8\u05E4\u05D9 \u05E9\u05DC\u05DA', color: 'var(--danger)' },
    { icon: '\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67', title: '\u05E1\u05D8\u05D8\u05D5\u05E1 \u05DE\u05E9\u05E4\u05D7\u05EA\u05D9', desc: '\u05D3\u05E2 \u05EA\u05DE\u05D9\u05D3 \u05D0\u05D9\u05E4\u05D4 \u05DB\u05DC \u05D0\u05D7\u05D3 \u05DE\u05D1\u05E0\u05D9 \u05D4\u05DE\u05E9\u05E4\u05D7\u05D4 \u05E0\u05DE\u05E6\u05D0 \u05D5\u05DE\u05D4 \u05D4\u05E1\u05D8\u05D8\u05D5\u05E1 \u05E9\u05DC\u05D5 \u05D1\u05D6\u05DE\u05DF \u05D7\u05D9\u05E8\u05D5\u05DD', color: 'var(--brand)' },
    { icon: '\u23F1\uFE0F', title: '\u05E9\u05E2\u05D5\u05DF \u05DE\u05E7\u05DC\u05D8', desc: '\u05E1\u05E4\u05D9\u05E8\u05D4 \u05DC\u05D0\u05D7\u05D5\u05E8 \u05E9\u05DC 10 \u05D3\u05E7\u05D5\u05EA \u05DC\u05D0\u05D7\u05E8 \u05DB\u05DC \u05D4\u05EA\u05E8\u05D0\u05D4 \u2014 \u05D3\u05E2 \u05D1\u05D3\u05D9\u05D5\u05E7 \u05DE\u05EA\u05D9 \u05D1\u05D8\u05D5\u05D7 \u05DC\u05E6\u05D0\u05EA', color: 'var(--success)' },
  ];

  const steps = [
    { num: '01', title: '\u05D4\u05D9\u05E8\u05E9\u05DD', desc: '\u05E6\u05D5\u05E8 \u05D7\u05E9\u05D1\u05D5\u05DF \u05E2\u05DD \u05DE\u05E1\u05E4\u05E8 \u05D4\u05D8\u05DC\u05E4\u05D5\u05DF \u05E9\u05DC\u05DA \u05D1\u05E9\u05E0\u05D9\u05D5\u05EA' },
    { num: '02', title: '\u05E6\u05D5\u05E8 \u05DE\u05E9\u05E4\u05D7\u05D4', desc: '\u05D4\u05D6\u05DE\u05DF \u05D0\u05EA \u05D1\u05E0\u05D9 \u05D4\u05DE\u05E9\u05E4\u05D7\u05D4 \u05E2\u05DD \u05E7\u05D5\u05D3 \u05D4\u05D6\u05DE\u05E0\u05D4 \u05D9\u05D9\u05D7\u05D5\u05D3\u05D9' },
    { num: '03', title: '\u05D4\u05D9\u05E9\u05D0\u05E8 \u05DE\u05D7\u05D5\u05D1\u05E8', desc: '\u05E7\u05D1\u05DC \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05D5\u05E9\u05EA\u05E3 \u05E1\u05D8\u05D8\u05D5\u05E1 \u05D1\u05DC\u05D7\u05D9\u05E6\u05D4 \u05D0\u05D7\u05EA' },
  ];

  const stats = [
    { icon: '\uD83D\uDEE1\uFE0F', label: '\u05D4\u05D2\u05E0\u05D4 \u05DE\u05DC\u05D0\u05D4' },
    { icon: '\uD83D\uDEA8', label: '\u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05D1\u05D6\u05DE\u05DF \u05D0\u05DE\u05EA' },
    { icon: '\uD83D\uDCCD', label: '\u05D6\u05D9\u05D4\u05D5\u05D9 \u05DE\u05D9\u05E7\u05D5\u05DD' },
    { icon: '\u26A1', label: '\u05E2\u05D3\u05DB\u05D5\u05DF \u05DB\u05DC 5 \u05E9\u05E0\u05D9\u05D5\u05EA' },
  ];

  return (
    <div style={{ minHeight: '100vh', direction: 'rtl', position: 'relative', overflowX: 'hidden' }}>
      <AnimatedBackground />
      <div style={{ position: 'relative', zIndex: 1 }}>

        {/* NAV */}
        <nav style={{
          position: 'fixed', top: 0, right: 0, left: 0, zIndex: 100,
          background: 'rgba(3,7,18,0.85)', backdropFilter: 'blur(16px)',
          borderBottom: '1px solid var(--border)',
          padding: '10px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldLogo size={24} />
            <span style={{ color: 'var(--text-1)', fontWeight: 700, fontSize: 16 }}>SafePing</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => navigate('/login')} style={{
              background: 'transparent', border: '1px solid var(--border)',
              borderRadius: 8, padding: '6px 16px', color: 'var(--text-2)',
              cursor: 'pointer', fontFamily: 'Heebo, sans-serif', fontSize: 13, transition: 'all 0.15s',
            }}>{'\u05DB\u05E0\u05D9\u05E1\u05D4'}</button>
            <button onClick={() => navigate('/register')} style={{
              background: 'var(--brand)', border: 'none',
              borderRadius: 8, padding: '6px 16px', color: '#fff',
              cursor: 'pointer', fontFamily: 'Heebo, sans-serif', fontSize: 13, fontWeight: 600, transition: 'all 0.15s',
            }}>{'\u05D4\u05E6\u05D8\u05E8\u05E3'}</button>
          </div>
        </nav>

        {/* HERO */}
        <section style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '100px 20px 60px' }}>
          <div style={{ animation: 'float 6s ease-in-out infinite', marginBottom: 24 }}>
            <ShieldLogo size={72} />
          </div>
          <h1 style={{
            fontSize: 'clamp(40px, 7vw, 80px)', fontWeight: 900, margin: '0 0 12px',
            background: 'linear-gradient(135deg, var(--brand) 0%, #3b82f6 50%, #8b5cf6 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', lineHeight: 1.1,
          }}>SafePing</h1>
          <h2 style={{ fontSize: 'clamp(18px, 2.5vw, 28px)', color: 'var(--text-1)', fontWeight: 600, margin: '0 0 8px' }}>{'\u05DE\u05E2\u05E8\u05DB\u05EA \u05D4\u05D2\u05E0\u05D4 \u05DE\u05E9\u05E4\u05D7\u05EA\u05D9\u05EA \u05D7\u05DB\u05DE\u05D4'}</h2>
          <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 12 }}>{'\u05DE\u05D2\u05D9\u05E0\u05D9\u05DD \u05D9\u05D7\u05D3'}</p>
          <p style={{ fontSize: 15, color: 'var(--text-2)', maxWidth: 500, lineHeight: 1.7, margin: '0 0 36px' }}>
            {'\u05E7\u05D1\u05DC \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05E4\u05D9\u05E7\u05D5\u05D3 \u05D4\u05E2\u05D5\u05E8\u05E3 \u05D1\u05D6\u05DE\u05DF \u05D0\u05DE\u05EA, \u05E9\u05EA\u05E3 \u05E1\u05D8\u05D8\u05D5\u05E1 \u05E2\u05DD \u05D4\u05DE\u05E9\u05E4\u05D7\u05D4 \u05D5\u05D3\u05D0\u05D2 \u05E9\u05DB\u05D5\u05DC\u05DD \u05DE\u05D2\u05D9\u05E2\u05D9\u05DD \u05DC\u05DE\u05E7\u05DC\u05D8 \u05D1\u05D1\u05D8\u05D7\u05D4'}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 48 }}>
            <button onClick={() => navigate('/register')} style={{
              background: 'var(--brand)', border: 'none', borderRadius: 10, padding: '12px 32px',
              color: '#fff', cursor: 'pointer', fontFamily: 'Heebo, sans-serif', fontSize: 15, fontWeight: 700,
              boxShadow: 'var(--glow-brand)', transition: 'opacity 0.15s',
            }} onMouseEnter={e => { (e.target as HTMLElement).style.opacity = '0.88'; }}
               onMouseLeave={e => { (e.target as HTMLElement).style.opacity = '1'; }}>
              {'\u05D4\u05EA\u05D7\u05DC \u05E2\u05DB\u05E9\u05D9\u05D5 \u2014 \u05D1\u05D7\u05D9\u05E0\u05DD'}
            </button>
            <button onClick={() => navigate('/login')} style={{
              background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10,
              padding: '12px 32px', color: 'var(--text-1)', cursor: 'pointer',
              fontFamily: 'Heebo, sans-serif', fontSize: 15, fontWeight: 600, transition: 'all 0.15s',
            }}>{'\u05DB\u05E0\u05D9\u05E1\u05D4 \u05DC\u05DE\u05E2\u05E8\u05DB\u05EA'}</button>
          </div>
          {/* Stats bar */}
          <div style={{ display: 'flex', gap: 0, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden', flexWrap: 'wrap' }}>
            {stats.map((s, i) => (
              <div key={i} style={{ padding: '12px 24px', borderLeft: i < stats.length - 1 ? '1px solid var(--border)' : 'none', textAlign: 'center' }}>
                <div style={{ fontSize: 18, marginBottom: 2 }}>{s.icon}</div>
                <div style={{ fontSize: 11, color: 'var(--text-2)', whiteSpace: 'nowrap' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* FEATURES */}
        <section style={{ padding: '60px 20px', maxWidth: 1000, margin: '0 auto' }}>
          <h2 className="reveal" style={{ textAlign: 'center', fontSize: 28, fontWeight: 700, color: 'var(--text-1)', marginBottom: 36 }}>{'\u05DC\u05DE\u05D4 SafePing?'}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            {features.map((f, i) => (
              <div key={i} className={`reveal reveal-delay-${i + 1}`} style={{
                padding: 24, borderRadius: 12, background: 'var(--surface)',
                border: '1px solid var(--border)', borderTop: `3px solid ${f.color}`,
                transition: 'transform 0.15s, border-color 0.15s',
              }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.borderColor = 'var(--border-2)'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.borderColor = 'var(--border)'; }}
              >
                <div style={{ fontSize: 36, marginBottom: 12 }}>{f.icon}</div>
                <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-1)', marginBottom: 8 }}>{f.title}</h3>
                <p style={{ color: 'var(--text-2)', lineHeight: 1.6, fontSize: 13 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section style={{ padding: '60px 20px', maxWidth: 800, margin: '0 auto' }}>
          <h2 className="reveal" style={{ textAlign: 'center', fontSize: 28, fontWeight: 700, color: 'var(--text-1)', marginBottom: 48 }}>{'\u05D0\u05D9\u05DA \u05D6\u05D4 \u05E2\u05D5\u05D1\u05D3?'}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 32 }}>
            {steps.map((s, i) => (
              <div key={i} className={`reveal reveal-delay-${i + 1}`} style={{ textAlign: 'center' }}>
                <div style={{
                  width: 56, height: 56, borderRadius: '50%',
                  background: 'var(--brand-dim)', border: '2px solid var(--brand)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 16px', fontSize: 18, fontWeight: 900, color: 'var(--brand)',
                }}>{s.num}</div>
                <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-1)', marginBottom: 8 }}>{s.title}</h3>
                <p style={{ color: 'var(--text-2)', fontSize: 13, lineHeight: 1.6 }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA BANNER */}
        <section className="reveal" style={{ padding: '60px 20px', maxWidth: 700, margin: '0 auto 60px', textAlign: 'center' }}>
          <div style={{
            background: 'var(--brand-dim)', border: '1px solid var(--brand-border)',
            borderRadius: 16, padding: '48px 32px',
          }}>
            <h2 style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-1)', marginBottom: 12 }}>{'\u05DE\u05D5\u05DB\u05DF \u05DC\u05D4\u05D2\u05DF \u05E2\u05DC \u05D4\u05DE\u05E9\u05E4\u05D7\u05D4 \u05E9\u05DC\u05DA?'}</h2>
            <p style={{ color: 'var(--text-2)', fontSize: 14, marginBottom: 28, lineHeight: 1.6 }}>{'\u05D4\u05E6\u05D8\u05E8\u05E3 \u05E2\u05DB\u05E9\u05D9\u05D5 \u05D5\u05EA\u05EA\u05D7\u05D9\u05DC \u05DC\u05E7\u05D1\u05DC \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05D1\u05D6\u05DE\u05DF \u05D0\u05DE\u05EA'}</p>
            <button onClick={() => navigate('/register')} style={{
              background: 'var(--brand)', border: 'none', borderRadius: 10, padding: '14px 40px',
              color: '#fff', cursor: 'pointer', fontFamily: 'Heebo, sans-serif', fontSize: 16, fontWeight: 700,
              boxShadow: 'var(--glow-brand)', transition: 'opacity 0.15s',
            }}>{'\u05D4\u05E6\u05D8\u05E8\u05E3 \u05E2\u05DB\u05E9\u05D9\u05D5 \u2014 \u05D1\u05D7\u05D9\u05E0\u05DD'}</button>
          </div>
        </section>

        {/* FOOTER */}
        <footer style={{ textAlign: 'center', padding: '20px', borderTop: '1px solid var(--border)', color: 'var(--text-3)', fontSize: 12 }}>
          {'SafePing \u00A9 2024 \u00B7 \u05DE\u05E2\u05E8\u05DB\u05EA \u05D1\u05D8\u05D9\u05D7\u05D5\u05EA \u05DE\u05E9\u05E4\u05D7\u05EA\u05D9\u05EA \u00B7 \u05E0\u05D1\u05E0\u05D4 \u05E2\u05DD \u2764\uFE0F \u05DC\u05D1\u05D8\u05D9\u05D7\u05D5\u05EA \u05D9\u05E9\u05E8\u05D0\u05DC'}
        </footer>
      </div>
    </div>
  );
}
