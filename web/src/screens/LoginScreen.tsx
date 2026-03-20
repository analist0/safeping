import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button, AnimatedBackground, ShieldLogo, toast } from '../components';

export function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setTimeout(() => inputRef.current?.focus(), 400); }, []);

  const isValid = phone.replace(/\D/g,'').length >= 10;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) { toast.error('\u05DE\u05E1\u05E4\u05E8 \u05D8\u05DC\u05E4\u05D5\u05DF \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF'); return; }
    setIsLoading(true);
    try {
      await login(phone);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '\u05E9\u05D2\u05D9\u05D0\u05D4 \u05D1\u05DB\u05E0\u05D9\u05E1\u05D4');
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
          <h2 style={{ fontSize:18, fontWeight:700, color:'var(--text-1)', margin:'0 0 4px' }}>{'\u05D1\u05E8\u05D5\u05DA \u05D4\u05D1\u05D0'}</h2>
          <p style={{ fontSize:13, color:'var(--text-2)', margin:'0 0 24px' }}>{'\u05D4\u05DB\u05E0\u05E1 \u05D0\u05EA \u05DE\u05E1\u05E4\u05E8 \u05D4\u05D8\u05DC\u05E4\u05D5\u05DF \u05E9\u05DC\u05DA \u05DC\u05D4\u05DE\u05E9\u05DA'}</p>

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom:20 }}>
              <label style={{ display:'block', fontSize:12, fontWeight:600, color:'var(--text-2)', marginBottom:6, letterSpacing:'0.03em' }}>
                {'\u05DE\u05E1\u05E4\u05E8 \u05D8\u05DC\u05E4\u05D5\u05DF'}
              </label>
              <div style={{ position:'relative' }}>
                <span style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', fontSize:18, pointerEvents:'none' }}>{'\uD83C\uDDEE\uD83C\uDDF1'}</span>
                <input
                  ref={inputRef}
                  type="tel"
                  placeholder="05X-XXX-XXXX"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  dir="ltr"
                  style={{
                    width:'100%', background:'var(--surface-2)',
                    border:`1px solid ${phone.length > 0 && !isValid ? 'var(--danger)' : phone.length > 0 && isValid ? 'var(--success)' : 'var(--border-2)'}`,
                    borderRadius:10, padding:'10px 44px 10px 44px',
                    color:'var(--text-1)', fontSize:15, fontFamily:'monospace',
                    outline:'none', transition:'border-color 0.2s',
                    textAlign:'left',
                  }}
                />
                {isValid && <span style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'var(--success)', fontSize:14 }}>{'\u2713'}</span>}
              </div>
              {phone.length > 0 && !isValid && (
                <p style={{ fontSize:11, color:'var(--danger)', marginTop:4 }}>{'\u05DE\u05E1\u05E4\u05E8 \u05D8\u05DC\u05E4\u05D5\u05DF \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF (\u05E0\u05D3\u05E8\u05E9 \u05DC\u05E4\u05D7\u05D5\u05EA 10 \u05E1\u05E4\u05E8\u05D5\u05EA)'}</p>
              )}
            </div>

            <Button type="submit" variant="primary" size="lg" isLoading={isLoading} disabled={!isValid} style={{ width:'100%', borderRadius:10, fontWeight:700 }}>
              {'\u05D4\u05DE\u05E9\u05DA \u2190'}
            </Button>
          </form>

          <div style={{ textAlign:'center', marginTop:20, fontSize:13, color:'var(--text-3)' }}>
            {'\u05D0\u05D9\u05DF \u05DC\u05DA \u05D7\u05E9\u05D1\u05D5\u05DF? '}
            <Link to="/register" style={{ color:'var(--brand)', fontWeight:600, textDecoration:'none' }}>{'\u05D4\u05D9\u05E8\u05E9\u05DD \u05E2\u05DB\u05E9\u05D9\u05D5'}</Link>
          </div>
        </div>

        <p style={{ textAlign:'center', marginTop:20, fontSize:11, color:'var(--text-3)' }}>
          {'\uD83D\uDEE1\uFE0F SafePing \u05DE\u05D2\u05DF \u05E2\u05DC \u05D0\u05DC\u05E4\u05D9 \u05DE\u05E9\u05E4\u05D7\u05D5\u05EA \u05D9\u05E9\u05E8\u05D0\u05DC\u05D9\u05D5\u05EA'}
        </p>
      </div>
    </div>
  );
}
