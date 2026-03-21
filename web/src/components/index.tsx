import React, { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../services/api';

// -- useRipple --
export function useRipple() {
  return (e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const circle = document.createElement('span');
    const d = Math.max(el.clientWidth, el.clientHeight);
    const r = el.getBoundingClientRect();
    circle.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;
    circle.classList.add('ripple');
    el.querySelector('.ripple')?.remove();
    el.appendChild(circle);
  };
}

// -- Button --
type BtnVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost' | 'warning';
type BtnSize = 'xs' | 'sm' | 'md' | 'lg';

const BTN_VARIANTS: Record<BtnVariant, React.CSSProperties> = {
  primary:   { background: 'var(--brand)',   color: '#fff',           border: '1px solid transparent' },
  secondary: { background: 'var(--surface-2)', color: 'var(--text-1)', border: '1px solid var(--border-2)' },
  danger:    { background: 'var(--danger)',   color: '#fff',           border: '1px solid transparent' },
  success:   { background: 'var(--success)',  color: '#fff',           border: '1px solid transparent' },
  warning:   { background: 'var(--warning)',  color: '#000',           border: '1px solid transparent' },
  ghost:     { background: 'transparent',     color: 'var(--text-2)',  border: '1px solid var(--border)' },
};
const BTN_SIZES: Record<BtnSize, React.CSSProperties> = {
  xs: { padding: '4px 10px',  fontSize: 12, borderRadius: 6,  height: 28 },
  sm: { padding: '6px 14px',  fontSize: 13, borderRadius: 8,  height: 32 },
  md: { padding: '8px 18px',  fontSize: 14, borderRadius: 10, height: 38 },
  lg: { padding: '11px 24px', fontSize: 15, borderRadius: 12, height: 46 },
};

export function Button({ variant='primary', size='md', isLoading=false, children, className='', disabled, style, onClick, ...props }: {
  variant?: BtnVariant; size?: BtnSize; isLoading?: boolean;
  children: React.ReactNode; className?: string; disabled?: boolean;
  style?: React.CSSProperties; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  [k:string]: any;
}) {
  const ripple = useRipple();
  return (
    <button
      className={`ripple-container ${className}`}
      disabled={disabled || isLoading}
      onClick={(e) => { ripple(e); onClick?.(e); }}
      style={{
        ...BTN_VARIANTS[variant], ...BTN_SIZES[size],
        fontFamily: 'Heebo, sans-serif', fontWeight: 600,
        cursor: disabled || isLoading ? 'not-allowed' : 'pointer',
        opacity: disabled || isLoading ? 0.5 : 1,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        transition: 'opacity 0.15s, transform 0.15s, box-shadow 0.15s',
        userSelect: 'none', whiteSpace: 'nowrap',
        ...style,
      }}
      onMouseEnter={e => { if (!disabled && !isLoading) (e.currentTarget as HTMLElement).style.opacity = '0.88'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.opacity = disabled||isLoading?'0.5':'1'; }}
      {...props}
    >
      {isLoading
        ? <><span style={{ width:14, height:14, border:'2px solid rgba(255,255,255,0.3)', borderTopColor:'currentColor', borderRadius:'50%', display:'inline-block', animation:'spin 0.7s linear infinite' }} /> {'\u05D8\u05D5\u05E2\u05DF...'}</>
        : children}
    </button>
  );
}

// -- Card --
export function Card({ children, className='', title, action, style, animationDelay }: {
  children: React.ReactNode; className?: string; title?: string;
  action?: React.ReactNode; style?: React.CSSProperties; animationDelay?: string;
}) {
  return (
    <div className={`card ${className}`} style={{
      padding: '16px',
      animation: 'fadeInUp 0.6s ease-out both',
      animationDelay: animationDelay || '0s',
      ...style,
    }}>
      {(title || action) && (
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
          {title && <span style={{ fontSize:13, fontWeight:700, color:'var(--text-2)', textTransform:'uppercase', letterSpacing:'0.05em' }}>{title}</span>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

// -- StatusBadge --
const STATUS_MAP: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  SAFE:         { label:'\u05D1\u05E1\u05D3\u05E8',       color:'var(--success)', bg:'var(--success-dim)', icon:'\u2713' },
  NEED_HELP:    { label:'\u05E6\u05E8\u05D9\u05DA \u05E2\u05D6\u05E8\u05D4',  color:'var(--danger)',  bg:'var(--danger-dim)',  icon:'!' },
  NO_RESPONSE:  { label:'\u05D0\u05D9\u05DF \u05EA\u05D2\u05D5\u05D1\u05D4',  color:'var(--text-3)', bg:'rgba(71,85,105,0.2)', icon:'?' },
  IN_SHELTER:   { label:'\u05D1\u05DE\u05E7\u05DC\u05D8',      color:'var(--brand)',   bg:'var(--brand-dim)',   icon:'\uD83D\uDEE1' },
  IN_MAMAD:     { label:'\u05D1\u05DE\u05DE"\u05D3',      color:'#3b82f6',        bg:'rgba(59,130,246,0.15)', icon:'\uD83C\uDFE0' },
  HEADING_TO_SHELTER: { label:'\u05D1\u05D3\u05E8\u05DA', color:'var(--warning)', bg:'var(--warning-dim)', icon:'\u2192' },
  PANIC:        { label:'\u05D7\u05D9\u05E8\u05D5\u05DD',      color:'var(--danger)',  bg:'var(--danger-dim)',  icon:'\uD83D\uDEA8' },
};

/** Hex colors for use in canvas/SVG/map markers where CSS vars don't work. */
export const STATUS_HEX: Record<string, string> = {
  SAFE: '#10b981',
  IN_SHELTER: '#0ea5e9',
  IN_MAMAD: '#3b82f6',
  HEADING_TO_SHELTER: '#f59e0b',
  NEED_HELP: '#f43f5e',
  PANIC: '#f43f5e',
  NO_RESPONSE: '#475569',
};

export const STATUS_LABEL_HE: Record<string, string> = {
  SAFE: '\u05D1\u05E1\u05D3\u05E8',
  IN_SHELTER: '\u05D1\u05DE\u05E7\u05DC\u05D8',
  IN_MAMAD: '\u05D1\u05DE\u05DE"\u05D3',
  HEADING_TO_SHELTER: '\u05D1\u05D3\u05E8\u05DA',
  NEED_HELP: '\u05E6\u05E8\u05D9\u05DA \u05E2\u05D6\u05E8\u05D4',
  PANIC: '\u05D7\u05D9\u05E8\u05D5\u05DD',
  NO_RESPONSE: '\u05D0\u05D9\u05DF \u05EA\u05D2\u05D5\u05D1\u05D4',
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS_MAP[status] || STATUS_MAP.NO_RESPONSE;
  return (
    <span style={{
      display:'inline-flex', alignItems:'center', gap:4,
      background:s.bg, color:s.color,
      border:`1px solid ${s.color}30`,
      borderRadius:6, padding:'2px 8px',
      fontSize:12, fontWeight:600, lineHeight:'20px',
    }}>
      <span style={{ fontSize:10 }}>{s.icon}</span> {s.label}
    </span>
  );
}

// -- Input --
export function Input({ label, error, style, className='', ...props }: {
  label: string; error?: string; style?: React.CSSProperties; className?: string; [k:string]: any;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ marginBottom:14 }}>
      <label style={{ display:'block', fontSize:12, fontWeight:600, color:'var(--text-2)', marginBottom:5, letterSpacing:'0.03em' }}>{label}</label>
      <input
        className={className}
        style={{
          width:'100%', background:'var(--surface-2)',
          border:`1px solid ${focused ? 'var(--brand)' : error ? 'var(--danger)' : 'var(--border-2)'}`,
          borderRadius:8, padding:'9px 12px',
          color:'var(--text-1)', fontSize:14, fontFamily:'Heebo, sans-serif',
          outline:'none', transition:'border-color 0.15s',
          boxShadow: focused ? 'var(--glow-brand)' : 'none',
          direction: 'rtl',
          ...style,
        }}
        onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
        {...props}
      />
      {error && <p style={{ marginTop:4, fontSize:11, color:'var(--danger)' }}>{error}</p>}
    </div>
  );
}

// -- Alert --
const ALERT_MAP: Record<string, { color: string; bg: string; border: string }> = {
  success: { color:'var(--success)', bg:'var(--success-dim)', border:'var(--success-border)' },
  error:   { color:'var(--danger)',  bg:'var(--danger-dim)',  border:'var(--danger-border)' },
  info:    { color:'var(--brand)',   bg:'var(--brand-dim)',   border:'var(--brand-border)' },
  warning: { color:'var(--warning)', bg:'var(--warning-dim)', border:'var(--warning-border)' },
};

export function Alert({ type, message, onClose }: { type:'success'|'error'|'info'|'warning'; message:string; onClose?:()=>void }) {
  const s = ALERT_MAP[type];
  return (
    <div style={{
      display:'flex', alignItems:'center', justifyContent:'space-between',
      background:s.bg, border:`1px solid ${s.border}`,
      borderRadius:8, padding:'10px 14px', marginBottom:12,
      fontSize:13, color:s.color, animation:'fade-up 0.2s ease',
    }}>
      <span>{message}</span>
      {onClose && <button onClick={onClose} style={{ background:'none', border:'none', color:s.color, cursor:'pointer', fontSize:16, lineHeight:1, marginRight:8, opacity:0.7 }}>{'\u00D7'}</button>}
    </div>
  );
}

// -- Avatar --
const AVATAR_COLORS = ['#0ea5e9','#8b5cf6','#10b981','#f59e0b','#f43f5e','#06b6d4'];

export function Avatar({ name, imageUrl, size=36, status }: {
  name: string; imageUrl?: string|null; size?: number; status?: string;
}) {
  const initials = name.trim().split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
  const color = AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
  const ringClass = status === 'SAFE' ? 'status-ring-safe'
    : status === 'NEED_HELP' ? 'status-ring-help'
    : status === 'IN_SHELTER' ? 'status-ring-shelter'
    : status ? 'status-ring-none'
    : '';

  return imageUrl
    ? <img src={imageUrl} alt={name} className={ringClass} style={{ width:size, height:size, borderRadius:'50%', objectFit:'cover', flexShrink:0 }} />
    : <div className={ringClass} style={{
        width:size, height:size, borderRadius:'50%', flexShrink:0,
        background:`${color}20`, color, fontWeight:700,
        fontSize:size*0.38, display:'flex', alignItems:'center', justifyContent:'center',
      }}>{initials}</div>;
}

// -- AvatarUpload --
export function AvatarUpload({ name, avatarUrl, onUpload }: { name:string; avatarUrl:string|null; onUpload:(url:string)=>void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { const r = await api.uploadAvatar(file); onUpload(r.avatar_url); } catch {}
    setUploading(false);
  };
  return (
    <div style={{ position:'relative', display:'inline-block', cursor:'pointer' }} onClick={()=>fileRef.current?.click()}>
      <Avatar name={name} imageUrl={avatarUrl} size={40} />
      <div style={{ position:'absolute', bottom:-2, left:-2, width:16, height:16, borderRadius:'50%', background:'var(--brand)', border:'2px solid var(--bg)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:8 }}>
        {uploading ? '\u23F3' : '\u270E'}
      </div>
      <input ref={fileRef} type="file" accept="image/*" style={{ display:'none' }} onChange={handleFile} />
    </div>
  );
}

// -- LiveDot --
export function LiveDot({ color='var(--success)' }: { color?: string }) {
  return <span style={{ display:'inline-block', width:7, height:7, borderRadius:'50%', background:color, animation:'pulse-dot 2s ease-in-out infinite' }} />;
}

// -- ShieldLogo --
export function ShieldLogo({ size=32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0ea5e9"/>
          <stop offset="100%" stopColor="#3b82f6"/>
        </linearGradient>
      </defs>
      <path d="M16 2L4 7v8c0 7 5.5 13 12 15 6.5-2 12-8 12-15V7L16 2z" fill="url(#sg)" opacity="0.9"/>
      <path d="M11 16l3.5 3.5L21 12" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

// -- AnimatedBackground --
export function AnimatedBackground() {
  return (
    <div style={{ position:'fixed', inset:0, zIndex:0, background:'var(--bg)', overflow:'hidden', pointerEvents:'none' }}>
      <div style={{ position:'absolute', inset:0, backgroundImage:'linear-gradient(rgba(14,165,233,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(14,165,233,0.04) 1px, transparent 1px)', backgroundSize:'48px 48px', animation:'gridPulse 6s ease-in-out infinite' }} />
      <div style={{ position:'absolute', width:500, height:500, borderRadius:'50%', background:'radial-gradient(circle, rgba(14,165,233,0.08) 0%, transparent 70%)', top:'-100px', right:'-100px' }} />
      <div style={{ position:'absolute', width:300, height:300, borderRadius:'50%', background:'radial-gradient(circle, rgba(139,92,246,0.06) 0%, transparent 70%)', bottom:'15%', left:'5%' }} />
    </div>
  );
}

// -- Toast Notification System --
let toastFn: ((msg: string, type?: 'success'|'error'|'info'|'warning') => void) | null = null;

export function ToastProvider() {
  const [toasts, setToasts] = useState<Array<{id:number; msg:string; type:string}>>([]);

  useEffect(() => {
    toastFn = (msg, type='info') => {
      const id = Date.now();
      setToasts(t => [...t, {id, msg, type}]);
      setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
    };
    return () => { toastFn = null; };
  }, []);

  if (!toasts.length) return null;

  const colors: Record<string, string> = { success:'var(--success)', error:'var(--danger)', info:'var(--brand)', warning:'var(--warning)' };
  const icons: Record<string, string> = { success:'\u2713', error:'\u2715', info:'\u2139', warning:'\u26A0' };

  return (
    <div style={{ position:'fixed', bottom:24, left:'50%', transform:'translateX(-50%)', zIndex:9999, display:'flex', flexDirection:'column', gap:8, alignItems:'center', pointerEvents:'none' }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          background:'var(--surface-2)', border:`1px solid ${colors[t.type]}40`,
          borderRadius:10, padding:'10px 18px',
          display:'flex', alignItems:'center', gap:8,
          color:'var(--text-1)', fontSize:13, fontWeight:500,
          boxShadow:`0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px ${colors[t.type]}20`,
          animation:'toast-in 0.3s cubic-bezier(0.34,1.56,0.64,1)',
          whiteSpace:'nowrap' as const,
        }}>
          <span style={{ color:colors[t.type], fontWeight:700 }}>{icons[t.type]}</span>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

export const toast = {
  success: (msg: string) => toastFn?.(msg, 'success'),
  error: (msg: string) => toastFn?.(msg, 'error'),
  info: (msg: string) => toastFn?.(msg, 'info'),
  warning: (msg: string) => toastFn?.(msg, 'warning'),
};

// -- Skeleton Loader --
export function Skeleton({ width='100%', height=16, radius=6, style }: { width?: number|string; height?: number|string; radius?: number; style?: React.CSSProperties }) {
  return <div style={{ width, height, borderRadius:radius, background:'linear-gradient(90deg, var(--surface-2) 25%, var(--surface-3) 50%, var(--surface-2) 75%)', backgroundSize:'200% 100%', animation:'shimmer 1.5s infinite', flexShrink:0, ...style }} />;
}

export function SkeletonCard() {
  return (
    <div className="card" style={{ padding:16, display:'flex', gap:12, alignItems:'center' }}>
      <Skeleton width={40} height={40} radius={20} />
      <div style={{ flex:1, display:'flex', flexDirection:'column', gap:8 }}>
        <Skeleton width="60%" height={13} />
        <Skeleton width="40%" height={11} />
      </div>
      <Skeleton width={60} height={22} radius={6} />
    </div>
  );
}

// -- Empty State --
export function EmptyState({ icon, title, subtitle, action }: { icon:string; title:string; subtitle?:string; action?: React.ReactNode }) {
  return (
    <div style={{ textAlign:'center', padding:'40px 24px', color:'var(--text-2)' }}>
      <div style={{ fontSize:40, marginBottom:12, opacity:0.5 }}>{icon}</div>
      <div style={{ fontSize:15, fontWeight:600, color:'var(--text-1)', marginBottom:6 }}>{title}</div>
      {subtitle && <div style={{ fontSize:13, color:'var(--text-2)', marginBottom:16 }}>{subtitle}</div>}
      {action}
    </div>
  );
}

// -- ProgressBar --
export function ProgressBar({ value, max=100, color='var(--brand)', height=4 }: { value:number; max?:number; color?:string; height?:number }) {
  const pct = Math.min(100, (value/max)*100);
  return (
    <div style={{ height, background:'var(--surface-3)', borderRadius:height, overflow:'hidden' }}>
      <div style={{ height:'100%', width:`${pct}%`, background:color, borderRadius:height, transition:'width 0.5s ease' }} />
    </div>
  );
}

// -- Modal --
export function Modal({ open, onClose, title, children }: { open:boolean; onClose:()=>void; title?:string; children:React.ReactNode }) {
  if (!open) return null;
  return (
    <div style={{ position:'fixed', inset:0, zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:16 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.7)', backdropFilter:'blur(4px)' }} />
      <div style={{ position:'relative', background:'var(--surface)', border:'1px solid var(--border-2)', borderRadius:16, width:'100%', maxWidth:480, padding:24, animation:'fade-up 0.2s ease' }}>
        {title && (
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
            <h3 style={{ fontSize:17, fontWeight:700, color:'var(--text-1)', margin:0 }}>{title}</h3>
            <button onClick={onClose} style={{ background:'var(--surface-2)', border:'1px solid var(--border)', borderRadius:8, width:32, height:32, cursor:'pointer', color:'var(--text-2)', fontSize:18, display:'flex', alignItems:'center', justifyContent:'center' }}>{'\u00D7'}</button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
