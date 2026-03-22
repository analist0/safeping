import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import type { Family, FamilyStatusResponse, PublicShelter } from '../services/api';
import { Button, Card, StatusBadge, Input, AnimatedBackground, ShieldLogo, Avatar, AvatarUpload, LiveDot, useRipple, toast, SkeletonCard, Skeleton, EmptyState, ProgressBar, Modal } from '../components';
import { MapView } from '../components/MapView';
import type { LocationPing } from '../components/MapView';
import { LocationPermissionModal } from '../components/LocationPermissionModal';
import { useGeolocation, haversineKm } from '../hooks/useGeolocation';
import { useLocationBroadcast } from '../hooks/useLocationBroadcast';
import { QRCodeSVG } from 'qrcode.react';
import jsQR from 'jsqr';
import { supabase } from '../lib/supabase';

/* ---- timeAgo ---- */
function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return '\u05E2\u05DB\u05E9\u05D9\u05D5';
  if (m < 60) return `\u05DC\u05E4\u05E0\u05D9 ${m} \u05D3\u05E7'`;
  const h = Math.floor(m / 60);
  if (h < 24) return `\u05DC\u05E4\u05E0\u05D9 ${h} \u05E9\u05E2'`;
  return `\u05DC\u05E4\u05E0\u05D9 ${Math.floor(h/24)} \u05D9\u05DE\u05D9\u05DD`;
}

/* ---- QRScanner Modal ---- */
function QRScanner({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    let stream: MediaStream;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then(s => {
        stream = s;
        if (videoRef.current) { videoRef.current.srcObject = s; videoRef.current.play(); scan(); }
      })
      .catch(() => onClose());

    const scan = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        animRef.current = requestAnimationFrame(scan); return;
      }
      const ctx = canvas.getContext('2d')!;
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      if (code) {
        const match = code.data.match(/join\/([A-Z0-9]+)/i);
        onScan(match ? match[1] : code.data); return;
      }
      animRef.current = requestAnimationFrame(scan);
    };

    return () => { cancelAnimationFrame(animRef.current); stream?.getTracks().forEach(t => t.stop()); };
  }, []);

  return (
    <div style={{ position:'fixed', inset:0, zIndex:1000, background:'rgba(0,0,0,0.92)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
      <div style={{ position:'relative', borderRadius:12, overflow:'hidden', border:'2px solid var(--brand)' }}>
        <video ref={videoRef} style={{ width:280, height:280, objectFit:'cover', display:'block' }} muted playsInline />
        <canvas ref={canvasRef} style={{ display:'none' }} />
        <div style={{ position:'absolute', left:0, right:0, height:2, background:'linear-gradient(90deg, transparent, var(--brand), transparent)', animation:'scanLine 2s linear infinite', top:0 }} />
      </div>
      <p style={{ color:'var(--text-2)', marginTop:16, fontSize:13 }}>{'\u05DB\u05D5\u05D5\u05DF \u05D0\u05EA \u05D4\u05DE\u05E6\u05DC\u05DE\u05D4 \u05DC\u05E7\u05D5\u05D3 QR'}</p>
      <button onClick={onClose} style={{ marginTop:12, background:'var(--surface-2)', border:'1px solid var(--border-2)', borderRadius:8, padding:'8px 20px', color:'var(--text-1)', cursor:'pointer', fontFamily:'Heebo, sans-serif', fontSize:13 }}>{'\u05D1\u05D9\u05D8\u05D5\u05DC'}</button>
    </div>
  );
}

/* ---- Shelter Status Options ---- */
const SHELTER_STATUSES = [
  { status:'SAFE', label:'\u05D1\u05E1\u05D3\u05E8', sublabel:'\u05D4\u05DE\u05E6\u05D1 \u05EA\u05E7\u05D9\u05DF', icon:'\u2713', color:'var(--success)', colorRaw:'16,185,129' },
  { status:'IN_SHELTER', label:'\u05D1\u05DE\u05E7\u05DC\u05D8', sublabel:'\u05D1\u05DE\u05E8\u05D7\u05D1 \u05DE\u05D5\u05D2\u05DF', icon:'\uD83D\uDEE1', color:'var(--brand)', colorRaw:'14,165,233' },
  { status:'IN_MAMAD', label:'\u05D1\u05DE\u05DE"\u05D3', sublabel:'\u05D1\u05D7\u05D3\u05E8 \u05D4\u05D1\u05D9\u05D8\u05D7\u05D5\u05DF', icon:'\uD83C\uDFE0', color:'#3b82f6', colorRaw:'59,130,246' },
  { status:'HEADING_TO_SHELTER', label:'\u05D1\u05D3\u05E8\u05DA', sublabel:'\u05D1\u05D3\u05E8\u05DA \u05DC\u05DE\u05E7\u05DC\u05D8', icon:'\uD83C\uDFC3', color:'var(--warning)', colorRaw:'245,158,11' },
  { status:'NEED_HELP', label:'\u05E6\u05E8\u05D9\u05DA \u05E2\u05D6\u05E8\u05D4', sublabel:'\u05DC\u05D0 \u05DE\u05E6\u05DC\u05D9\u05D7 \u05DC\u05D4\u05D2\u05D9\u05E2', icon:'\u26A0', color:'var(--warning)', colorRaw:'245,158,11' },
  { status:'PANIC', label:'\u05D7\u05D9\u05E8\u05D5\u05DD \u05DE\u05D9\u05D9\u05D3\u05D9', sublabel:'\u05E9\u05DC\u05D9\u05D7\u05EA \u05D4\u05EA\u05E8\u05D0\u05D4 \u05DC\u05DB\u05D5\u05DC\u05DD', icon:'\uD83D\uDEA8', color:'var(--danger)', colorRaw:'244,63,94', isPanic:true },
] as const;

/* ---- Invite Code Copy ---- */
function InviteCodeCopy({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(code); setCopied(true); toast.success('\u05E7\u05D5\u05D3 \u05D4\u05D5\u05E2\u05EA\u05E7!'); setTimeout(() => setCopied(false), 2000); };
  return (
    <div style={{ display:'flex', alignItems:'center', gap:8, background:'var(--surface-2)', border:'1px solid var(--border-2)', borderRadius:8, padding:'6px 10px' }}>
      <code style={{ fontFamily:'monospace', fontSize:16, fontWeight:700, letterSpacing:4, color:'var(--brand)', flex:1, textAlign:'center', direction:'ltr' }}>{code}</code>
      <button onClick={copy} style={{
        background: copied ? 'var(--success-dim)' : 'var(--brand-dim)',
        border:`1px solid ${copied ? 'var(--success-border)' : 'var(--brand-border)'}`,
        borderRadius:6, padding:'4px 10px', cursor:'pointer',
        color: copied ? 'var(--success)' : 'var(--brand)',
        fontSize:12, fontWeight:600, fontFamily:'Heebo, sans-serif', whiteSpace:'nowrap',
      }}>
        {copied ? '\u2713 \u05D4\u05D5\u05E2\u05EA\u05E7' : '\u05D4\u05E2\u05EA\u05E7'}
      </button>
    </div>
  );
}

/* ---- Member sorting: NEED_HELP first, then NO_RESPONSE, then SAFE ---- */
const STATUS_PRIORITY: Record<string, number> = { NEED_HELP:0, PANIC:0, HEADING_TO_SHELTER:1, NO_RESPONSE:2, IN_SHELTER:3, SAFE:4 };
function sortMembers(members: any[]) {
  return [...members].sort((a, b) => {
    const pa = STATUS_PRIORITY[a.current_status || 'NO_RESPONSE'] ?? 2;
    const pb = STATUS_PRIORITY[b.current_status || 'NO_RESPONSE'] ?? 2;
    return pa - pb;
  });
}

/* ===================== MAIN DASHBOARD ===================== */
export function DashboardScreen() {
  const { user, familyId, avatarUrl, logout, setFamilyId, setAvatarUrl } = useAuth();
  const navigate = useNavigate();
  const createRipple = useRipple();
  const { position: geoPos, error: geoError, request: requestGeo } = useGeolocation();
  const [family, setFamily] = useState<Family | null>(null);
  const [familyStatus, setFamilyStatus] = useState<FamilyStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [newFamilyName, setNewFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [familyAction, setFamilyAction] = useState<'create' | 'join' | null>(null);
  const [activeAlertCount, setActiveAlertCount] = useState(0);
  const [currentStatus, setCurrentStatus] = useState<string | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showPanicModal, setShowPanicModal] = useState(false);
  const [panicLoading, setPanicLoading] = useState(false);
  const [alertBannerDismissed, setAlertBannerDismissed] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [locationPings, setLocationPings] = useState<LocationPing[]>([]);
  const [nearestShelters, setNearestShelters] = useState<PublicShelter[]>([]);
  const shelterFetchedForRef = useRef<[number, number] | null>(null);
  const shelterFetchedAtRef = useRef<number>(0);

  // Activate live location broadcasting when heading to shelter
  useLocationBroadcast(currentStatus, geoPos);

  // Home location (persisted in localStorage)
  const [homeLat, setHomeLat] = useState<number | null>(() => {
    const v = localStorage.getItem('safeping_home_lat'); return v ? parseFloat(v) : null;
  });
  const [homeLng, setHomeLng] = useState<number | null>(() => {
    const v = localStorage.getItem('safeping_home_lng'); return v ? parseFloat(v) : null;
  });
  const [homeCity, setHomeCity] = useState<string | null>(() => localStorage.getItem('safeping_home_city'));

  const saveHome = () => {
    if (!geoPos) { toast.error('אין מיקום GPS — אפשר הרשאת מיקום תחילה'); return; }
    localStorage.setItem('safeping_home_lat', String(geoPos.lat));
    localStorage.setItem('safeping_home_lng', String(geoPos.lng));
    localStorage.setItem('safeping_home_city', geoPos.city || '');
    setHomeLat(geoPos.lat); setHomeLng(geoPos.lng); setHomeCity(geoPos.city);
    toast.success(`🏠 מיקום הבית נשמר: ${geoPos.city || 'מיקום נוכחי'}`);
  };

  // Pinned shelter location (persisted per-family in localStorage)
  const shelterKey = `safeping_shelter_${familyId}`;
  const [pinnedShelterLat, setPinnedShelterLat] = useState<number | null>(() => {
    const v = localStorage.getItem(`safeping_shelter_${familyId}_lat`); return v ? parseFloat(v) : null;
  });
  const [pinnedShelterLng, setPinnedShelterLng] = useState<number | null>(() => {
    const v = localStorage.getItem(`safeping_shelter_${familyId}_lng`); return v ? parseFloat(v) : null;
  });
  const [pinnedShelterCity, setPinnedShelterCity] = useState<string | null>(
    () => localStorage.getItem(`safeping_shelter_${familyId}_city`)
  );

  // Re-load pinned shelter when familyId changes
  useEffect(() => {
    setPinnedShelterLat(parseFloat(localStorage.getItem(`${shelterKey}_lat`) || '') || null);
    setPinnedShelterLng(parseFloat(localStorage.getItem(`${shelterKey}_lng`) || '') || null);
    setPinnedShelterCity(localStorage.getItem(`${shelterKey}_city`));
  }, [familyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveShelter = () => {
    if (!geoPos) { toast.error('אין מיקום GPS — אפשר הרשאת מיקום תחילה'); return; }
    localStorage.setItem(`${shelterKey}_lat`, String(geoPos.lat));
    localStorage.setItem(`${shelterKey}_lng`, String(geoPos.lng));
    localStorage.setItem(`${shelterKey}_city`, geoPos.city || '');
    setPinnedShelterLat(geoPos.lat); setPinnedShelterLng(geoPos.lng); setPinnedShelterCity(geoPos.city);
    toast.success(`🛡️ מקלט הקבוצה נשמר: ${geoPos.city || 'מיקום נוכחי'}`);
  };

  // Show permission modal when no location and no error (not yet asked)
  const permissionShownRef = useRef(false);
  useEffect(() => {
    if (!geoPos && !geoError && !permissionShownRef.current) {
      // Small delay so dashboard loads first
      const t = setTimeout(() => {
        if (!permissionShownRef.current) {
          setShowLocationModal(true);
          permissionShownRef.current = true;
        }
      }, 800);
      return () => clearTimeout(t);
    }
    if (geoPos && showLocationModal) setShowLocationModal(false);
  }, [geoPos, geoError]); // eslint-disable-line react-hooks/exhaustive-deps

  // Toast on first position fix or error
  const geoPrevRef = useRef<{ hasPos: boolean; hasErr: boolean }>({ hasPos: false, hasErr: false });
  useEffect(() => {
    const prev = geoPrevRef.current;
    if (geoPos && !prev.hasPos) {
      toast.success(`📍 מיקום נקבע: ${geoPos.city || `${geoPos.lat.toFixed(4)}, ${geoPos.lng.toFixed(4)}`}`);
      geoPrevRef.current = { hasPos: true, hasErr: false };
    } else if (geoError && !prev.hasErr) {
      toast.error(`📍 ${geoError}`);
      geoPrevRef.current = { ...prev, hasErr: true };
    }
  }, [geoPos, geoError]);

  // Fetch nearest public shelters once GPS is acquired.
  // Re-fetches only when user moves >500m from last fetch point.
  useEffect(() => {
    if (!geoPos) return;
    const prev = shelterFetchedForRef.current;
    const now = Date.now();
    // Skip if: within 500m of last fetch AND fetched less than 30s ago
    if (prev && haversineKm(geoPos.lat, geoPos.lng, prev[0], prev[1]) < 0.5
        && now - shelterFetchedAtRef.current < 30_000) return;
    shelterFetchedForRef.current = [geoPos.lat, geoPos.lng];
    shelterFetchedAtRef.current = now;
    api.getNearestShelters(geoPos.lat, geoPos.lng, 5)
      .then(setNearestShelters)
      .catch(() => { shelterFetchedForRef.current = null; }); // reset on error so it retries
  }, [geoPos]);

  // Shelter auto-detect: if within 50m of known shelter (pinned or from a member IN_SHELTER)
  const shelterPromptedRef = useRef(false);
  useEffect(() => {
    if (!geoPos || shelterPromptedRef.current || currentStatus === 'IN_SHELTER') return;
    // Prefer pinned shelter, fall back to first IN_SHELTER member's coords
    let sLat = pinnedShelterLat;
    let sLng = pinnedShelterLng;
    if (!sLat || !sLng) {
      const sm = (familyStatus?.members || []).find(m => m.current_status === 'IN_SHELTER' && m.latitude && m.longitude);
      sLat = sm?.latitude ?? null; sLng = sm?.longitude ?? null;
    }
    if (!sLat || !sLng) return;
    if (haversineKm(geoPos.lat, geoPos.lng, sLat, sLng) < 0.05) {
      shelterPromptedRef.current = true;
      toast.success('🛡️ נראה שהגעת למקלט! לחץ "במקלט" לעדכון סטטוס.');
    }
  }, [geoPos, familyStatus, currentStatus, pinnedShelterLat, pinnedShelterLng]);

  useEffect(() => { loadDashboard(); }, [familyId]);

  // Supabase Realtime — instant family status updates
  // postgres_changes fires on any status_logs INSERT → no manual broadcast needed
  useEffect(() => {
    if (!familyId) return;

    const applyStatusUpdate = (payload: { user_id: number; status: string; location?: string | null; latitude?: number | null; longitude?: number | null; timestamp?: string }) => {
      setFamilyStatus(prev => {
        if (!prev) return prev;
        const members = prev.members.map(m =>
          m.user_id === payload.user_id
            ? {
                ...m,
                current_status: payload.status,
                status_timestamp: payload.timestamp ?? new Date().toISOString(),
                location: payload.location ?? m.location,
                latitude: payload.latitude ?? m.latitude,
                longitude: payload.longitude ?? m.longitude,
              }
            : m
        );
        return { ...prev, members };
      });
      if (user && payload.user_id === user.id) setCurrentStatus(payload.status);
    };

    const applyLocationPing = (payload: { user_id: number; latitude?: number | null; longitude?: number | null; timestamp?: string }) => {
      if (!payload.latitude || !payload.longitude) return;
      const ping: LocationPing = {
        user_id: payload.user_id,
        lat: payload.latitude,
        lng: payload.longitude,
        timestamp: payload.timestamp ?? new Date().toISOString(),
      };
      // Pass as single-element array so MapView processes it
      setLocationPings([ping]);
    };

    const channel = supabase
      .channel(`family-${familyId}`)
      .on(
        'postgres_changes' as any,
        { event: 'INSERT', schema: 'public', table: 'status_logs' },
        ({ new: row }: any) => applyStatusUpdate(row)
      )
      .on('broadcast', { event: 'status_update' }, ({ payload }) => applyStatusUpdate(payload as any))
      .on('broadcast', { event: 'location_ping' }, ({ payload }) => applyLocationPing(payload as any))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [familyId, user]);

  useEffect(() => {
    const fetchAlertCount = async () => {
      try { const data = await api.getAlerts(true); setActiveAlertCount(data.active_count); } catch {}
    };
    fetchAlertCount();
    const interval = setInterval(fetchAlertCount, 10000);
    return () => clearInterval(interval);
  }, []);

  const loadDashboard = async () => {
    if (!familyId) { setLoading(false); return; }
    try {
      setLoading(true);
      const [fam, status] = await Promise.all([api.getFamily(familyId), api.getFamilyStatus(familyId)]);
      setFamily(fam); setFamilyStatus(status);
      if (user && status.members) {
        const me = status.members.find(m => m.user_id === user.id);
        if (me?.current_status) setCurrentStatus(me.current_status);
      }
    } catch (err: unknown) {
      // If family no longer exists (stale localStorage), clear it so we stop retrying
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        setFamilyId(null);
        return;
      }
      toast.error(err instanceof Error ? err.message : 'שגיאה בטעינת הנתונים');
    } finally { setLoading(false); }
  };

  const handleCreateFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.createFamily(newFamilyName);
      if (response.success && response.family) { setFamilyId(response.family.id); setFamilyAction(null); toast.success('\u05DE\u05E9\u05E4\u05D7\u05D4 \u05E0\u05D5\u05E6\u05E8\u05D4!'); }
      else toast.error(response.message || '\u05E9\u05D2\u05D9\u05D0\u05D4');
    } catch (err: unknown) { toast.error(err instanceof Error ? err.message : '\u05E9\u05D2\u05D9\u05D0\u05D4'); }
  };

  const handleJoinFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.joinFamily(inviteCode);
      if (response.success && response.family) { setFamilyId(response.family.id); setFamilyAction(null); toast.success('\u05D4\u05E6\u05D8\u05E8\u05E4\u05EA \u05DC\u05DE\u05E9\u05E4\u05D7\u05D4!'); }
      else toast.error(response.message || '\u05E9\u05D2\u05D9\u05D0\u05D4');
    } catch (err: unknown) { toast.error(err instanceof Error ? err.message : '\u05E9\u05D2\u05D9\u05D0\u05D4'); }
  };

  const handleShelterStatus = async (shelterStatus: typeof SHELTER_STATUSES[number]) => {
    if ('isPanic' in shelterStatus && shelterStatus.isPanic) {
      setShowPanicModal(true);
      return;
    }
    // Optimistic update
    const prevStatus = currentStatus;
    setCurrentStatus(shelterStatus.status);
    try {
      const response = await api.updateStatus(
        shelterStatus.status,
        geoPos?.city ?? undefined,
        undefined,
        geoPos?.lat,
        geoPos?.lng,
      );
      if (response.success) {
        toast.success(`\u05E1\u05D8\u05D8\u05D5\u05E1 \u05E2\u05D5\u05D3\u05DB\u05DF: ${shelterStatus.label}`);
        loadDashboard();
      }
    } catch (err: unknown) {
      setCurrentStatus(prevStatus);
      toast.error(err instanceof Error ? err.message : '\u05E9\u05D2\u05D9\u05D0\u05D4 \u05D1\u05E2\u05D3\u05DB\u05D5\u05DF');
    }
  };

  const handlePanic = async () => {
    setPanicLoading(true);
    try {
      const response = await api.triggerPanic();
      if (response.success) {
        toast.error('\u05D4\u05EA\u05E8\u05D0\u05EA \u05D7\u05D9\u05E8\u05D5\u05DD \u05E0\u05E9\u05DC\u05D7\u05D4!');
        setCurrentStatus('PANIC');
        setShowPanicModal(false);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : '\u05E9\u05D2\u05D9\u05D0\u05D4');
    } finally { setPanicLoading(false); }
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  const handleQRScan = (code: string) => {
    setShowScanner(false); setInviteCode(code);
    api.joinFamily(code).then(response => {
      if (response.success && response.family) {
        setFamilyId(response.family.id); setFamilyAction(null);
        toast.success('\u05D4\u05E6\u05D8\u05E8\u05E4\u05EA \u05DC\u05DE\u05E9\u05E4\u05D7\u05D4!');
      } else toast.error(response.message || '\u05E9\u05D2\u05D9\u05D0\u05D4');
    }).catch((err: unknown) => { toast.error(err instanceof Error ? err.message : '\u05E9\u05D2\u05D9\u05D0\u05D4'); });
  };

  const currentShelterConfig = SHELTER_STATUSES.find(s => s.status === currentStatus);

  // Compute family completion
  const members = familyStatus?.members || [];
  const sortedMembers = useMemo(() => sortMembers(members), [members]);
  const respondedCount = members.filter(m => m.current_status && m.current_status !== 'NO_RESPONSE').length;
  const completionPct = members.length > 0 ? Math.round((respondedCount / members.length) * 100) : 0;
  const allSafe = members.length > 0 && members.every(m => m.current_status === 'SAFE' || m.current_status === 'IN_SHELTER');

  // Loading state with skeletons
  if (loading) {
    return (
      <div style={{ minHeight:'100vh', position:'relative' }}>
        <AnimatedBackground />
        <header style={{
          position:'sticky', top:0, zIndex:50, height:52,
          background:'rgba(3,7,18,0.85)', backdropFilter:'blur(16px)',
          borderBottom:'1px solid var(--border)',
          display:'flex', alignItems:'center', justifyContent:'space-between',
          padding:'0 20px',
        }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <ShieldLogo size={22} />
            <Skeleton width={80} height={16} />
          </div>
          <Skeleton width={120} height={28} radius={8} />
        </header>
        <main style={{ position:'relative', zIndex:1, maxWidth:1100, margin:'0 auto', padding:'16px 16px' }}>
          <div style={{ display:'grid', gridTemplateColumns:'240px 1fr', gap:16, alignItems:'start' }}>
            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              <SkeletonCard />
              <SkeletonCard />
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div style={{ minHeight:'100vh', position:'relative' }}>
      <AnimatedBackground />

      {/* Location permission modal */}
      {showLocationModal && (
        <LocationPermissionModal
          onGranted={() => { setShowLocationModal(false); requestGeo(); }}
          onDismiss={() => setShowLocationModal(false)}
        />
      )}

      {/* ===== NAVBAR (52px) ===== */}
      <header style={{
        position:'sticky', top:0, zIndex:50, height:52,
        background:'rgba(3,7,18,0.85)', backdropFilter:'blur(16px)',
        borderBottom:'1px solid var(--border)',
        display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'0 20px',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <ShieldLogo size={22} />
          <span style={{ fontSize:15, fontWeight:700, color:'var(--text-1)' }}>SafePing</span>
          {activeAlertCount === 0 && allSafe && (
            <span style={{ fontSize:11, color:'var(--success)', background:'var(--success-dim)', border:'1px solid var(--success-border)', borderRadius:6, padding:'2px 8px', fontWeight:600 }}>
              {'\uD83D\uDEE1\uFE0F \u05D4\u05DB\u05DC \u05D1\u05E1\u05D3\u05E8'}
            </span>
          )}
        </div>

        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          {/* Alert bell */}
          <Link to="/alerts" style={{
            position:'relative', display:'flex', alignItems:'center', justifyContent:'center',
            width:34, height:34, borderRadius:8,
            background: activeAlertCount > 0 ? 'var(--danger-dim)' : 'var(--surface-2)',
            border:`1px solid ${activeAlertCount > 0 ? 'var(--danger-border)' : 'var(--border-2)'}`,
            color: activeAlertCount > 0 ? 'var(--danger)' : 'var(--text-2)',
            textDecoration:'none', fontSize:15, transition:'all 0.15s',
          }}>
            {activeAlertCount > 0 ? `\u26A0\uFE0F` : '\uD83D\uDD14'}
            {activeAlertCount > 0 && (
              <span style={{
                position:'absolute', top:-4, right:-4,
                background:'var(--danger)', color:'#fff',
                fontSize:10, fontWeight:700, minWidth:16, height:16,
                borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center',
                padding:'0 4px', border:'2px solid var(--bg)',
              }}>{activeAlertCount}</span>
            )}
          </Link>

          {/* User avatar + name */}
          {user && (
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <AvatarUpload name={user.name} avatarUrl={avatarUrl} onUpload={(url) => setAvatarUrl(url)} />
              <span style={{ fontSize:13, color:'var(--text-2)', maxWidth:100, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{user.name}</span>
            </div>
          )}

          <button onClick={handleLogout} style={{
            background:'var(--surface-2)', border:'1px solid var(--border-2)',
            borderRadius:8, padding:'5px 12px', cursor:'pointer',
            color:'var(--text-3)', fontSize:12, fontWeight:600, fontFamily:'Heebo, sans-serif',
          }}>{'\u05D4\u05EA\u05E0\u05EA\u05E7'}</button>
        </div>
      </header>

      {/* ===== MAIN CONTENT ===== */}
      <main style={{ position:'relative', zIndex:1, maxWidth:1100, margin:'0 auto', padding:'16px 16px' }}>

        {!familyId ? (
          /* ---- No Family State ---- */
          <div style={{ maxWidth:420, margin:'60px auto', animation:'fadeInUp 0.5s ease-out both' }}>
            <Card title={'\u05D4\u05E6\u05D8\u05E8\u05E4\u05D5\u05EA \u05D0\u05D5 \u05D9\u05E6\u05D9\u05E8\u05EA \u05DE\u05E9\u05E4\u05D7\u05D4'}>
              <p style={{ color:'var(--text-2)', fontSize:13, marginBottom:16, lineHeight:1.6 }}>
                {'\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05E0\u05DA \u05D7\u05DC\u05E7 \u05DE\u05DE\u05E9\u05E4\u05D7\u05D4. \u05E6\u05D5\u05E8 \u05E7\u05D1\u05D5\u05E6\u05D4 \u05D7\u05D3\u05E9\u05D4 \u05D0\u05D5 \u05D4\u05E6\u05D8\u05E8\u05E3 \u05E2\u05DD \u05E7\u05D5\u05D3.'}
              </p>
              {!familyAction && (
                <div style={{ display:'flex', gap:8 }}>
                  <Button variant="primary" size="sm" onClick={() => setFamilyAction('create')} style={{ flex:1 }}>{'\u05E6\u05D5\u05E8 \u05DE\u05E9\u05E4\u05D7\u05D4'}</Button>
                  <Button variant="secondary" size="sm" onClick={() => setFamilyAction('join')} style={{ flex:1 }}>{'\u05D4\u05E6\u05D8\u05E8\u05E3 \u05E2\u05DD \u05E7\u05D5\u05D3'}</Button>
                </div>
              )}
              {familyAction === 'create' && (
                <form onSubmit={handleCreateFamily} style={{ marginTop:12 }}>
                  <Input label={'\u05E9\u05DD \u05D4\u05DE\u05E9\u05E4\u05D7\u05D4'} value={newFamilyName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewFamilyName(e.target.value)} placeholder={'\u05DE\u05E9\u05E4\u05D7\u05EA \u05DB\u05D4\u05DF'} required />
                  <div style={{ display:'flex', gap:8 }}>
                    <Button type="submit" variant="primary" size="sm">{'\u05E6\u05D5\u05E8'}</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setFamilyAction(null)}>{'\u05D1\u05D9\u05D8\u05D5\u05DC'}</Button>
                  </div>
                </form>
              )}
              {familyAction === 'join' && (
                <form onSubmit={handleJoinFamily} style={{ marginTop:12 }}>
                  <Input label={'\u05E7\u05D5\u05D3 \u05D4\u05D6\u05DE\u05E0\u05D4'} value={inviteCode} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInviteCode(e.target.value)} placeholder="ABC123" required style={{ direction:'ltr', textAlign:'center', fontFamily:'monospace', letterSpacing:4, fontSize:18 }} />
                  <div style={{ display:'flex', gap:8 }}>
                    <Button type="submit" variant="primary" size="sm">{'\u05D4\u05E6\u05D8\u05E8\u05E3'}</Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => setShowScanner(true)}>{'\u05E1\u05E8\u05D5\u05E7 QR'}</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setFamilyAction(null)}>{'\u05D1\u05D9\u05D8\u05D5\u05DC'}</Button>
                  </div>
                </form>
              )}
              {showScanner && <QRScanner onScan={handleQRScan} onClose={() => setShowScanner(false)} />}
            </Card>
          </div>
        ) : (
          /* ---- Two-Column Dashboard ---- */
          <div style={{ display:'grid', gridTemplateColumns:'240px 1fr', gap:16, alignItems:'start' }}>

            {/* === LEFT SIDEBAR === */}
            <div style={{ display:'flex', flexDirection:'column', gap:12, position:'sticky', top:68, maxHeight:'calc(100vh - 80px)', overflowY:'auto' }}>

              {/* User Profile Card */}
              <div className="card" style={{ padding:14 }}>
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                  <AvatarUpload name={user?.name || '?'} avatarUrl={avatarUrl} onUpload={(url) => setAvatarUrl(url)} />
                  <div style={{ minWidth:0 }}>
                    <p style={{ fontSize:14, fontWeight:600, color:'var(--text-1)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{user?.name}</p>
                    <p style={{ fontSize:11, color:'var(--text-3)', direction:'ltr', textAlign:'right' }}>{user?.phone}</p>
                  </div>
                </div>
                {currentShelterConfig && (
                  <div style={{
                    display:'flex', alignItems:'center', gap:6,
                    background:`rgba(${currentShelterConfig.colorRaw},0.1)`,
                    border:`1px solid rgba(${currentShelterConfig.colorRaw},0.2)`,
                    borderRadius:8, padding:'6px 10px', marginBottom:8,
                  }}>
                    <span style={{ fontSize:14 }}>{currentShelterConfig.icon}</span>
                    <span style={{ fontSize:12, fontWeight:600, color:currentShelterConfig.color }}>{currentShelterConfig.label}</span>
                  </div>
                )}

                {/* GPS accuracy badge */}
                {geoPos ? (
                  <div style={{ display:'flex', alignItems:'center', gap:5, marginBottom:4 }}>
                    <div style={{ width:6, height:6, borderRadius:'50%', background:'#10b981', animation:'ring-pulse 1.5s ease-in-out infinite' }} />
                    <span style={{ fontSize:10, color:'#10b981', fontWeight:600 }}>
                      GPS פעיל — דיוק {Math.round(geoPos.accuracy)}מ׳
                    </span>
                  </div>
                ) : (
                  <button onClick={() => setShowLocationModal(true)} style={{
                    background:'rgba(14,165,233,0.08)', border:'1px solid rgba(14,165,233,0.25)',
                    borderRadius:8, padding:'6px 10px', cursor:'pointer', width:'100%',
                    color:'var(--brand)', fontSize:11, fontFamily:'Heebo, sans-serif',
                    fontWeight:600, marginBottom:4, display:'flex', alignItems:'center', justifyContent:'center', gap:5,
                  }}>
                    📍 הפעל מיקום GPS
                  </button>
                )}

                {/* Home location row */}
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:6 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:4, overflow:'hidden' }}>
                    {homeLat ? (
                      <>
                        <span style={{ fontSize:11, color:'#10b981', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                          🏠 {homeCity || `${homeLat.toFixed(3)}, ${homeLng?.toFixed(3)}`}
                        </span>
                        <button onClick={() => {
                          localStorage.removeItem('safeping_home_lat');
                          localStorage.removeItem('safeping_home_lng');
                          localStorage.removeItem('safeping_home_city');
                          setHomeLat(null); setHomeLng(null); setHomeCity(null);
                          toast.success('מיקום הבית הוסר');
                        }} style={{
                          flexShrink:0, background:'none', border:'none', cursor:'pointer',
                          color:'var(--text-3)', fontSize:13, padding:'0 2px', lineHeight:1,
                        }}>×</button>
                      </>
                    ) : (
                      <span style={{ fontSize:11, color:'var(--text-3)' }}>אין מיקום בית שמור</span>
                    )}
                  </div>
                  <button
                    onClick={saveHome}
                    disabled={!geoPos}
                    style={{
                      flexShrink:0, background: geoPos ? 'var(--surface-2)' : 'transparent',
                      border:`1px solid ${geoPos ? 'var(--border-2)' : 'rgba(100,116,139,0.2)'}`,
                      borderRadius:6, padding:'3px 8px', cursor: geoPos ? 'pointer' : 'not-allowed',
                      color: geoPos ? 'var(--text-2)' : 'var(--text-3)', fontSize:11,
                      fontFamily:'Heebo, sans-serif', whiteSpace:'nowrap', opacity: geoPos ? 1 : 0.45,
                    }}
                  >
                    {homeLat ? '🔄 עדכן' : '🏠 זה הבית'}
                  </button>
                </div>

                {/* Distance to home (if GPS active and home saved) */}
                {geoPos && homeLat && homeLng && currentStatus !== 'SAFE' && (
                  <div style={{
                    marginTop:4, fontSize:11, color:'var(--brand)',
                    background:'var(--brand-dim)', border:'1px solid var(--brand-border)',
                    borderRadius:6, padding:'4px 8px', textAlign:'center',
                  }}>
                    {`🏠 ${haversineKm(geoPos.lat, geoPos.lng, homeLat, homeLng).toFixed(2)} ק"מ מהבית`}
                  </div>
                )}

                {/* Shelter location row */}
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:6, marginTop:8 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:4, overflow:'hidden' }}>
                    {pinnedShelterLat ? (
                      <>
                        <span style={{ fontSize:11, color:'var(--brand)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                          🛡️ {pinnedShelterCity || `${pinnedShelterLat.toFixed(3)}, ${pinnedShelterLng?.toFixed(3)}`}
                        </span>
                        <button onClick={() => {
                          localStorage.removeItem(`${shelterKey}_lat`);
                          localStorage.removeItem(`${shelterKey}_lng`);
                          localStorage.removeItem(`${shelterKey}_city`);
                          setPinnedShelterLat(null); setPinnedShelterLng(null); setPinnedShelterCity(null);
                          toast.success('מקלט הוסר');
                        }} style={{
                          flexShrink:0, background:'none', border:'none', cursor:'pointer',
                          color:'var(--text-3)', fontSize:13, padding:'0 2px', lineHeight:1,
                        }}>×</button>
                      </>
                    ) : (
                      <span style={{ fontSize:11, color:'var(--text-3)' }}>אין מקלט מוגדר</span>
                    )}
                  </div>
                  <button
                    onClick={saveShelter}
                    disabled={!geoPos}
                    style={{
                      flexShrink:0, background: geoPos ? 'var(--brand-dim)' : 'transparent',
                      border:`1px solid ${geoPos ? 'var(--brand-border)' : 'rgba(100,116,139,0.2)'}`,
                      borderRadius:6, padding:'3px 8px', cursor: geoPos ? 'pointer' : 'not-allowed',
                      color: geoPos ? 'var(--brand)' : 'var(--text-3)', fontSize:11,
                      fontFamily:'Heebo, sans-serif', whiteSpace:'nowrap', opacity: geoPos ? 1 : 0.45,
                    }}
                  >
                    {pinnedShelterLat ? '🔄 עדכן' : '🛡️ זה המקלט'}
                  </button>
                </div>

                {/* Distance to shelter */}
                {geoPos && pinnedShelterLat && pinnedShelterLng && currentStatus !== 'IN_SHELTER' && (
                  <div style={{
                    marginTop:4, fontSize:11, color:'var(--brand)',
                    background:'var(--brand-dim)', border:'1px solid var(--brand-border)',
                    borderRadius:6, padding:'4px 8px', textAlign:'center',
                  }}>
                    {`🛡️ ${haversineKm(geoPos.lat, geoPos.lng, pinnedShelterLat, pinnedShelterLng).toFixed(2)} ק"מ מהמקלט`}
                  </div>
                )}
              </div>

              <div style={{ height:1, background:'var(--border)', margin:'0 4px' }} />

              {/* Quick Status Selector */}
              <div className="card" style={{
                padding:12,
                border: activeAlertCount > 0 ? '1px solid var(--warning-border)' : undefined,
                boxShadow: activeAlertCount > 0 ? '0 0 20px rgba(245,158,11,0.15)' : undefined,
              }}>
                <span style={{ fontSize:11, fontWeight:700, color:'var(--text-3)', textTransform:'uppercase', letterSpacing:'0.05em', display:'block', marginBottom:8 }}>{'\u05E2\u05D3\u05DB\u05D5\u05DF \u05DE\u05E6\u05D1'}</span>
                {activeAlertCount > 0 && (
                  <div style={{ background:'var(--warning-dim)', border:'1px solid var(--warning-border)', borderRadius:6, padding:'4px 8px', marginBottom:8, fontSize:11, color:'var(--warning)', fontWeight:600, textAlign:'center' }}>
                    {'\u26A0\uFE0F \u05D9\u05E9 \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05E4\u05E2\u05D9\u05DC\u05D5\u05EA \u2014 \u05D1\u05D7\u05E8 \u05E1\u05D8\u05D8\u05D5\u05E1'}
                  </div>
                )}
                <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                  {SHELTER_STATUSES.filter(s => !('isPanic' in s && s.isPanic)).map(s => {
                    const isActive = currentStatus === s.status;
                    return (
                      <div
                        key={s.status}
                        onClick={() => handleShelterStatus(s)}
                        style={{
                          display:'flex', alignItems:'center', gap:8,
                          padding:'7px 10px', borderRadius:8, cursor:'pointer',
                          background: isActive ? `rgba(${s.colorRaw},0.12)` : 'transparent',
                          border: isActive ? `1px solid rgba(${s.colorRaw},0.25)` : '1px solid transparent',
                          transition:'all 0.15s',
                        }}
                        onMouseEnter={e => { if(!isActive) e.currentTarget.style.background = 'var(--surface-2)'; }}
                        onMouseLeave={e => { if(!isActive) e.currentTarget.style.background = isActive ? `rgba(${s.colorRaw},0.12)` : 'transparent'; }}
                      >
                        <span style={{ width:18, height:18, borderRadius:'50%', border:`2px solid ${isActive ? s.color : 'var(--surface-3)'}`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:10, flexShrink:0 }}>
                          {isActive && <span style={{ width:8, height:8, borderRadius:'50%', background:s.color }} />}
                        </span>
                        <span style={{ fontSize:13, fontWeight: isActive ? 600 : 400, color: isActive ? s.color : 'var(--text-2)' }}>{s.icon} {s.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ height:1, background:'var(--border)', margin:'0 4px' }} />

              {/* Family Info Card */}
              {family && (
                <div className="card" style={{ padding:12 }}>
                  <span style={{ fontSize:11, fontWeight:700, color:'var(--text-3)', textTransform:'uppercase', letterSpacing:'0.05em', display:'block', marginBottom:8 }}>{'\u05DE\u05E9\u05E4\u05D7\u05D4'}</span>
                  <p style={{ fontSize:14, fontWeight:600, color:'var(--text-1)', marginBottom:8 }}>{family.family_name}</p>

                  <InviteCodeCopy code={family.invite_code || ''} />

                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:10 }}>
                    <span style={{ fontSize:12, color:'var(--text-3)' }}>{'\u05D7\u05D1\u05E8\u05D9\u05DD'}</span>
                    <span style={{ fontSize:14, fontWeight:700, color:'var(--brand)' }}>{family.members.length}</span>
                  </div>

                  <div style={{ display:'flex', gap:6, marginTop:10 }}>
                    <button onClick={() => setShowQR(!showQR)} style={{
                      flex:1, background:'var(--surface-2)', border:'1px solid var(--border-2)',
                      borderRadius:6, padding:'5px 0', cursor:'pointer',
                      color:'var(--text-2)', fontSize:11, fontWeight:600, fontFamily:'Heebo, sans-serif',
                    }}>
                      {showQR ? '\u05D4\u05E1\u05EA\u05E8 QR' : '\u05E7\u05D5\u05D3 QR'}
                    </button>
                    <a href={`/shelter/${familyId}`} target="_blank" rel="noopener noreferrer" style={{
                      flex:1, background:'var(--brand-dim)', border:'1px solid var(--brand-border)',
                      borderRadius:6, padding:'5px 0', cursor:'pointer',
                      color:'var(--brand)', fontSize:11, fontWeight:600, textDecoration:'none', textAlign:'center',
                      display:'flex', alignItems:'center', justifyContent:'center',
                    }}>
                      {'\u05DC\u05D5\u05D7 \u05DE\u05E7\u05DC\u05D8'}
                    </a>
                  </div>

                  {showQR && (
                    <div className="print-section" style={{ textAlign:'center', padding:'12px 0' }}>
                      <div style={{ display:'inline-block', padding:10, background:'#fff', borderRadius:10 }}>
                        <QRCodeSVG value={`safeping://join/${family.invite_code}`} size={140} bgColor="#ffffff" fgColor="#030712" level="M" />
                      </div>
                      <p style={{ color:'var(--text-3)', fontSize:11, marginTop:8 }}>{'\u05E1\u05E8\u05D5\u05E7 \u05DC\u05D4\u05E6\u05D8\u05E8\u05E4\u05D5\u05EA'}</p>
                      <button onClick={() => window.print()} className="no-print" style={{
                        marginTop:6, background:'var(--surface-2)', border:'1px solid var(--border-2)',
                        borderRadius:6, padding:'4px 12px', cursor:'pointer', color:'var(--text-2)',
                        fontSize:11, fontFamily:'Heebo, sans-serif',
                      }}>{'\u05D4\u05D3\u05E4\u05E1'}</button>
                    </div>
                  )}
                </div>
              )}

              {/* PANIC Button Section */}
              <div className="card" style={{ padding:12, borderColor:'var(--danger-border)' }}>
                <button
                  className="ripple-container"
                  onClick={(e) => { createRipple(e as unknown as React.MouseEvent<HTMLElement>); setShowPanicModal(true); }}
                  style={{
                    width:'100%', padding:'10px 0',
                    borderRadius:8, cursor:'pointer', border:'1px solid var(--danger-border)',
                    background:'var(--danger-dim)', color:'var(--danger)',
                    fontSize:13, fontWeight:700, fontFamily:'Heebo, sans-serif',
                    display:'flex', alignItems:'center', justifyContent:'center', gap:6,
                    animation: currentStatus === 'PANIC' ? 'ring-pulse 1.5s ease-in-out infinite' : 'none',
                    position:'relative', overflow:'hidden',
                  }}
                >
                  {'\uD83D\uDEA8 \u05D7\u05D9\u05E8\u05D5\u05DD \u05DE\u05D9\u05D9\u05D3\u05D9'}
                </button>
              </div>
            </div>

            {/* === MAIN FEED === */}
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>

              {/* Alert Banner */}
              {activeAlertCount > 0 && !alertBannerDismissed && (
                <div style={{
                  display:'flex', alignItems:'center', justifyContent:'space-between',
                  padding:'10px 14px', background:'var(--warning-dim)',
                  border:'1px solid var(--warning-border)', borderRadius:10,
                  animation:'fade-up 0.3s ease',
                }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <LiveDot color="var(--warning)" />
                    <span style={{ fontSize:14, color:'var(--warning)', fontWeight:700 }}>
                      {'\u26A0\uFE0F \u05D9\u05E9 '}{activeAlertCount}{' \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05E4\u05E2\u05D9\u05DC\u05D5\u05EA \u05D1\u05D0\u05D6\u05D5\u05E8\u05DA \u2014 \u05D1\u05D7\u05E8 \u05E1\u05D8\u05D8\u05D5\u05E1'}
                    </span>
                  </div>
                  <button onClick={() => setAlertBannerDismissed(true)} style={{ background:'none', border:'none', color:'var(--warning)', cursor:'pointer', fontSize:16, opacity:0.7 }}>{'\u00D7'}</button>
                </div>
              )}

              {/* Family Status Section */}
              <div className="card" style={{ padding:16 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
                  <span style={{ fontSize:11, fontWeight:700, color:'var(--text-3)', textTransform:'uppercase', letterSpacing:'0.05em' }}>{'\u05D1\u05E0\u05D9 \u05D4\u05DE\u05E9\u05E4\u05D7\u05D4'}</span>
                  <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                    <LiveDot />
                    <span style={{ fontSize:11, color:'var(--text-3)' }}>{'\u05E2\u05D3\u05DB\u05D5\u05DF \u05D7\u05D9'}</span>
                  </div>
                </div>

                {/* Completion bar */}
                {members.length > 0 && (
                  <div style={{ marginBottom:14 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:4 }}>
                      <span style={{ fontSize:11, color:'var(--text-3)' }}>{'\u05E2\u05D3\u05DB\u05E0\u05D5 \u05E1\u05D8\u05D8\u05D5\u05E1 \u05D4\u05D9\u05D5\u05DD'}</span>
                      <span style={{ fontSize:11, color:'var(--text-2)', fontWeight:600 }}>{respondedCount}/{members.length} ({completionPct}%)</span>
                    </div>
                    <ProgressBar value={respondedCount} max={members.length} color={completionPct === 100 ? 'var(--success)' : 'var(--brand)'} height={4} />
                  </div>
                )}

                {!familyStatus || members.length === 0 ? (
                  <EmptyState icon={'\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67'} title={'\u05D0\u05D9\u05DF \u05E2\u05D3\u05DB\u05D5\u05E0\u05D9 \u05E1\u05D8\u05D8\u05D5\u05E1'} subtitle={'\u05D4\u05D6\u05DE\u05DF \u05D1\u05E0\u05D9 \u05DE\u05E9\u05E4\u05D7\u05D4 \u05E2\u05DD \u05E7\u05D5\u05D3 \u05D4\u05D4\u05D6\u05DE\u05E0\u05D4'} />
                ) : (
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(240px, 1fr))', gap:10 }}>
                    {sortedMembers.map((member, index) => (
                      <div
                        key={member.id}
                        style={{
                          display:'flex', alignItems:'center', gap:12,
                          padding:'10px 14px', background:'var(--surface)',
                          border:'1px solid var(--border)', borderRadius:10,
                          animation:`staggerFadeIn 0.3s ease-out both`,
                          animationDelay:`${index * 0.08}s`,
                          transition:'all 0.15s',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-2)'; }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; }}
                      >
                        <Avatar name={member.user_name || '?'} size={38} status={member.current_status || 'NO_RESPONSE'} />
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:14, fontWeight:600, color:'var(--text-1)', marginBottom:2 }}>{member.user_name}</div>
                          {member.location && (
                            <div style={{ fontSize:11, color:'var(--brand)', marginBottom:2, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                              {'📍 '}{member.location}
                            </div>
                          )}
                          <div style={{ fontSize:11, color:'var(--text-3)' }}>{member.status_timestamp ? timeAgo(member.status_timestamp) : '\u05DC\u05D0 \u05E2\u05D3\u05DB\u05DF'}</div>
                        </div>
                        <StatusBadge status={member.current_status || 'NO_RESPONSE'} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Live Map */}
              <div className="card" style={{ padding:0, overflow:'hidden' }}>
                <MapView
                  members={sortedMembers}
                  currentUserId={user?.id}
                  myLat={geoPos?.lat}
                  myLng={geoPos?.lng}
                  homeLat={homeLat ?? undefined}
                  homeLng={homeLng ?? undefined}
                  homeCity={homeCity ?? undefined}
                  pinnedShelterLat={pinnedShelterLat ?? undefined}
                  pinnedShelterLng={pinnedShelterLng ?? undefined}
                  pinnedShelterCity={pinnedShelterCity ?? undefined}
                  locationPings={locationPings}
                  nearestShelters={nearestShelters}
                />
              </div>

              {/* Recent Alerts Mini Section */}
              <div className="card" style={{ padding:16 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                  <span style={{ fontSize:11, fontWeight:700, color:'var(--text-3)', textTransform:'uppercase', letterSpacing:'0.05em' }}>{'\u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05D0\u05D7\u05E8\u05D5\u05E0\u05D5\u05EA'}</span>
                  <Link to="/alerts" style={{ fontSize:12, color:'var(--brand)', textDecoration:'none', fontWeight:600 }}>
                    {'\u05E8\u05D0\u05D4 \u05D4\u05DB\u05DC \u2192'}
                  </Link>
                </div>
                {activeAlertCount > 0 ? (
                  <div style={{
                    display:'flex', alignItems:'center', gap:8,
                    padding:'10px 12px', background:'var(--danger-dim)',
                    border:'1px solid var(--danger-border)', borderRadius:8,
                  }}>
                    <LiveDot color="var(--danger)" />
                    <span style={{ fontSize:13, color:'var(--danger)', fontWeight:600 }}>
                      {activeAlertCount} {'\u05D4\u05EA\u05E8\u05D0'}{activeAlertCount > 1 ? '\u05D5\u05EA' : '\u05D4'} {'\u05E4\u05E2\u05D9\u05DC'}{activeAlertCount > 1 ? '\u05D5\u05EA' : '\u05D4'}
                    </span>
                  </div>
                ) : (
                  <div style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 12px', background:'var(--success-dim)', border:'1px solid var(--success-border)', borderRadius:8 }}>
                    <span style={{ fontSize:13, color:'var(--success)', fontWeight:600 }}>{'\u05D0\u05D9\u05DF \u05D4\u05EA\u05E8\u05D0\u05D5\u05EA \u05E4\u05E2\u05D9\u05DC\u05D5\u05EA \u2014 \u05D4\u05DE\u05E6\u05D1 \u05E8\u05D2\u05D5\u05E2'}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Panic Confirmation Modal */}
      <Modal open={showPanicModal} onClose={() => setShowPanicModal(false)} title={'\u26A0\uFE0F \u05E9\u05DC\u05D9\u05D7\u05EA \u05D4\u05EA\u05E8\u05D0\u05EA \u05D7\u05D9\u05E8\u05D5\u05DD'}>
        <p style={{ color:'var(--text-2)', fontSize:14, lineHeight:1.7, marginBottom:20 }}>
          {'\u05D4\u05EA\u05E8\u05D0\u05D4 \u05D6\u05D5 \u05EA\u05D9\u05E9\u05DC\u05D7 \u05DE\u05D9\u05D9\u05D3\u05D9\u05EA \u05DC\u05DB\u05DC \u05D1\u05E0\u05D9 \u05D4\u05DE\u05E9\u05E4\u05D7\u05D4.'}<br/>
          {'\u05D4\u05E9\u05EA\u05DE\u05E9 \u05E8\u05E7 \u05D1\u05DE\u05E7\u05E8\u05D4 \u05D7\u05D9\u05E8\u05D5\u05DD \u05D0\u05DE\u05D9\u05EA\u05D9.'}
        </p>
        <div style={{ display:'flex', gap:10 }}>
          <Button variant="secondary" size="md" onClick={() => setShowPanicModal(false)} style={{ flex:1 }}>{'\u05D1\u05D9\u05D8\u05D5\u05DC'}</Button>
          <Button variant="danger" size="md" onClick={handlePanic} isLoading={panicLoading} style={{ flex:1, fontWeight:700 }}>
            {'\uD83D\uDEA8 \u05E9\u05DC\u05D7 \u05D4\u05EA\u05E8\u05D0\u05D4'}
          </Button>
        </div>
      </Modal>

      {/* Mobile responsive: collapse sidebar on small screens */}
      <style>{`
        @media (max-width: 700px) {
          main > div { grid-template-columns: 1fr !important; }
          main > div > div:first-child { position: static !important; order: 2; }
          main > div > div:last-child { order: 1; }
        }
      `}</style>
    </div>
  );
}
