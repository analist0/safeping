import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatedBackground, ShieldLogo } from '../components';

/* ══════════════════════════════════════════════════════════════════════════
   CSS INJECTION — animations + responsive classes + game-feel
   ══════════════════════════════════════════════════════════════════════════ */
const STYLE_ID = 'sp-landing-v3';
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    /* ── Animations ─────────────────────────────────── */
    @keyframes floatUp {
      0%   { transform:translateY(0) scale(1);   opacity:0; }
      8%   { opacity:0.6; }
      92%  { opacity:0.3; }
      100% { transform:translateY(-110vh) scale(0.3); opacity:0; }
    }
    @keyframes orb { 0%,100%{transform:scale(1);opacity:.45} 50%{transform:scale(1.18);opacity:.8} }
    @keyframes shimmerMove { 0%{background-position:0% 50%} 50%{background-position:100% 50%} 100%{background-position:0% 50%} }
    @keyframes ripple { 0%{transform:scale(0);opacity:1} 100%{transform:scale(5);opacity:0} }
    @keyframes alertPulse { 0%,100%{box-shadow:0 0 0 0 rgba(244,63,94,.5)} 60%{box-shadow:0 0 0 10px rgba(244,63,94,0)} }
    @keyframes borderGlow {
      0%,100%{border-color:rgba(14,165,233,.3);box-shadow:0 0 20px rgba(14,165,233,.08)}
      50%{border-color:rgba(139,92,246,.6);box-shadow:0 0 50px rgba(139,92,246,.18)}
    }
    @keyframes scoreUp { 0%{transform:translateY(0);opacity:1} 100%{transform:translateY(-24px);opacity:0} }
    @keyframes menuSlide { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
    @keyframes stickyIn { from{transform:translateY(100%)} to{transform:translateY(0)} }

    /* ── Reveal ──────────────────────────────────────── */
    .sp-reveal { opacity:0; transform:translateY(20px); transition:opacity .35s ease,transform .35s ease; }
    .sp-reveal.visible { opacity:1; transform:translateY(0); }
    .sp-reveal.d1.visible { transition-delay:.06s; }
    .sp-reveal.d2.visible { transition-delay:.12s; }
    .sp-reveal.d3.visible { transition-delay:.18s; }
    .sp-reveal.d4.visible { transition-delay:.24s; }

    /* ── Game button feel ────────────────────────────── */
    .sp-btn { position:relative; overflow:hidden; cursor:pointer; border:none; font-family:Heebo,sans-serif; }
    .sp-btn:active { transform:scale(.94)!important; filter:brightness(1.15); }

    /* ── Grids ───────────────────────────────────────── */
    .sp-grid-3  { display:grid; grid-template-columns:repeat(3,1fr); gap:18px; }
    .sp-grid-4  { display:grid; grid-template-columns:repeat(4,1fr); gap:18px; }
    .sp-grid-2  { display:grid; grid-template-columns:repeat(2,1fr); gap:18px; }
    .sp-grid-auto { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr)); gap:18px; }
    .sp-stats   { display:flex; flex-wrap:wrap; }

    /* ── Nav ─────────────────────────────────────────── */
    .sp-nav-links { display:flex; gap:18px; align-items:center; }
    .sp-hamburger { display:none; flex-direction:column; gap:5px; cursor:pointer; padding:8px; }
    .sp-hamburger span { display:block; width:22px; height:2px; background:var(--text-2); border-radius:2px; transition:all .15s; }
    .sp-mobile-menu {
      display:none; position:fixed; top:54px; right:0; left:0; bottom:0; z-index:150;
      background:rgba(3,7,18,.97); padding:24px; flex-direction:column; gap:4px;
      animation:menuSlide .15s ease;
    }
    .sp-mobile-menu.open { display:flex; }
    .sp-mobile-menu a { color:var(--text-1); text-decoration:none; font-size:20px; font-weight:700;
      padding:14px 0; border-bottom:1px solid rgba(148,163,184,.08); display:block; }

    /* ── Sticky CTA bar (mobile only) ───────────────── */
    .sp-sticky-cta { display:none; }

    /* ── Feature cards ───────────────────────────────── */
    .sp-feat-card { transition:transform .15s,box-shadow .15s,border-color .15s; cursor:default; }
    .sp-feat-card:hover { transform:translateY(-4px); }
    .sp-feat-card:active { transform:scale(.97); }

    /* ══ MOBILE ═══════════════════════════════════════ */
    @media (max-width: 900px) {
      .sp-grid-4 { grid-template-columns:repeat(2,1fr); }
      .sp-grid-3 { grid-template-columns:repeat(2,1fr); }
      .sp-nav-links { display:none; }
      .sp-hamburger { display:flex; }
    }
    @media (max-width: 600px) {
      .sp-grid-4 { grid-template-columns:repeat(2,1fr); gap:12px; }
      .sp-grid-3 { grid-template-columns:1fr; }
      .sp-grid-2 { grid-template-columns:1fr; }
      .sp-grid-auto { grid-template-columns:1fr; gap:12px; }
      .sp-stats { flex-direction:column; }
      .sp-stats > div { border-left:none!important; border-bottom:1px solid rgba(148,163,184,.08); }
      .sp-sticky-cta { display:flex; position:fixed; bottom:0; left:0; right:0; z-index:180;
        padding:12px 16px 16px; background:rgba(3,7,18,.96); border-top:1px solid rgba(14,165,233,.2);
        gap:8px; backdrop-filter:blur(16px); animation:stickyIn .3s ease; }
      .sp-hero-pad { padding-bottom:100px!important; }
      .sp-hide-mobile { display:none!important; }
      .sp-section-pad { padding:56px 16px!important; }
      .sp-card-pad { padding:20px 18px!important; }
      .sp-dev-card { padding:28px 20px!important; }
    }
    @media (max-width: 380px) {
      .sp-grid-4 { grid-template-columns:1fr; }
    }
  `;
  document.head.appendChild(s);
}

/* ══════════════════════════════════════════════════════════════════════════
   HOOKS
   ══════════════════════════════════════════════════════════════════════════ */
function useReveal() {
  useEffect(() => {
    const obs = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); }),
      { threshold: 0.08 }
    );
    document.querySelectorAll('.sp-reveal').forEach(el => obs.observe(el));
    return () => obs.disconnect();
  }, []);
}

function useInterval(cb: () => void, delay: number) {
  const ref = useRef(cb);
  useEffect(() => { ref.current = cb; }, [cb]);
  useEffect(() => {
    const id = setInterval(() => ref.current(), delay);
    return () => clearInterval(id);
  }, [delay]);
}

/* ══════════════════════════════════════════════════════════════════════════
   RIPPLE BUTTON — game-like tactile feedback
   ══════════════════════════════════════════════════════════════════════════ */
interface RippleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  style?: React.CSSProperties;
}
function RippleButton({ onClick, children, style, className = '', ...props }: RippleButtonProps) {
  const [ripples, setRipples] = useState<{ x: number; y: number; id: number }[]>([]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const id = Date.now();
    setRipples(r => [...r, { x: e.clientX - rect.left, y: e.clientY - rect.top, id }]);
    setTimeout(() => setRipples(r => r.filter(rip => rip.id !== id)), 700);
    onClick?.(e);
  }, [onClick]);

  return (
    <button
      className={`sp-btn ${className}`}
      onClick={handleClick}
      style={{ transition: 'transform .1s,box-shadow .15s,filter .1s', ...style }}
      {...props}
    >
      {ripples.map(r => (
        <span key={r.id} style={{
          position: 'absolute', left: r.x - 30, top: r.y - 30,
          width: 60, height: 60, borderRadius: '50%',
          background: 'rgba(255,255,255,0.35)',
          animation: 'ripple .7s ease-out forwards',
          pointerEvents: 'none', zIndex: 0,
        }} />
      ))}
      <span style={{ position: 'relative', zIndex: 1 }}>{children}</span>
    </button>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   COUNTER — 0 → target on viewport entry
   ══════════════════════════════════════════════════════════════════════════ */
function Counter({ to, suffix = '', duration = 1200 }: { to: number; suffix?: string; duration?: number }) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !done.current) {
        done.current = true;
        const t0 = performance.now();
        const tick = (now: number) => {
          const p = Math.min((now - t0) / duration, 1);
          setVal(Math.round((1 - (1 - p) ** 3) * to));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.5 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [to, duration]);
  return <span ref={ref}>{val}{suffix}</span>;
}

/* ══════════════════════════════════════════════════════════════════════════
   PARTICLES
   ══════════════════════════════════════════════════════════════════════════ */
function Particles() {
  const pts = Array.from({ length: 16 }, (_, i) => ({
    left: `${6 + (i * 5.8) % 88}%`,
    size: 2 + (i % 4),
    dur: 11 + (i % 7) * 2.2,
    delay: -(i * 1.4),
    color: i % 3 === 0 ? 'rgba(14,165,233,.55)' : i % 3 === 1 ? 'rgba(139,92,246,.45)' : 'rgba(16,185,129,.4)',
  }));
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {pts.map((p, i) => (
        <div key={i} style={{
          position: 'absolute', bottom: '-8px', left: p.left,
          width: p.size, height: p.size, borderRadius: '50%', background: p.color,
          animation: `floatUp ${p.dur}s ${p.delay}s linear infinite`,
        }} />
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   LIVE ALERT TICKER
   ══════════════════════════════════════════════════════════════════════════ */
const ALERTS = [
  { city: 'גוש דן', type: 'ירי רקטות', icon: '🚨', color: '#f43f5e' },
  { city: 'חיפה', type: 'ירי רקטות', icon: '🚨', color: '#f43f5e' },
  { city: 'באר שבע', type: 'מזל"ט', icon: '⚠️', color: '#f59e0b' },
  { city: 'אשקלון', type: 'ירי רקטות', icon: '🚨', color: '#f43f5e' },
  { city: 'נהריה', type: 'חדירת כלי טיס', icon: '⚠️', color: '#f59e0b' },
];
function LiveAlertTicker() {
  const [idx, setIdx] = useState(0);
  const [secs, setSecs] = useState(2);
  const [show, setShow] = useState(true);
  useInterval(() => {
    setShow(false);
    setTimeout(() => { setIdx(i => (i + 1) % ALERTS.length); setSecs(1); setShow(true); }, 300);
  }, 4000);
  useInterval(() => setSecs(s => s + 1), 1000);
  const a = ALERTS[idx];
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 8,
      background: `${a.color}18`, border: `1px solid ${a.color}50`,
      borderRadius: 999, padding: '7px 18px',
      opacity: show ? 1 : 0, transform: show ? 'translateY(0)' : 'translateY(8px)',
      transition: 'opacity .25s, transform .25s',
      animation: `alertPulse 2s ease-in-out infinite`,
      maxWidth: '90vw',
    }}>
      <span>{a.icon}</span>
      <span style={{ fontSize: 12, color: a.color, fontWeight: 800 }}>אזעקה פעילה</span>
      <span style={{ fontSize: 13, color: 'var(--text-1)', fontWeight: 700 }}>{a.city}</span>
      <span style={{ fontSize: 11, color: 'var(--text-3)' }}>· לפני {secs}שנ׳</span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   LIVE DASHBOARD
   ══════════════════════════════════════════════════════════════════════════ */
const MEMBERS = [
  { name: 'אמא — רחל', loc: 'מקלט ריינס 4' },
  { name: 'אבא — דוד', loc: 'רחוב דיזנגוף' },
  { name: 'נועה (בת 16)', loc: 'בית ספר רמב״ן' },
  { name: 'סבא יוסף', loc: 'לא ידוע' },
];
const STATUSES = ['IN_SHELTER', 'HEADING_TO_SHELTER', 'SAFE', 'NO_RESPONSE'] as const;
type S = typeof STATUSES[number];
const SLABEL: Record<S, string> = { IN_SHELTER: 'במקלט', HEADING_TO_SHELTER: 'בדרך למקלט', SAFE: 'בסדר', NO_RESPONSE: 'אין תגובה' };
const SCOLOR: Record<S, string> = { IN_SHELTER: '#0ea5e9', HEADING_TO_SHELTER: '#f59e0b', SAFE: '#10b981', NO_RESPONSE: '#475569' };

function LiveDashboard() {
  const [st, setSt] = useState<S[]>(['IN_SHELTER', 'HEADING_TO_SHELTER', 'SAFE', 'NO_RESPONSE']);
  const [elapsed, setElapsed] = useState(0);
  const [flash, setFlash] = useState(-1);

  useInterval(() => {
    setSt(prev => {
      const next = [...prev] as S[];
      const i = Math.floor(Math.random() * 4);
      next[i] = STATUSES[(STATUSES.indexOf(next[i]) + 1) % STATUSES.length];
      setFlash(i);
      setTimeout(() => setFlash(-1), 500);
      return next;
    });
  }, 2500);
  useInterval(() => setElapsed(e => e + 1), 1000);

  return (
    <div style={{ background: 'rgba(15,23,42,.75)', border: '1px solid rgba(148,163,184,.12)', borderRadius: 18, backdropFilter: 'blur(20px)', overflow: 'hidden', boxShadow: '0 24px 80px rgba(0,0,0,.45)' }}>
      {/* Header */}
      <div style={{ padding: '11px 16px', background: 'rgba(14,165,233,.08)', borderBottom: '1px solid rgba(148,163,184,.09)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldLogo size={18} />
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-1)' }}>משפחת כהן</span>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981', animation: 'ring-pulse 1.5s ease-in-out infinite' }} />
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-3)' }}>לפני {elapsed} שנ׳</span>
      </div>
      {/* Alert */}
      <div style={{ padding: '7px 16px', background: 'linear-gradient(90deg,rgba(244,63,94,.2),rgba(244,63,94,.03))', borderBottom: '1px solid rgba(244,63,94,.22)', display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#fca5a5' }}>
        <span style={{ animation: 'ring-pulse .8s ease-in-out infinite' }}>🚨</span>
        <strong>אזעקה פעילה</strong>
        <span style={{ color: 'var(--text-3)' }}>· גוש דן · לפני {elapsed + 47} שנ׳</span>
      </div>
      {/* Members */}
      {MEMBERS.map((m, i) => {
        const status = st[i];
        const color = SCOLOR[status];
        const isHeading = status === 'HEADING_TO_SHELTER';
        return (
          <div key={i} style={{
            padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12,
            borderBottom: i < 3 ? '1px solid rgba(148,163,184,.06)' : 'none',
            transition: 'background .3s',
            background: flash === i ? `${color}14` : isHeading ? 'rgba(245,158,11,.04)' : 'transparent',
          }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', flexShrink: 0, background: `${color}22`, border: `2px solid ${color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, transition: 'border-color .3s,background .3s' }}>👤</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-1)', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>📍 {m.loc}</div>
            </div>
            <div style={{ flexShrink: 0 }}>
              <div style={{
                padding: '3px 10px', borderRadius: 999, background: `${color}22`,
                border: `1px solid ${color}`, color, fontSize: 11, fontWeight: 700,
                whiteSpace: 'nowrap', transition: 'all .3s',
                animation: isHeading ? 'ring-pulse 1.1s ease-in-out infinite' : 'none',
              }}>{SLABEL[status]}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   STYLE HELPERS
   ══════════════════════════════════════════════════════════════════════════ */
const grad = (g: string): React.CSSProperties => ({ background: g, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' });
const glass: React.CSSProperties = { background: 'rgba(15,23,42,.62)', border: '1px solid rgba(148,163,184,.12)', borderRadius: 16, backdropFilter: 'blur(16px)' };
const OL = (c: string) => <span style={{ fontSize: 11, color: c, fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase' as const, display: 'block', marginBottom: 10 }} />;

/* ══════════════════════════════════════════════════════════════════════════
   DATA
   ══════════════════════════════════════════════════════════════════════════ */
const STATS = [
  { to: 10, suffix: ' שנ׳', label: 'זמן למקלט — טווח קצר', color: '#f43f5e' },
  { to: 90, suffix: ' שנ׳', label: 'זמן למקלט — טווח רחוק', color: '#f59e0b' },
  { to: 50, suffix: 'מ׳',  label: 'רדיוס זיהוי מקלט', color: '#0ea5e9' },
  { to: 5,  suffix: ' שנ׳', label: 'עדכון מיקום חי', color: '#10b981' },
];
const FEATURES = [
  { icon: '🚨', color: '#f43f5e', title: 'התראות פיקוד העורף', desc: 'ישירות לפי GPS — ללא עיכוב' },
  { icon: '👨‍👩‍👧', color: '#0ea5e9', title: 'סטטוס משפחתי חי', desc: 'מיקום + סטטוס של כולם' },
  { icon: '🗺️', color: '#8b5cf6', title: 'מפה חיה', desc: 'Leaflet עם סמנים חיים' },
  { icon: '🛡️', color: '#10b981', title: 'זיהוי מקלט', desc: 'אוטומטי ב-50 מטר' },
  { icon: '🆘', color: '#f59e0b', title: 'כפתור פאניק', desc: 'GPS + התראה בלחיצה' },
  { icon: '⚡', color: '#6366f1', title: 'SSE בזמן אמת', desc: 'עדכון כל 5 שניות' },
];
const STEPS = [
  { num: '01', icon: '📱', title: 'הירשם', desc: 'מספר טלפון — 2 דקות' },
  { num: '02', icon: '👨‍👩‍👧', title: 'צור קבוצה', desc: 'שלח קוד הצטרפות' },
  { num: '03', icon: '🚨', title: 'קבל התראה', desc: 'פוש מיידי + מפה חיה' },
  { num: '04', icon: '✅', title: 'עדכן סטטוס', desc: 'לחיצה אחת — כולם רואים' },
];
const CASES = [
  { icon: '👨‍👩‍👧‍👦', color: '#0ea5e9', title: 'משפחות', points: ['הורה עוקב אחר ילדים', 'זוגות בנפרד בעת אזעקה', 'סבא וסבתא לבד'] },
  { icon: '🏘️', color: '#10b981', title: 'שכונות', points: ['ועד שכונה 50+ דיירים', 'מוקד שכונתי רואה הכל', 'תיאום חירום מתנדבים'] },
  { icon: '🏢', color: '#8b5cf6', title: 'ארגונים', points: ['200 עובדים בזמן אזעקה', 'מוסדות חינוך', 'גופים ביטחוניים'] },
];

/* ══════════════════════════════════════════════════════════════════════════
   LANDING PAGE
   ══════════════════════════════════════════════════════════════════════════ */
export function LandingPage() {
  const navigate = useNavigate();
  useReveal();
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    injectStyles();
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const ids = ['problem', 'features', 'how', 'demo', 'cases', 'tech'];
    const obs = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) setActiveSection(e.target.id); }),
      { threshold: 0.2 }
    );
    ids.forEach(id => { const el = document.getElementById(id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, []);

  const scrollTo = useCallback((id: string) => {
    setMenuOpen(false);
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), menuOpen ? 200 : 0);
  }, [menuOpen]);

  const navLinkStyle = (anchor: string): React.CSSProperties => ({
    color: activeSection === anchor ? 'var(--brand)' : 'var(--text-2)',
    textDecoration: 'none', fontSize: 13, fontWeight: 500,
    transition: 'color .15s', cursor: 'pointer',
    borderBottom: activeSection === anchor ? '1px solid var(--brand)' : '1px solid transparent',
    paddingBottom: 2,
  });

  const navLinks = [
    ['הבעיה', 'problem'], ['יכולות', 'features'], ['איך עובד', 'how'],
    ['דמו חי', 'demo'], ['שימושים', 'cases'], ['טכנולוגיה', 'tech'],
  ] as const;

  return (
    <div style={{ minHeight: '100vh', direction: 'rtl', position: 'relative', overflowX: 'hidden' }}>
      <AnimatedBackground />

      {/* ══ NAV ═══════════════════════════════════════════════════════════════ */}
      <nav style={{
        position: 'fixed', top: 0, right: 0, left: 0, zIndex: 200,
        background: scrolled || menuOpen ? 'rgba(3,7,18,.95)' : 'rgba(3,7,18,.55)',
        backdropFilter: 'blur(20px)',
        borderBottom: scrolled ? '1px solid rgba(148,163,184,.13)' : '1px solid transparent',
        padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        height: 54, transition: 'background .25s,border-color .25s',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
          <ShieldLogo size={24} />
          <span style={{ ...grad('linear-gradient(135deg,var(--brand),#3b82f6)'), fontWeight: 800, fontSize: 16 }}>SafePing</span>
        </div>

        {/* Desktop links */}
        <div className="sp-nav-links">
          {navLinks.map(([label, anchor]) => (
            <a key={anchor} href={`#${anchor}`}
              onClick={e => { e.preventDefault(); scrollTo(anchor); }}
              style={navLinkStyle(anchor)}
            >{label}</a>
          ))}
        </div>

        {/* Auth + hamburger */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
          <button onClick={() => navigate('/login')} className="sp-btn sp-hide-mobile" style={{ background: 'transparent', border: '1px solid rgba(148,163,184,.22)', borderRadius: 8, padding: '6px 14px', color: 'var(--text-2)', fontSize: 13, transition: 'all .1s' }}>כניסה</button>
          <RippleButton onClick={() => navigate('/register')} style={{ background: 'var(--brand)', borderRadius: 8, padding: '6px 16px', color: '#fff', fontSize: 13, fontWeight: 700, boxShadow: '0 0 18px rgba(14,165,233,.4)' }}>התחל חינם</RippleButton>
          {/* Hamburger */}
          <div className="sp-hamburger" onClick={() => setMenuOpen(o => !o)} role="button" aria-label="תפריט">
            <span style={{ transform: menuOpen ? 'rotate(45deg) translate(5px,5px)' : '' }} />
            <span style={{ opacity: menuOpen ? 0 : 1 }} />
            <span style={{ transform: menuOpen ? 'rotate(-45deg) translate(5px,-5px)' : '' }} />
          </div>
        </div>
      </nav>

      {/* Mobile menu overlay */}
      <div className={`sp-mobile-menu${menuOpen ? ' open' : ''}`}>
        {navLinks.map(([label, anchor]) => (
          <a key={anchor} href={`#${anchor}`}
            onClick={e => { e.preventDefault(); scrollTo(anchor); }}
          >{label}</a>
        ))}
        <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <RippleButton onClick={() => { setMenuOpen(false); navigate('/register'); }} style={{ background: 'linear-gradient(135deg,var(--brand),#3b82f6)', borderRadius: 12, padding: '14px', color: '#fff', fontSize: 16, fontWeight: 800, boxShadow: '0 4px 28px rgba(14,165,233,.5)', width: '100%' }}>
            🛡️ התחל להגן — חינם
          </RippleButton>
          <button onClick={() => { setMenuOpen(false); navigate('/login'); }} style={{ background: 'transparent', border: '1px solid rgba(148,163,184,.2)', borderRadius: 12, padding: '14px', color: 'var(--text-1)', fontSize: 15, cursor: 'pointer', width: '100%' }}>כניסה</button>
        </div>
      </div>

      {/* ══ HERO ══════════════════════════════════════════════════════════════ */}
      <section className="sp-hero-pad" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '120px 20px 80px', position: 'relative' }}>
        <Particles />
        <div style={{ position: 'absolute', top: '18%', right: '10%', width: 380, height: 380, borderRadius: '50%', background: 'radial-gradient(circle,rgba(14,165,233,.12) 0%,transparent 70%)', pointerEvents: 'none', animation: 'orb 8s ease-in-out infinite' }} />
        <div style={{ position: 'absolute', bottom: '20%', left: '5%', width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(139,92,246,.1) 0%,transparent 70%)', pointerEvents: 'none', animation: 'orb 11s ease-in-out infinite 2s' }} />

        <div style={{ marginBottom: 22 }}><LiveAlertTicker /></div>

        <div style={{ animation: 'float 5s ease-in-out infinite', marginBottom: 22 }}>
          <ShieldLogo size={82} />
        </div>

        <h1 style={{
          fontSize: 'clamp(28px,6.5vw,76px)', fontWeight: 900,
          margin: '0 0 16px', lineHeight: 1.08, maxWidth: 820, padding: '0 8px',
          background: 'linear-gradient(270deg,#e2e8f0,var(--brand),#8b5cf6,#e2e8f0)',
          backgroundSize: '300% 300%',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          animation: 'shimmerMove 5s ease infinite',
        }}>
          כשמגיעה אזעקה — דע שהמשפחה בטוחה
        </h1>

        <p style={{ fontSize: 'clamp(14px,2vw,19px)', color: 'var(--text-2)', maxWidth: 560, lineHeight: 1.75, margin: '0 0 8px', padding: '0 12px' }}>
          SafePing מחבר את כל בני המשפחה בזמן חירום — מיקום חי, סטטוס בלחיצה, זיהוי מקלט אוטומטי.
        </p>
        <p style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 36 }}>חינם לחלוטין · ללא כרטיס אשראי · מוכן תוך 2 דקות</p>

        {/* CTA buttons */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 52, width: '100%', maxWidth: 500 }}>
          <RippleButton
            onClick={() => navigate('/register')}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 10px 48px rgba(14,165,233,.65)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 4px 32px rgba(14,165,233,.45)'; }}
            style={{
              flex: 1, minWidth: 200,
              background: 'linear-gradient(135deg,var(--brand),#3b82f6)',
              borderRadius: 14, padding: '15px 24px',
              color: '#fff', fontSize: 16, fontWeight: 800,
              boxShadow: '0 4px 32px rgba(14,165,233,.45)',
            }}>
            🛡️ התחל להגן — חינם
          </RippleButton>
          <RippleButton
            onClick={() => scrollTo('demo')}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(14,165,233,.6)'; e.currentTarget.style.background = 'rgba(14,165,233,.08)'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(148,163,184,.2)'; e.currentTarget.style.background = 'rgba(15,23,42,.8)'; }}
            style={{
              flex: 1, minWidth: 160,
              background: 'rgba(15,23,42,.8)', border: '1px solid rgba(148,163,184,.2)',
              borderRadius: 14, padding: '15px 24px',
              color: 'var(--text-1)', fontSize: 15, fontWeight: 600,
            }}>
            ראה דמו ↓
          </RippleButton>
        </div>

        {/* Stats bar */}
        <div className="sp-stats" style={{ ...glass, overflow: 'hidden', maxWidth: 760, width: '100%' }}>
          {STATS.map((s, i) => (
            <div key={i} style={{ flex: '1 1 150px', padding: '16px 20px', textAlign: 'center', borderLeft: i < STATS.length - 1 ? '1px solid rgba(148,163,184,.08)' : 'none' }}>
              <div style={{ fontSize: 'clamp(20px,3vw,30px)', fontWeight: 900, ...grad(`linear-gradient(135deg,${s.color},${s.color}bb)`), marginBottom: 4 }}>
                <Counter to={s.to} suffix={s.suffix} />
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-3)', lineHeight: 1.4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ══ PROBLEM ═══════════════════════════════════════════════════════════ */}
      <section id="problem" className="sp-section-pad" style={{ padding: '80px 20px', maxWidth: 1040, margin: '0 auto' }}>
        <div className="sp-reveal" style={{ textAlign: 'center', marginBottom: 48 }}>
          <span style={{ fontSize: 11, color: '#f43f5e', fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', display: 'block', marginBottom: 10 }}>המציאות הישראלית</span>
          <h2 style={{ fontSize: 'clamp(22px,4vw,42px)', fontWeight: 900, margin: '0 0 14px', ...grad('linear-gradient(135deg,#f43f5e,#f59e0b)') }}>
            בין 10 ל-90 שניות — זהו כל הזמן שיש לך
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: 15, maxWidth: 560, margin: '0 auto', lineHeight: 1.8 }}>
            כאשר נשמעת אזעקה, יש לתושבים 10–90 שניות. ברוב הזמן — אתה לא יודע איפה המשפחה.
          </p>
        </div>
        <div className="sp-grid-3">
          {[
            { icon: '😰', color: '#f43f5e', title: 'חוסר ודאות', desc: 'ילד בבית ספר, בן זוג בעבודה, הורה לבד — מי הגיע למקלט?' },
            { icon: '📵', color: '#f59e0b', title: 'עומס על הרשת', desc: 'בזמן אזעקה רשתות סלולר עמוסות. WhatsApp מתעכב.' },
            { icon: '⏱️', color: '#0ea5e9', title: 'זמן אמת = חיים', desc: 'עדכון כל 5 שניות — לא כל דקה. ההבדל שמשנה.' },
          ].map((c, i) => (
            <div key={i} className={`sp-reveal d${i + 1} sp-feat-card sp-card-pad`} style={{ ...glass, padding: 24, borderTop: `3px solid ${c.color}` }}>
              <div style={{ fontSize: 34, marginBottom: 12 }}>{c.icon}</div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-1)', marginBottom: 7 }}>{c.title}</h3>
              <p style={{ color: 'var(--text-2)', fontSize: 13, lineHeight: 1.7, margin: 0 }}>{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ══ FEATURES ══════════════════════════════════════════════════════════ */}
      <section id="features" className="sp-section-pad" style={{ padding: '80px 20px', maxWidth: 1100, margin: '0 auto' }}>
        <div className="sp-reveal" style={{ textAlign: 'center', marginBottom: 48 }}>
          <span style={{ fontSize: 11, color: 'var(--brand)', fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', display: 'block', marginBottom: 10 }}>יכולות</span>
          <h2 style={{ fontSize: 'clamp(22px,4vw,42px)', fontWeight: 900, margin: '0 0 14px', ...grad('linear-gradient(135deg,var(--brand),#8b5cf6)') }}>
            כל מה שצריך — בפלטפורמה אחת
          </h2>
        </div>
        <div className="sp-grid-auto">
          {FEATURES.map((f, i) => (
            <div key={i}
              className={`sp-reveal d${(i % 3) + 1} sp-feat-card sp-card-pad`}
              onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 14px 44px ${f.color}28`; e.currentTarget.style.borderRightColor = f.color; }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = ''; e.currentTarget.style.borderRightColor = `${f.color}55`; }}
              style={{ ...glass, padding: '22px 22px', borderRight: `4px solid ${f.color}55` }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <div style={{ width: 42, height: 42, borderRadius: 10, fontSize: 20, background: `${f.color}18`, border: `1px solid ${f.color}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{f.icon}</div>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-1)', margin: 0 }}>{f.title}</h3>
              </div>
              <p style={{ color: 'var(--text-2)', fontSize: 13, lineHeight: 1.65, margin: 0 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ══ HOW IT WORKS ══════════════════════════════════════════════════════ */}
      <section id="how" className="sp-section-pad" style={{ padding: '80px 20px', maxWidth: 960, margin: '0 auto' }}>
        <div className="sp-reveal" style={{ textAlign: 'center', marginBottom: 52 }}>
          <span style={{ fontSize: 11, color: '#10b981', fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', display: 'block', marginBottom: 10 }}>כיצד עובד</span>
          <h2 style={{ fontSize: 'clamp(22px,4vw,42px)', fontWeight: 900, margin: '0 0 14px', ...grad('linear-gradient(135deg,#10b981,var(--brand))') }}>
            מוכן תוך שתי דקות
          </h2>
        </div>
        <div style={{ position: 'relative' }}>
          <div className="sp-hide-mobile" style={{ position: 'absolute', top: 44, right: '12.5%', left: '12.5%', height: 2, background: 'linear-gradient(to left,#10b981,var(--brand),#8b5cf6,#f59e0b)', opacity: .28, zIndex: 0 }} />
          <div className="sp-grid-4" style={{ position: 'relative', zIndex: 1 }}>
            {STEPS.map((s, i) => (
              <div key={i} className={`sp-reveal d${i + 1}`} style={{ textAlign: 'center', padding: '0 4px' }}>
                <div style={{ width: 68, height: 68, borderRadius: '50%', margin: '0 auto 18px', background: 'rgba(14,165,233,.1)', border: '2px solid rgba(14,165,233,.32)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 24px rgba(14,165,233,.1)' }}>
                  <div style={{ fontSize: 22 }}>{s.icon}</div>
                  <div style={{ fontSize: 9, color: 'var(--brand)', fontWeight: 800 }}>{s.num}</div>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-1)', marginBottom: 7 }}>{s.title}</h3>
                <p style={{ color: 'var(--text-2)', fontSize: 12, lineHeight: 1.7, margin: 0 }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ LIVE DEMO ═════════════════════════════════════════════════════════ */}
      <section id="demo" className="sp-section-pad" style={{ padding: '80px 20px', maxWidth: 860, margin: '0 auto' }}>
        <div className="sp-reveal" style={{ textAlign: 'center', marginBottom: 40 }}>
          <span style={{ fontSize: 11, color: '#8b5cf6', fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', display: 'block', marginBottom: 10 }}>דמו חי</span>
          <h2 style={{ fontSize: 'clamp(22px,4vw,42px)', fontWeight: 900, margin: '0 0 12px', ...grad('linear-gradient(135deg,#8b5cf6,var(--brand))') }}>
            ככה נראה לוח הבקרה
          </h2>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#10b981', background: 'rgba(16,185,129,.1)', border: '1px solid rgba(16,185,129,.3)', borderRadius: 999, padding: '4px 14px', marginTop: 8 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', animation: 'ring-pulse 1.5s ease-in-out infinite' }} />
            הדמו פעיל — מתעדכן כל 2.5 שניות
          </div>
        </div>
        <div className="sp-reveal d1"><LiveDashboard /></div>
      </section>

      {/* ══ SHELTER WORKFLOW ══════════════════════════════════════════════════ */}
      <section className="sp-section-pad" style={{ padding: '60px 20px', maxWidth: 860, margin: '0 auto' }}>
        <div className="sp-reveal" style={{ textAlign: 'center', marginBottom: 36 }}>
          <h2 style={{ fontSize: 'clamp(20px,3.5vw,36px)', fontWeight: 900, margin: '0 0 10px', ...grad('linear-gradient(135deg,#f59e0b,#f43f5e)') }}>
            מסע המשתמש בזמן אזעקה
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: 13 }}>שלוש לחיצות — המשפחה יודעת שאתה בטוח</p>
        </div>
        <div className="sp-reveal d1" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6 }}>
          {([
            { emoji: '🚨', label: 'אזעקה', sublabel: 'פוש מיידי', color: '#f43f5e', bg: 'rgba(244,63,94,.1)' },
            { emoji: '🏃', label: 'בדרך', sublabel: 'לחיצה + GPS', color: '#f59e0b', bg: 'rgba(245,158,11,.1)' },
            { emoji: '🛡️', label: 'במקלט', sublabel: 'זיהוי 50מ׳', color: '#0ea5e9', bg: 'rgba(14,165,233,.1)' },
          ] as const).map((node, i) => (
            <React.Fragment key={i}>
              {i > 0 && <div style={{ fontSize: 20, color: '#334155', flexShrink: 0 }}>→</div>}
              <div style={{ ...glass, flex: 1, minWidth: 130, maxWidth: 210, padding: '18px 14px', textAlign: 'center', background: node.bg, border: `1px solid ${node.color}40` }}>
                <div style={{ fontSize: 34, marginBottom: 8 }}>{node.emoji}</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: node.color, marginBottom: 5 }}>{node.label}</div>
                <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{node.sublabel}</div>
              </div>
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* ══ USE CASES ═════════════════════════════════════════════════════════ */}
      <section id="cases" className="sp-section-pad" style={{ padding: '80px 20px', maxWidth: 1060, margin: '0 auto' }}>
        <div className="sp-reveal" style={{ textAlign: 'center', marginBottom: 48 }}>
          <span style={{ fontSize: 11, color: '#0ea5e9', fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', display: 'block', marginBottom: 10 }}>שימושים</span>
          <h2 style={{ fontSize: 'clamp(22px,4vw,42px)', fontWeight: 900, margin: '0 0 14px', ...grad('linear-gradient(135deg,#0ea5e9,#10b981)') }}>
            לכל מי שרוצה לדעת שהמשפחה בטוחה
          </h2>
        </div>
        <div className="sp-grid-3">
          {CASES.map((c, i) => (
            <div key={i} className={`sp-reveal d${i + 1} sp-feat-card sp-card-pad`} style={{ ...glass, padding: 24, borderBottom: `3px solid ${c.color}` }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>{c.icon}</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-1)', marginBottom: 14 }}>{c.title}</h3>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {c.points.map((p, j) => (
                  <li key={j} style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.7, paddingBottom: j < c.points.length - 1 ? 7 : 0, borderBottom: j < c.points.length - 1 ? '1px solid rgba(148,163,184,.07)' : 'none', display: 'flex', alignItems: 'flex-start', gap: 7 }}>
                    <span style={{ color: c.color, flexShrink: 0 }}>✓</span>{p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* ══ TECH ══════════════════════════════════════════════════════════════ */}
      <section id="tech" className="sp-section-pad" style={{ padding: '80px 20px', maxWidth: 1060, margin: '0 auto' }}>
        <div className="sp-reveal" style={{ textAlign: 'center', marginBottom: 48 }}>
          <span style={{ fontSize: 11, color: '#10b981', fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', display: 'block', marginBottom: 10 }}>טכנולוגיה</span>
          <h2 style={{ fontSize: 'clamp(22px,4vw,42px)', fontWeight: 900, margin: '0 0 14px', ...grad('linear-gradient(135deg,#10b981,#6366f1)') }}>
            תשתית שבנויה לעמוד בלחץ
          </h2>
        </div>
        <div className="sp-grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(220px,100%),1fr))' }}>
          {[
            { icon: '📡', color: '#f43f5e', title: 'פיקוד העורף', desc: 'API ישיר — התראות לפי GPS' },
            { icon: '📍', color: '#0ea5e9', title: 'GPS מדויק', desc: 'watchPosition + Haversine + Nominatim' },
            { icon: '🔄', color: '#10b981', title: 'SSE בזמן אמת', desc: 'FastAPI asyncio — כל 5 שניות' },
            { icon: '🔐', color: '#8b5cf6', title: 'JWT מאובטח', desc: 'כניסה לפי טלפון, bcrypt' },
          ].map((t, i) => (
            <div key={i} className={`sp-reveal d${i + 1} sp-card-pad`} style={{ ...glass, padding: '22px 20px', textAlign: 'center' }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', margin: '0 auto 14px', background: `${t.color}14`, border: `1px solid ${t.color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>{t.icon}</div>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)', marginBottom: 7 }}>{t.title}</h3>
              <p style={{ color: 'var(--text-2)', fontSize: 12, lineHeight: 1.65, margin: 0 }}>{t.desc}</p>
            </div>
          ))}
        </div>
        <div className="sp-reveal" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 36 }}>
          {['🛡️ פיקוד העורף', '🔐 JWT', '📡 SSE', '🗺️ OpenStreetMap', '⚡ FastAPI', '🇮🇱 ישראל'].map(b => (
            <div key={b} style={{ padding: '6px 13px', background: 'rgba(148,163,184,.06)', border: '1px solid rgba(148,163,184,.12)', borderRadius: 999, fontSize: 12, color: 'var(--text-2)' }}>{b}</div>
          ))}
        </div>
      </section>

      {/* ══ ENTERPRISE CTA ════════════════════════════════════════════════════ */}
      <section className="sp-section-pad" style={{ padding: '60px 20px', maxWidth: 840, margin: '0 auto 20px' }}>
        <div className="sp-reveal" style={{
          position: 'relative', overflow: 'hidden', borderRadius: 20,
          padding: '56px 40px', textAlign: 'center',
          background: 'linear-gradient(135deg,rgba(14,165,233,.14),rgba(139,92,246,.11))',
          animation: 'borderGlow 4s ease-in-out infinite',
          boxShadow: '0 0 80px rgba(14,165,233,.08)',
        }}>
          <div style={{ position: 'absolute', top: '-40%', right: '-15%', width: '55%', height: '180%', borderRadius: '50%', background: 'radial-gradient(circle,rgba(14,165,233,.1) 0%,transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🛡️</div>
            <h2 style={{ fontSize: 'clamp(22px,4vw,40px)', fontWeight: 900, margin: '0 0 12px', lineHeight: 1.15, ...grad('linear-gradient(135deg,#e2e8f0,var(--brand),#8b5cf6)') }}>
              הגן על המשפחה שלך — עכשיו
            </h2>
            <p style={{ color: 'var(--text-2)', fontSize: 14, maxWidth: 480, margin: '0 auto 30px', lineHeight: 1.8 }}>
              ב-2 דקות תהיה מחובר ומוגן. SafePing חינמי לחלוטין — ותמיד יהיה.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <RippleButton
                onClick={() => navigate('/register')}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 12px 48px rgba(14,165,233,.65)'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 4px 32px rgba(14,165,233,.5)'; }}
                style={{ background: 'linear-gradient(135deg,var(--brand),#3b82f6)', borderRadius: 12, padding: '14px 36px', color: '#fff', fontSize: 16, fontWeight: 800, boxShadow: '0 4px 32px rgba(14,165,233,.5)', flex: '1 1 200px', maxWidth: 260 }}>
                📱 הצטרף חינם עכשיו
              </RippleButton>
              <RippleButton
                onClick={() => navigate('/shelter')}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(14,165,233,.7)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(14,165,233,.3)'; }}
                style={{ background: 'transparent', border: '1px solid rgba(14,165,233,.3)', borderRadius: 12, padding: '14px 36px', color: 'var(--text-1)', fontSize: 15, fontWeight: 600, flex: '1 1 160px', maxWidth: 220 }}>
                לוח מקלט ←
              </RippleButton>
            </div>
            <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 20 }}>✓ ללא כרטיס אשראי &nbsp;·&nbsp; ✓ קוד פתוח &nbsp;·&nbsp; ✓ ללא פרסומות</p>
          </div>
        </div>
      </section>

      {/* ══ DEVELOPER CREDIT ══════════════════════════════════════════════════ */}
      <section className="sp-section-pad" style={{ padding: '40px 20px 60px', maxWidth: 560, margin: '0 auto' }}>
        <div className="sp-reveal" style={{ textAlign: 'center', marginBottom: 24 }}>
          <span style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>אודות המפתח</span>
          <p style={{ fontSize: 15, color: 'var(--text-2)', fontWeight: 500 }}>SafePing נבנה עם ❤️ לביטחון ישראל</p>
        </div>
        <div
          className="sp-reveal d1 sp-dev-card"
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = '0 20px 60px rgba(14,165,233,.18)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
          style={{ ...glass, padding: '36px 40px', textAlign: 'center', border: '1px solid rgba(14,165,233,.2)', boxShadow: '0 8px 40px rgba(14,165,233,.07)', transition: 'transform .25s,box-shadow .25s' }}
        >
          <div style={{ width: 68, height: 68, borderRadius: '50%', margin: '0 auto 16px', background: 'linear-gradient(135deg,var(--brand),#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, boxShadow: '0 0 30px rgba(14,165,233,.4)' }}>👨‍💻</div>
          <h3 style={{ fontSize: 22, fontWeight: 900, margin: '0 0 5px', ...grad('linear-gradient(135deg,var(--brand),#8b5cf6)') }}>יוסף אלישר</h3>
          <p style={{ fontSize: 13, color: 'var(--text-3)', margin: '0 0 22px' }}>Full Stack Developer</p>
          <div style={{ width: 44, height: 2, background: 'linear-gradient(90deg,var(--brand),#8b5cf6)', borderRadius: 1, margin: '0 auto 22px' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <a href="tel:0584423342"
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(14,165,233,.16)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(14,165,233,.08)'; }}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--text-1)', textDecoration: 'none', fontSize: 16, fontWeight: 600, padding: '11px 20px', borderRadius: 10, background: 'rgba(14,165,233,.08)', border: '1px solid rgba(14,165,233,.2)', transition: 'background .15s', minHeight: 48 }}>
              📞 058-442-3342
            </a>
            <a href="mailto:jelyashar@gmail.com"
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(139,92,246,.16)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(139,92,246,.08)'; }}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--text-1)', textDecoration: 'none', fontSize: 14, fontWeight: 500, padding: '11px 20px', borderRadius: 10, background: 'rgba(139,92,246,.08)', border: '1px solid rgba(139,92,246,.2)', transition: 'background .15s', minHeight: 48 }}>
              ✉️ jelyashar@gmail.com
            </a>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 20, lineHeight: 1.6 }}>שאלות? רוצה לשתף פעולה? תמיד שמח לעזור.</p>
        </div>
      </section>

      {/* ══ FOOTER ════════════════════════════════════════════════════════════ */}
      <footer style={{ borderTop: '1px solid rgba(148,163,184,.08)', padding: '44px 24px 88px', maxWidth: 1080, margin: '0 auto' }}>
        <div className="sp-grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(180px,100%),1fr))', gap: 28, marginBottom: 36 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <ShieldLogo size={22} />
              <span style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-1)' }}>SafePing</span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.7, maxWidth: 190 }}>מערכת הגנה משפחתית לזמן חירום. בנויה בישראל.</p>
            <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-3)' }}>נבנה עם ❤️ לביטחון ישראל</div>
          </div>
          <div>
            <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-1)', marginBottom: 12, letterSpacing: 1, textTransform: 'uppercase' }}>מוצר</h4>
            {['דשבורד משפחתי', 'לוח מקלט', 'התראות', 'מפה חיה', 'כפתור פאניק'].map(item => (
              <div key={item} style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 7 }}>{item}</div>
            ))}
          </div>
          <div>
            <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-1)', marginBottom: 12, letterSpacing: 1, textTransform: 'uppercase' }}>איך עובד</h4>
            {['הירשם', 'צור קבוצה', 'קבל התראה', 'שתף סטטוס'].map(item => (
              <div key={item} style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 7 }}>{item}</div>
            ))}
          </div>
          <div>
            <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-1)', marginBottom: 12, letterSpacing: 1, textTransform: 'uppercase' }}>התחל</h4>
            <RippleButton onClick={() => navigate('/register')} style={{ display: 'block', width: '100%', background: 'var(--brand)', borderRadius: 8, padding: '11px 0', color: '#fff', fontSize: 14, fontWeight: 700, marginBottom: 8, boxShadow: '0 2px 14px rgba(14,165,233,.3)', minHeight: 44 }}>הצטרף חינם</RippleButton>
            <button onClick={() => navigate('/login')} style={{ display: 'block', width: '100%', background: 'transparent', border: '1px solid rgba(148,163,184,.18)', borderRadius: 8, padding: '11px 0', color: 'var(--text-2)', cursor: 'pointer', fontSize: 14, minHeight: 44 }}>כניסה</button>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, borderTop: '1px solid rgba(148,163,184,.07)', paddingTop: 18 }}>
          <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
            © 2024 SafePing · פותח על ידי{' '}
            <a href="mailto:jelyashar@gmail.com" style={{ color: 'var(--brand)', textDecoration: 'none' }}>יוסף אלישר</a>
          </div>
          <div style={{ display: 'flex', gap: 14, fontSize: 12, color: 'var(--text-3)' }}>
            <span>פרטיות</span><span>תנאי שימוש</span><span>יצירת קשר</span>
          </div>
        </div>
      </footer>

      {/* ══ STICKY MOBILE CTA ═════════════════════════════════════════════════ */}
      <div className="sp-sticky-cta">
        <RippleButton onClick={() => navigate('/register')} style={{ flex: 1, background: 'linear-gradient(135deg,var(--brand),#3b82f6)', borderRadius: 12, padding: '14px', color: '#fff', fontSize: 15, fontWeight: 800, boxShadow: '0 0 24px rgba(14,165,233,.5)', minHeight: 52 }}>
          🛡️ הצטרף חינם
        </RippleButton>
        <button onClick={() => navigate('/login')} style={{ flex: '0 0 80px', background: 'rgba(148,163,184,.1)', border: '1px solid rgba(148,163,184,.2)', borderRadius: 12, padding: '14px', color: 'var(--text-2)', fontSize: 14, cursor: 'pointer', minHeight: 52 }}>כניסה</button>
      </div>
    </div>
  );
}
