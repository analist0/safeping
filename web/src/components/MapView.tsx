import { useEffect, useRef, useMemo, useCallback } from 'react';
import L from 'leaflet';
import type { Map as LMap, Marker, Polyline } from 'leaflet';
import type { FamilyMember, PublicShelter } from '../services/api';
import { STATUS_HEX, STATUS_LABEL_HE } from './index';
import { haversineKm } from '../hooks/useGeolocation';

export interface LocationPing {
  user_id: number;
  user_name?: string;
  lat: number;
  lng: number;
  timestamp: string;
}

const PIN_ICON_CONFIG = {
  iconSize:    [44, 52] as [number, number],
  iconAnchor:  [22, 52] as [number, number],
  popupAnchor: [0, -52] as [number, number],
  className:   '',
} as const;

function makePinHtml(emoji: string, label: string, color: string): string {
  return `
    <div style="position:relative;width:44px;height:52px;filter:drop-shadow(0 2px 8px rgba(0,0,0,0.5))">
      <svg width="44" height="52" viewBox="0 0 44 52" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M22 2C13.163 2 6 9.163 6 18c0 12.75 16 32 16 32S38 30.75 38 18C38 9.163 30.837 2 22 2z" fill="${color}" stroke="white" stroke-width="2"/>
        <text x="22" y="23" text-anchor="middle" font-size="16" fill="white">${emoji}</text>
      </svg>
      <div style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);white-space:nowrap;background:${color};color:white;font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;font-family:Heebo,sans-serif">${label}</div>
    </div>`;
}

function makeMarkerHtml(color: string, isMe: boolean, isHeading: boolean): string {
  const pulse = isHeading
    ? `<div style="position:absolute;inset:-8px;border-radius:50%;border:2px solid ${color};opacity:0.6;animation:mapPulse 1.2s ease-in-out infinite"></div>
       <div style="position:absolute;inset:-16px;border-radius:50%;border:2px solid ${color};opacity:0.3;animation:mapPulse 1.2s ease-in-out infinite 0.4s"></div>`
    : color === STATUS_HEX.NEED_HELP || color === STATUS_HEX.PANIC
    ? `<div style="position:absolute;inset:-6px;border-radius:50%;border:3px solid ${color};opacity:0.8;animation:mapPulse 0.7s ease-in-out infinite"></div>`
    : '';

  const ring = isMe
    ? `border:3px solid white;box-shadow:0 0 0 2px ${color},0 4px 16px rgba(0,0,0,0.5);`
    : `border:2px solid rgba(255,255,255,0.8);box-shadow:0 2px 8px rgba(0,0,0,0.4);`;

  // Heading members show running emoji + move animation on the label
  const emoji = isHeading ? '🏃' : (isMe ? '📍' : '👤');
  const movingLabel = isHeading
    ? `<div style="position:absolute;top:-22px;left:50%;transform:translateX(-50%);white-space:nowrap;background:${color};color:white;font-size:9px;font-weight:700;padding:2px 6px;border-radius:4px;font-family:Heebo,sans-serif;animation:liveLabel 1s ease-in-out infinite alternate">🔴 LIVE</div>`
    : '';

  return `
    <div style="position:relative;width:36px;height:36px">
      ${pulse}
      <div style="width:36px;height:36px;border-radius:50%;background:${color};${ring}display:flex;align-items:center;justify-content:center;font-size:14px">
        ${emoji}
      </div>
      ${isMe && !isHeading ? `<div style="position:absolute;top:-18px;left:50%;transform:translateX(-50%);white-space:nowrap;background:${color};color:white;font-size:9px;font-weight:700;padding:1px 5px;border-radius:4px;font-family:Heebo,sans-serif">אתה</div>` : ''}
      ${movingLabel}
    </div>`;
}

interface MapViewProps {
  members: FamilyMember[];
  currentUserId?: number;
  myLat?: number;
  myLng?: number;
  homeLat?: number;
  homeLng?: number;
  homeCity?: string;
  pinnedShelterLat?: number;
  pinnedShelterLng?: number;
  pinnedShelterCity?: string;
  locationPings?: LocationPing[];
  nearestShelters?: PublicShelter[];
}

export function MapView({
  members, currentUserId, myLat, myLng,
  homeLat, homeLng, homeCity,
  pinnedShelterLat, pinnedShelterLng, pinnedShelterCity,
  locationPings = [],
  nearestShelters = [],
}: MapViewProps) {
  const mapRef = useRef<LMap | null>(null);
  const markersRef = useRef<Record<number, Marker>>({});
  const shelterLinesRef = useRef<Polyline[]>([]);
  const shelterCircleRef = useRef<ReturnType<typeof L.circle> | null>(null);
  const breadcrumbLinesRef = useRef<Record<number, Polyline[]>>({});
  const breadcrumbsRef = useRef<Record<number, [number, number][]>>({});
  const shelterFlashRef = useRef<Set<number>>(new Set());
  const publicShelterMarkersRef = useRef<Marker[]>([]);
  const nearestToUserLineRef = useRef<Polyline | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Inject CSS for marker animations once
  useEffect(() => {
    if (document.getElementById('safeping-map-anim')) return;
    const style = document.createElement('style');
    style.id = 'safeping-map-anim';
    style.textContent = `
      @keyframes mapPulse {
        0%,100% { transform: scale(1); opacity: 0.6; }
        50%       { transform: scale(1.4); opacity: 0.2; }
      }
      @keyframes liveLabel {
        from { opacity: 0.7; }
        to   { opacity: 1; box-shadow: 0 0 8px currentColor; }
      }
      @keyframes breadcrumbFade {
        from { opacity: 0; }
        to   { opacity: 0.6; }
      }
      @keyframes shelterArrival {
        0%   { opacity: 0; transform: scale(0.5); }
        60%  { opacity: 1; transform: scale(1.3); }
        100% { opacity: 0; transform: scale(2); }
      }
      .leaflet-container { background: #0c1524 !important; font-family: Heebo, sans-serif; }
      .leaflet-tile { filter: brightness(0.7) saturate(0.8) hue-rotate(180deg); }
      .safeping-popup .leaflet-popup-content-wrapper {
        background: rgba(15,23,42,0.95);
        border: 1px solid rgba(148,163,184,0.2);
        border-radius: 10px;
        color: #e2e8f0;
        font-family: Heebo, sans-serif;
        font-size: 13px;
        direction: rtl;
        backdrop-filter: blur(12px);
      }
      .safeping-popup .leaflet-popup-tip { background: rgba(15,23,42,0.95); }
      .safeping-popup .leaflet-popup-close-button { color: #94a3b8; }
      .leaflet-marker-icon { transition: left 0.5s ease-out, top 0.5s ease-out; }
    `;
    document.head.appendChild(style);
  }, []);

  const initMap = useCallback(() => {
    if (!containerRef.current || mapRef.current) return;
    try {
      const map = L.map(containerRef.current, {
        zoomControl: true,
        attributionControl: false,
        preferCanvas: true,
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
      L.control.attribution({ prefix: '© OpenStreetMap' }).addTo(map);
      mapRef.current = map;
    } catch {
      // map already initialized — ignore
    }
  }, []);

  // Init map on mount, clean up on unmount
  useEffect(() => {
    initMap();
    return () => {
      if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current);
      if (mapRef.current) {
        try { mapRef.current.remove(); } catch { /* already removed */ }
        mapRef.current = null;
        markersRef.current = {};
        shelterLinesRef.current = [];
        shelterCircleRef.current = null;
        breadcrumbLinesRef.current = {};
        breadcrumbsRef.current = {};
        publicShelterMarkersRef.current = [];
        if (nearestToUserLineRef.current) {
          try { nearestToUserLineRef.current.remove(); } catch { /* ok */ }
          nearestToUserLineRef.current = null;
        }
      }
    };
  }, [initMap]);

  // Handle incoming location pings — update breadcrumb trail + marker position
  useEffect(() => {
    const map = mapRef.current;
    if (!map || locationPings.length === 0) return;

    for (const ping of locationPings) {
      const { user_id, lat, lng } = ping;

      // Append to breadcrumb buffer (max 15 points)
      if (!breadcrumbsRef.current[user_id]) breadcrumbsRef.current[user_id] = [];
      const trail = breadcrumbsRef.current[user_id];
      const prevLen = trail.length;
      trail.push([lat, lng]);

      if (trail.length > 15) {
        // Trail overflowed: remove the oldest segment and fade-update existing ones
        trail.shift();
        // Full redraw needed (opacity values change for all segments)
        if (!breadcrumbLinesRef.current[user_id]) breadcrumbLinesRef.current[user_id] = [];
        breadcrumbLinesRef.current[user_id].forEach(l => { try { l.remove(); } catch { /* ok */ } });
        breadcrumbLinesRef.current[user_id] = [];
        for (let i = 1; i < trail.length; i++) {
          const opacity = 0.15 + (i / trail.length) * 0.55;
          const weight = 1 + (i / trail.length) * 2;
          const seg = L.polyline([trail[i - 1], trail[i]], {
            color: STATUS_HEX.HEADING_TO_SHELTER,
            weight, opacity, dashArray: i < trail.length - 1 ? '4 4' : undefined,
          }).addTo(map);
          breadcrumbLinesRef.current[user_id].push(seg);
        }
      } else if (trail.length >= 2) {
        // Append only the newest segment — O(1) instead of O(n)
        if (!breadcrumbLinesRef.current[user_id]) breadcrumbLinesRef.current[user_id] = [];
        const i = trail.length - 1;
        const opacity = 0.15 + (i / trail.length) * 0.55;
        const weight = 1 + (i / trail.length) * 2;
        // Update the previous segment's dashArray (it was the "newest" last tick)
        if (prevLen >= 2) {
          const prev = breadcrumbLinesRef.current[user_id][prevLen - 2];
          if (prev) try { prev.setStyle({ dashArray: '4 4' }); } catch { /* ok */ }
        }
        const seg = L.polyline([trail[i - 1], trail[i]], {
          color: STATUS_HEX.HEADING_TO_SHELTER,
          weight, opacity, dashArray: undefined,
        }).addTo(map);
        breadcrumbLinesRef.current[user_id].push(seg);
      }

      // Move the marker smoothly to new position
      if (markersRef.current[user_id]) {
        markersRef.current[user_id].setLatLng([lat, lng]);
      }

      // Check shelter arrival (within 50m)
      const sLat = pinnedShelterLat;
      const sLng = pinnedShelterLng;
      if (sLat && sLng && !shelterFlashRef.current.has(user_id)) {
        const dist = haversineKm(lat, lng, sLat, sLng);
        if (dist < 0.05) {
          shelterFlashRef.current.add(user_id);
          // Flash green circle at shelter
          const flash = L.circle([sLat, sLng], {
            radius: 40,
            color: '#10b981',
            fillColor: '#10b981',
            fillOpacity: 0.6,
            weight: 0,
          }).addTo(map);
          setTimeout(() => { try { flash.remove(); } catch { /* ok */ } }, 1500);
        }
      }
    }
  }, [locationPings, pinnedShelterLat, pinnedShelterLng]);

  // Clear breadcrumb trails for members no longer HEADING_TO_SHELTER
  useEffect(() => {
    const headingIds = new Set(
      members.filter(m => m.current_status === 'HEADING_TO_SHELTER').map(m => m.user_id)
    );
    Object.keys(breadcrumbLinesRef.current).forEach(idStr => {
      const id = Number(idStr);
      if (!headingIds.has(id)) {
        breadcrumbLinesRef.current[id]?.forEach(l => { try { l.remove(); } catch { /* ok */ } });
        delete breadcrumbLinesRef.current[id];
        delete breadcrumbsRef.current[id];
        shelterFlashRef.current.delete(id);
      }
    });
  }, [members]);

  // Update markers whenever members or my position changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear old shelter lines
    shelterLinesRef.current.forEach(line => { try { line.remove(); } catch { /* ok */ } });
    shelterLinesRef.current = [];

    // Shelter coords: prefer manually pinned, fall back to first IN_SHELTER member
    const shelterMember = !pinnedShelterLat
      ? members.find(m => m.current_status === 'IN_SHELTER' && m.latitude && m.longitude)
      : undefined;
    const shelterLat = pinnedShelterLat ?? shelterMember?.latitude;
    const shelterLng = pinnedShelterLng ?? shelterMember?.longitude;
    const shelterLabel = pinnedShelterCity || shelterMember?.location || 'מקלט';

    // Draw / update 50m detection radius circle around shelter
    if (shelterLat && shelterLng) {
      if (shelterCircleRef.current) {
        shelterCircleRef.current.setLatLng([shelterLat, shelterLng]);
      } else {
        shelterCircleRef.current = L.circle([shelterLat, shelterLng], {
          radius: 50,
          color: '#0ea5e9',
          fillColor: '#0ea5e9',
          fillOpacity: 0.08,
          weight: 1.5,
          dashArray: '4 4',
        }).addTo(map);
      }
    } else if (shelterCircleRef.current) {
      try { shelterCircleRef.current.remove(); } catch { /* ok */ }
      shelterCircleRef.current = null;
    }

    const bounds: [number, number][] = [];

    // Remove markers for members no longer in list
    const currentIds = new Set(members.map(m => m.user_id));
    Object.keys(markersRef.current).forEach(idStr => {
      const id = Number(idStr);
      if (!currentIds.has(id) && id !== -1 && id !== -2) {
        try { markersRef.current[id].remove(); } catch { /* ok */ }
        delete markersRef.current[id];
      }
    });

    members.forEach(m => {
      const lat = m.user_id === currentUserId && myLat ? myLat : m.latitude;
      const lng = m.user_id === currentUserId && myLng ? myLng : m.longitude;
      if (!lat || !lng) return;

      bounds.push([lat, lng]);
      const status = m.current_status || 'NO_RESPONSE';
      const color = STATUS_HEX[status] ?? STATUS_HEX.NO_RESPONSE;
      const isMe = m.user_id === currentUserId;
      const isHeading = status === 'HEADING_TO_SHELTER';

      const distStr = shelterLat && shelterLng
        ? `${haversineKm(lat, lng, shelterLat, shelterLng).toFixed(2)} ק"מ מהמקלט`
        : '';

      const popupHtml = `
        <div style="min-width:140px;padding:4px 0">
          <div style="font-weight:700;font-size:14px;margin-bottom:4px">${m.user_name}</div>
          <div style="display:inline-block;padding:2px 8px;border-radius:999px;background:${color}22;border:1px solid ${color};color:${color};font-size:11px;font-weight:600;margin-bottom:4px">${STATUS_LABEL_HE[status] ?? status}</div>
          ${isHeading ? `<div style="color:#f59e0b;font-size:11px;font-weight:600;animation:liveLabel 1s ease-in-out infinite alternate">🔴 מעקב חי פעיל</div>` : ''}
          ${m.location ? `<div style="color:#94a3b8;font-size:11px">📍 ${m.location}</div>` : ''}
          ${distStr ? `<div style="color:#94a3b8;font-size:11px;margin-top:2px">🏠 ${distStr}</div>` : ''}
          ${m.status_timestamp ? `<div style="color:#64748b;font-size:10px;margin-top:4px">${new Date(m.status_timestamp).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</div>` : ''}
        </div>`;

      const icon = L.divIcon({
        html: makeMarkerHtml(color, isMe, isHeading),
        className: '',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20],
      });

      if (markersRef.current[m.user_id]) {
        markersRef.current[m.user_id].setLatLng([lat, lng]).setIcon(icon).setPopupContent(popupHtml);
      } else {
        markersRef.current[m.user_id] = L.marker([lat, lng], { icon })
          .addTo(map)
          .bindPopup(popupHtml, { className: 'safeping-popup', maxWidth: 220 });
      }

      // Draw dashed line from every heading member to shelter
      if (isHeading && shelterLat && shelterLng) {
        const line = L.polyline([[lat, lng], [shelterLat, shelterLng]], {
          color: '#f59e0b', weight: 2, dashArray: '6 6', opacity: 0.7,
        }).addTo(map);
        shelterLinesRef.current.push(line);
      }
    });

    // Shelter marker (id = -1)
    if (shelterLat && shelterLng) {
      bounds.push([shelterLat, shelterLng]);
      const shelterIcon = L.divIcon({ ...PIN_ICON_CONFIG, html: makePinHtml('🛡️', shelterLabel, '#0ea5e9') });
      if (markersRef.current[-1]) {
        markersRef.current[-1].setLatLng([shelterLat, shelterLng]);
      } else {
        markersRef.current[-1] = L.marker([shelterLat, shelterLng], { icon: shelterIcon }).addTo(map);
      }
    } else if (markersRef.current[-1]) {
      try { markersRef.current[-1].remove(); } catch { /* ok */ }
      delete markersRef.current[-1];
    }

    // Home marker (id = -2)
    if (homeLat && homeLng) {
      bounds.push([homeLat, homeLng]);
      const homeIcon = L.divIcon({ ...PIN_ICON_CONFIG, html: makePinHtml('🏠', homeCity || 'הבית', '#10b981') });
      if (markersRef.current[-2]) {
        markersRef.current[-2].setLatLng([homeLat, homeLng]);
      } else {
        markersRef.current[-2] = L.marker([homeLat, homeLng], { icon: homeIcon })
          .addTo(map)
          .bindPopup(`<div style="font-family:Heebo,sans-serif;direction:rtl;font-size:13px">🏠 הבית${homeCity ? ` — ${homeCity}` : ''}</div>`, { className: 'safeping-popup' });
      }
    } else if (markersRef.current[-2]) {
      try { markersRef.current[-2].remove(); } catch { /* ok */ }
      delete markersRef.current[-2];
    }

    // Fit map to show all markers
    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      try { map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 }); } catch { /* ok */ }
    }
  }, [members, currentUserId, myLat, myLng, homeLat, homeLng, homeCity, pinnedShelterLat, pinnedShelterLng, pinnedShelterCity]);

  // Effect 1: Render public shelter pins — runs only when shelter list changes, not on GPS moves
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    publicShelterMarkersRef.current.forEach(m => { try { m.remove(); } catch { /* ok */ } });
    publicShelterMarkersRef.current = [];

    nearestShelters.forEach((s, idx) => {
      if (!s.lat || !s.lng) return;
      const isNearest = idx === 0;
      const label = s.name || s.shelter_type || 'מקלט';
      const pinColor = isNearest ? '#d97706' : '#7c3aed';
      const pinEmoji = isNearest ? '⭐' : '🏛️';
      const icon = L.divIcon({ ...PIN_ICON_CONFIG, html: makePinHtml(pinEmoji, label.length > 8 ? label.slice(0, 8) + '…' : label, pinColor) });

      const accessStr = s.accessible === true ? 'נגיש ♿' : s.accessible === false ? 'לא נגיש' : '';
      const capStr = s.capacity ? `קיבולת: ${s.capacity}` : '';
      // Use RPC-returned distance when available; avoids recalculating on every GPS tick
      const distStr = (isNearest && s.distance_km != null)
        ? `<div style="color:#d97706;font-weight:700;font-size:12px;margin-bottom:3px">📏 ${(s.distance_km * 1000).toFixed(0)} מ׳ ממך</div>`
        : '';
      const popupHtml = `
        <div style="min-width:130px;font-family:Heebo,sans-serif;direction:rtl;font-size:12px">
          ${isNearest ? '<div style="color:#d97706;font-weight:800;font-size:11px;margin-bottom:4px">⭐ הקרוב ביותר</div>' : ''}
          <div style="font-weight:700;font-size:13px;margin-bottom:3px">${s.name || label}</div>
          ${distStr}
          ${s.address ? `<div style="color:#94a3b8;margin-bottom:2px">📍 ${s.address}</div>` : ''}
          ${s.city ? `<div style="color:#94a3b8;margin-bottom:2px">🏙️ ${s.city}</div>` : ''}
          ${capStr ? `<div style="color:#94a3b8;margin-bottom:2px">${capStr}</div>` : ''}
          ${accessStr ? `<div style="color:#94a3b8">${accessStr}</div>` : ''}
        </div>`;
      const marker = L.marker([s.lat, s.lng], { icon })
        .addTo(map)
        .bindPopup(popupHtml, { className: 'safeping-popup', maxWidth: 220 });
      publicShelterMarkersRef.current.push(marker);
    });
  }, [nearestShelters]);

  // Effect 2: Update user→nearest shelter line — runs on GPS moves without touching pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (nearestToUserLineRef.current) {
      try { nearestToUserLineRef.current.remove(); } catch { /* ok */ }
      nearestToUserLineRef.current = null;
    }

    const nearest = nearestShelters[0];
    if (nearest?.lat && nearest?.lng && myLat && myLng) {
      nearestToUserLineRef.current = L.polyline([[myLat, myLng], [nearest.lat, nearest.lng]], {
        color: '#d97706', weight: 2, dashArray: '8 6', opacity: 0.7,
      }).addTo(map);
    }
  }, [nearestShelters, myLat, myLng]);

  const membersWithCoords = useMemo(
    () => members.filter(m => m.latitude || m.longitude || m.user_id === currentUserId).length,
    [members, currentUserId]
  );
  const hasAnything = membersWithCoords > 0 || !!(homeLat && homeLng);
  const anyHeading = members.some(m => m.current_status === 'HEADING_TO_SHELTER');

  return (
    <div style={{ position: 'relative' }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 14px',
        background: 'rgba(14,165,233,0.08)',
        borderBottom: '1px solid rgba(14,165,233,0.15)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 16 }}>🗺️</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-1)' }}>מפה חיה</span>
          <div style={{
            width: 8, height: 8, borderRadius: '50%', background: '#10b981',
            animation: 'ring-pulse 1.5s ease-in-out infinite',
          }} />
          {anyHeading && (
            <span style={{
              fontSize: 10, fontWeight: 700, color: '#f59e0b',
              background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)',
              borderRadius: 6, padding: '1px 7px', letterSpacing: 0.5,
              animation: 'liveLabel 1s ease-in-out infinite alternate',
            }}>
              🔴 LIVE
            </span>
          )}
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
          {membersWithCoords} {membersWithCoords === 1 ? 'חבר' : 'חברים'} ממוקמ{membersWithCoords === 1 ? '' : 'ים'}
        </span>
      </div>

      {/* Map container */}
      <div ref={containerRef} style={{ height: 320, width: '100%', direction: 'ltr' }} />

      {/* Empty state overlay */}
      {!hasAnything && (
        <div style={{
          position: 'absolute', inset: '44px 0 0 0',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(3,7,18,0.85)', backdropFilter: 'blur(4px)',
          pointerEvents: 'none',
        }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📡</div>
          <p style={{ color: 'var(--text-2)', fontSize: 13, fontWeight: 600 }}>ממתין למיקום...</p>
          <p style={{ color: 'var(--text-3)', fontSize: 11, marginTop: 4 }}>אשר גישה למיקום לראות את המפה</p>
        </div>
      )}
    </div>
  );
}
