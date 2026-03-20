import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button, AnimatedBackground, ShieldLogo, toast } from '../components';

export function RegisterScreen() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setTimeout(() => nameRef.current?.focus(), 400); }, []);

  const isPhoneValid = phone.replace(/\D/g,'').length >= 10;
  const isNameValid = name.trim().length >= 2;
  const isValid = isPhoneValid && isNameValid;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isNameValid) { toast.error('\u05E0\u05D0 \u05DC\u05D4\u05DB\u05E0\u05D9\u05E1 \u05E9\u05DD \u05DE\u05DC\u05D0'); return; }
    if (!isPhoneValid) { toast.error('\u05DE\u05E1\u05E4\u05E8 \u05D8\u05DC\u05E4\u05D5\u05DF \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF'); return; }
    setIsLoading(true);
    try {
      await register(name, phone);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '\u05E9\u05D2\u05D9\u05D0\u05D4 \u05D1\u05D4\u05E8\u05E9\u05DE\u05D4');
    } finally { setIsLoading(false); }
  };

  return (
    <div style={{ minHeight:'100vh', position:'relative', display:'flex', alignItems:'center', justifyContent:'center', padding:16 }}>
      <AnimatedBackground />
      <div style={{ position:'relative', zIndex:1, width:'100%', maxWidth:400, animation:'fade-up 0.4s ease' }}>
        {/* Brand */}
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <div style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', width:64, height:64, background:'var(--brand-dim)', border:'1px solid var(--brand-border)', borderRadius:20, marginBottom:16, animation:'float 4s ease-in-out infinite' }}>
            <ShieldLogo size={36} />
          </div>
          <h1 style={{ fontSize:26, fontWeight:800, color:'var(--text-1)', margin:'0 0 4px', letterSpacing:'-0.5px' }}>SafePing</h1>
          <p style={{ fontSize:14, color:'var(--text-2)', margin:0 }}>{'\u05DE\u05D2\u05D9\u05E0\u05D9\u05DD \u05D9\u05D7\u05D3'}</p>
        </div>

        {/* Card */}
        <div className="card" style={{ padding:28 }}>
          {/* Step indicator */}
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:16 }}>
            <div style={{ width:24, height:24, borderRadius:'50%', background:'var(--brand)', color:'#fff', fontSize:12, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center' }}>1</div>
            <div style={{ flex:1, height:2, background:'var(--surface-3)', borderRadius:2 }} />
            <div style={{ width:24, height:24, borderRadius:'50%', background:'var(--surface-3)', color:'var(--text-3)', fontSize:12, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center' }}>2</div>
          </div>

          <h2 style={{ fontSize:18, fontWeight:700, color:'var(--text-1)', margin:'0 0 4px' }}>{'\u05D4\u05E8\u05E9\u05DE\u05D4'}</h2>
          <p style={{ fontSize:13, color:'var(--text-2)', margin:'0 0 24px' }}>{'\u05E6\u05D5\u05E8 \u05D7\u05E9\u05D1\u05D5\u05DF \u05D7\u05D3\u05E9 \u05D1\u05E9\u05E0\u05D9\u05D5\u05EA'}</p>

          <form onSubmit={handleSubmit}>
            {/* Name */}
            <div style={{ marginBottom:18 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                <label style={{ fontSize:12, fontWeight:600, color:'var(--text-2)', letterSpacing:'0.03em' }}>{'\u05E9\u05DD \u05DE\u05DC\u05D0'}</label>
                <span style={{ fontSize:10, color: name.length > 20 ? 'var(--warning)' : 'var(--text-3)' }}>{name.length}/30</span>
              </div>
              <input
                ref={nameRef}
                type="text"
                placeholder={'\u05D9\u05E9\u05E8\u05D0\u05DC \u05D9\u05E9\u05E8\u05D0\u05DC\u05D9'}
                value={name}
                onChange={e => { if (e.target.value.length <= 30) setName(e.target.value); }}
                style={{
                  width:'100%', background:'var(--surface-2)',
                  border:`1px solid ${name.length > 0 && !isNameValid ? 'var(--danger)' : name.length > 0 && isNameValid ? 'var(--success)' : 'var(--border-2)'}`,
                  borderRadius:10, padding:'10px 12px',
                  color:'var(--text-1)', fontSize:15, fontFamily:'Heebo, sans-serif',
                  outline:'none', transition:'border-color 0.2s',
                }}
              />
            </div>

            {/* Phone */}
            <div style={{ marginBottom:20 }}>
              <label style={{ display:'block', fontSize:12, fontWeight:600, color:'var(--text-2)', marginBottom:6, letterSpacing:'0.03em' }}>
                {'\u05DE\u05E1\u05E4\u05E8 \u05D8\u05DC\u05E4\u05D5\u05DF'}
              </label>
              <div style={{ position:'relative' }}>
                <span style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', fontSize:18, pointerEvents:'none' }}>{'\uD83C\uDDEE\uD83C\uDDF1'}</span>
                <input
                  type="tel"
                  placeholder="05X-XXX-XXXX"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  dir="ltr"
                  style={{
                    width:'100%', background:'var(--surface-2)',
                    border:`1px solid ${phone.length > 0 && !isPhoneValid ? 'var(--danger)' : phone.length > 0 && isPhoneValid ? 'var(--success)' : 'var(--border-2)'}`,
                    borderRadius:10, padding:'10px 44px 10px 44px',
                    color:'var(--text-1)', fontSize:15, fontFamily:'monospace',
                    outline:'none', transition:'border-color 0.2s',
                    textAlign:'left',
                  }}
                />
                {isPhoneValid && <span style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'var(--success)', fontSize:14 }}>{'\u2713'}</span>}
              </div>
              {phone.length > 0 && !isPhoneValid && (
                <p style={{ fontSize:11, color:'var(--danger)', marginTop:4 }}>{'\u05DE\u05E1\u05E4\u05E8 \u05D8\u05DC\u05E4\u05D5\u05DF \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF (\u05E0\u05D3\u05E8\u05E9 \u05DC\u05E4\u05D7\u05D5\u05EA 10 \u05E1\u05E4\u05E8\u05D5\u05EA)'}</p>
              )}
            </div>

            <Button type="submit" variant="primary" size="lg" isLoading={isLoading} disabled={!isValid} style={{ width:'100%', borderRadius:10, fontWeight:700 }}>
              {'\u05E6\u05D5\u05E8 \u05D7\u05E9\u05D1\u05D5\u05DF'}
            </Button>
          </form>

          <div style={{ textAlign:'center', marginTop:20, fontSize:13, color:'var(--text-3)' }}>
            {'\u05DB\u05D1\u05E8 \u05D9\u05E9 \u05DC\u05DA \u05D7\u05E9\u05D1\u05D5\u05DF? '}
            <Link to="/login" style={{ color:'var(--brand)', fontWeight:600, textDecoration:'none' }}>{'\u05DB\u05E0\u05E1'}</Link>
          </div>
        </div>

        <p style={{ textAlign:'center', marginTop:20, fontSize:11, color:'var(--text-3)' }}>
          {'\uD83D\uDEE1\uFE0F SafePing \u05DE\u05D2\u05DF \u05E2\u05DC \u05D0\u05DC\u05E4\u05D9 \u05DE\u05E9\u05E4\u05D7\u05D5\u05EA \u05D9\u05E9\u05E8\u05D0\u05DC\u05D9\u05D5\u05EA'}
        </p>
      </div>
    </div>
  );
}
