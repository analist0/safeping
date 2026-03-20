import { useEffect, useRef, useMemo, useCallback } from 'react';
import L from 'leaflet';
import type { Map as LMap, Marker, Polyline } from 'leaflet';
import type { FamilyMember } from '../services/api';
import { STATUS_HEX, STATUS_LABEL_HE } from './index';
import { haversineKm } from '../hooks/useGeolocation';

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

function makeMarkerHtml(color: string, isMe: boolean, isHeading: boolean, isShelter = false): string {
  if (isShelter) {
    return makePinHtml('🛡️', 'מקלט', '#0ea5e9');
  }

  const pulse = isHeading
    ? `<div style="position:absolute;inset:-8px;border-radius:50%;border:2px solid ${color};opacity:0.6;animation:mapPulse 1.2s ease-in-out infinite"></div>
       <div style="position:absolute;inset:-16px;border-radius:50%;border:2px solid ${color};opacity:0.3;animation:mapPulse 1.2s ease-in-out infinite 0.4s"></div>`
    : color === STATUS_HEX.NEED_HELP || color === STATUS_HEX.PANIC
    ? `<div style="position:absolute;inset:-6px;border-radius:50%;border:3px solid ${color};opacity:0.8;animation:mapPulse 0.7s ease-in-out infinite"></div>`
    : '';

  const ring = isMe
    ? `border:3px solid white;box-shadow:0 0 0 2px ${color},0 4px 16px rgba(0,0,0,0.5);`
    : `border:2px solid rgba(255,255,255,0.8);box-shadow:0 2px 8px rgba(0,0,0,0.4);`;

  return `
    <div style="position:relative;width:36px;height:36px">
      ${pulse}
      <div style="width:36px;height:36px;border-radius:50%;background:${color};${ring}display:flex;align-items:center;justify-content:center;font-size:14px">
        ${isMe ? '📍' : '👤'}
      </div>
      ${isMe ? `<div style="position:absolute;top:-18px;left:50%;transform:translateX(-50%);white-space:nowrap;background:${color};color:white;font-size:9px;font-weight:700;padding:1px 5px;border-radius:4px;font-family:Heebo,sans-serif">אתה</div>` : ''}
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
}

export function MapView({ members, currentUserId, myLat, myLng, homeLat, homeLng, homeCity, pinnedShelterLat, pinnedShelterLng, pinnedShelterCity }: MapViewProps) {
  const mapRef = useRef<LMap | null>(null);
  const markersRef = useRef<Record<number, Marker>>({});
  const shelterLinesRef = useRef<Polyline[]>([]);
  const shelterCircleRef = useRef<ReturnType<typeof L.circle> | null>(null);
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
      }
    };
  }, [initMap]);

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
      if (!currentIds.has(id) && id !== -1) {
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
      const shelterIcon = L.divIcon({
        html: makePinHtml('🛡️', shelterLabel, '#0ea5e9'),
        className: '',
        iconSize: [44, 52],
        iconAnchor: [22, 52],
        popupAnchor: [0, -52],
      });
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
      const homeIcon = L.divIcon({
        html: makePinHtml('🏠', homeCity || 'הבית', '#10b981'),
        className: '',
        iconSize: [44, 52],
        iconAnchor: [22, 52],
        popupAnchor: [0, -52],
      });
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

  const membersWithCoords = useMemo(
    () => members.filter(m => m.latitude || m.longitude || m.user_id === currentUserId).length,
    [members, currentUserId]
  );
  const hasAnything = membersWithCoords > 0 || !!(homeLat && homeLng);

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
