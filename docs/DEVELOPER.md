# SafePing — Developer Documentation

> Version: 1.2.0 | Stack: FastAPI · SQLite/PostgreSQL · React 19 · Vite 8 · React Native (Expo)

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Project Structure](#project-structure)
3. [Running Locally](#running-locally)
4. [Environment Variables](#environment-variables)
5. [Backend API Reference](#backend-api-reference)
6. [Authentication Flow](#authentication-flow)
7. [Database Schema](#database-schema)
8. [QR Code & Invite Code System](#qr-code--invite-code-system)
9. [Real-Time Features](#real-time-features)
10. [Alert System](#alert-system)
11. [Frontend Architecture](#frontend-architecture)
12. [Deployment](#deployment)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│  Mobile App (React Native / Expo)     PORT: Expo Dev    │
│  Web App    (React 19 / Vite SPA)     PORT: 4173        │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP/REST + SSE
                     ▼
┌─────────────────────────────────────────────────────────┐
│  FastAPI Backend                      PORT: 8000        │
│  ├── /api/v1/auth        JWT login                      │
│  ├── /api/v1/users       Registration, profile, avatar  │
│  ├── /api/v1/families    Create/join/manage groups      │
│  ├── /api/v1/status      Safety status updates          │
│  ├── /api/v1/alerts      Emergency alerts (read-only)   │
│  └── /api/v1/stream      SSE real-time push             │
└────────────────────┬────────────────────────────────────┘
                     │ SQLAlchemy ORM
                     ▼
┌─────────────────────────────────────────────────────────┐
│  Database: SQLite (dev) / PostgreSQL (prod)             │
└─────────────────────────────────────────────────────────┘

Background Workers (same process, asyncio):
  • alert_worker.py — polls Pikud HaOref every 5s, deduplicates, stores
  • cleanup_worker.py — expires alerts older than 10 min every 60s
```

---

## Project Structure

```
safeping/
├── backend/
│   ├── main.py                     # Uvicorn entry point
│   ├── app/
│   │   ├── __init__.py             # FastAPI app factory, router registration
│   │   ├── config.py               # Settings singleton (reads .env)
│   │   ├── database/               # SQLAlchemy engine + session
│   │   ├── models/                 # ORM models: user, family, status_log, alert
│   │   ├── api/                    # Route handlers + Pydantic schemas
│   │   │   ├── auth.py             # POST /auth/login
│   │   │   ├── users.py            # Register, /me, avatar
│   │   │   ├── families.py         # Create, join by code, get
│   │   │   ├── status.py           # Update status, family dashboard, panic
│   │   │   ├── alerts.py           # List alerts, active areas
│   │   │   ├── stream.py           # SSE stream per family
│   │   │   ├── schemas.py          # All Pydantic request/response models
│   │   │   └── dependencies.py     # get_current_user() JWT dependency
│   │   ├── services/
│   │   │   ├── notification_service.py  # Expo Push notifications
│   │   │   └── alert_service.py         # Pikud HaOref API client
│   │   └── workers/
│   │       ├── alert_worker.py     # Background alert polling loop
│   │       └── cleanup_worker.py   # Background alert expiry loop
├── web/
│   ├── src/
│   │   ├── App.tsx                 # Router + PrivateRoute + ErrorBoundary
│   │   ├── contexts/AuthContext.tsx # JWT state, family state
│   │   ├── services/api.ts         # Axios client, all API calls
│   │   ├── components/index.tsx    # Design system: Button, Avatar, Toast...
│   │   ├── screens/
│   │   │   ├── DashboardScreen.tsx # Main app (sidebar + family feed)
│   │   │   ├── AlertsScreen.tsx    # Emergency alerts with countdown
│   │   │   ├── ShelterScreen.tsx   # Public shelter board (no auth)
│   │   │   ├── LandingPage.tsx     # Marketing landing page
│   │   │   ├── LoginScreen.tsx     # Phone login
│   │   │   └── RegisterScreen.tsx  # Registration
│   │   └── index.css               # CSS variables + animations
│   ├── spa_server.py               # Python SPA server (port 4173, fallback to index.html)
│   └── .env                        # VITE_API_URL
└── mobile/
    ├── App.tsx
    └── app/
        ├── navigation/AppNavigator.tsx
        ├── screens/                # Onboarding, Home, Family, Alerts, Panic
        └── services/               # api.ts, notificationService, storageService
```

---

## Running Locally

### Prerequisites
- Python 3.10+
- Node.js 18+
- (Optional) PostgreSQL — SQLite used by default

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # Edit DATABASE_URL, FCM key, etc.
python main.py                # http://localhost:8000 — /docs for Swagger
```

The backend starts two background workers automatically (`alert_worker`, `cleanup_worker`).

### Web App (Dev)

```bash
cd web
npm install
cp .env.example .env          # Set VITE_API_URL=http://localhost:8000/api/v1
npm run dev                   # http://localhost:5173
```

### Web App (Production Build)

```bash
cd web
npm run build                 # Output: dist/
python spa_server.py          # Serves dist/ on http://127.0.0.1:4173
```

`spa_server.py` is a minimal Python HTTP server with SPA fallback — all unknown paths serve `index.html` so React Router handles client-side routing correctly.

### Mobile App

```bash
cd mobile
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL=http://<LAN-IP>:8000/api/v1
npx expo start
```

> **Note:** On physical devices, use your machine's LAN IP — not `localhost`.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./safeping.db` | SQLAlchemy connection string |
| `SECRET_KEY` | required | JWT signing key (32+ chars) |
| `ACCESS_TOKEN_EXPIRE_DAYS` | `30` | JWT token lifetime |
| `FCM_SERVER_KEY` | *(empty)* | Expo Push — leave empty to disable |
| `USE_MOCK_ALERTS` | `true` | `false` = real Pikud HaOref API |
| `ALERT_API_URL` | Pikud HaOref URL | External alert endpoint |
| `ALERT_POLL_INTERVAL` | `5` | Seconds between alert polls |

### Web App (`web/.env`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000/api/v1` | Backend URL (baked in at build time) |

> **Important:** After changing `VITE_API_URL`, you must rebuild (`npm run build`). The value is
> embedded into the compiled JavaScript bundle at build time by Vite.

---

## Backend API Reference

All endpoints are under `/api/v1/`. Protected endpoints require:
```
Authorization: Bearer <JWT>
```

### Auth

| Method | Path | Auth | Body | Returns |
|---|---|---|---|---|
| POST | `/auth/login` | No | `{phone, device_token?}` | `{success, access_token, user}` |

### Users

| Method | Path | Auth | Body | Returns |
|---|---|---|---|---|
| POST | `/users/register` | No | `{name, phone, device_token?}` | `{success, user}` |
| GET | `/users/me` | Yes | — | User object |
| GET | `/users/{id}/families` | Yes | — | `{user_id, families[]}` |
| POST | `/users/me/avatar` | Yes | multipart `file` | `{success, avatar_url}` |
| GET | `/users/me/avatar` | Yes | — | `{avatar_url}` |

### Families

| Method | Path | Auth | Body | Returns |
|---|---|---|---|---|
| POST | `/families/create` | Yes | `{family_name}` | `{success, family}` |
| POST | `/families/join` | Yes | `{invite_code}` | `{success, family}` |
| GET | `/families/{id}` | No | — | Family object |

### Status

| Method | Path | Auth | Body | Returns |
|---|---|---|---|---|
| POST | `/status/update` | Yes | `{status, location?, latitude?, longitude?, notes?}` | `{success, status_log}` |
| POST | `/status/panic` | Yes | `{location?, latitude?, longitude?}` | `{success, notifications_sent}` |
| GET | `/status/family/{id}` | No | — | `{family_id, family_name, members[], last_updated}` |

Status values: `SAFE` · `NEED_HELP` · `NO_RESPONSE`

### Alerts

| Method | Path | Auth | Body | Returns |
|---|---|---|---|---|
| GET | `/alerts` | No | `?active=true` | `{alerts[], total, active_count}` |
| GET | `/alerts/areas` | No | — | `{areas[], count, has_alerts}` |

### Real-Time Stream

| Method | Path | Auth | Returns |
|---|---|---|---|
| GET | `/stream/family/{id}` | No | SSE events every 5s with `FamilyStatusResponse` JSON |

---

## Authentication Flow

```
1. Register
   POST /users/register {name, phone}
   → 201: {success: true, user: {...}}

2. Login
   POST /auth/login {phone}
   → 200: {success: true, access_token: "eyJ...", user: {...}}
   Client stores token in localStorage / AsyncStorage

3. Protected requests
   GET /users/me
   Headers: Authorization: Bearer eyJ...
   → 200: User object

4. Token expiry (30 days)
   → 401 response → client clears storage → redirect to /login
```

There is currently **no OTP/SMS verification** — any phone number can log in. This is intentional for the MVP. Production hardening would add OTP.

---

## Database Schema

```sql
users
  id            INTEGER PK
  name          TEXT NOT NULL
  phone         TEXT UNIQUE NOT NULL
  device_token  TEXT          -- Expo push token
  avatar_url    TEXT          -- base64 data URL (stored in DB, <2MB)
  created_at    DATETIME

families
  id            INTEGER PK
  family_name   TEXT NOT NULL
  invite_code   TEXT UNIQUE   -- 6-char UPPERCASE alphanumeric, indexed
  created_at    DATETIME

family_members
  id            INTEGER PK
  user_id       INTEGER FK → users.id
  family_id     INTEGER FK → families.id
  role          ENUM('admin', 'member')
  joined_at     DATETIME
  UNIQUE(user_id, family_id)   -- prevents duplicate membership

status_logs
  id            INTEGER PK
  user_id       INTEGER FK → users.id
  status        ENUM('SAFE', 'NEED_HELP', 'NO_RESPONSE')
  location      TEXT          -- city name (from Nominatim reverse geocode)
  latitude      FLOAT
  longitude     FLOAT
  notes         TEXT
  timestamp     DATETIME

alerts
  id            INTEGER PK
  external_id   TEXT UNIQUE   -- Pikud HaOref alert ID (deduplication)
  location      TEXT          -- comma-separated city names
  latitude      FLOAT
  longitude     FLOAT
  title         TEXT
  description   TEXT
  severity      TEXT          -- 'critical' for cat=1 (rocket)
  active        BOOLEAN
  source        TEXT          -- 'pikud_haoref' or 'mock'
  timestamp     DATETIME
  expires_at    DATETIME      -- set to now+10min on creation
```

---

## QR Code & Invite Code System

### Invite Code Generation

Each family gets a unique 6-character uppercase alphanumeric code generated at creation:

```python
def _generate_invite_code() -> str:
    alphabet = string.ascii_uppercase + string.digits  # 36 chars
    return ''.join(secrets.choice(alphabet) for _ in range(6))
    # Entropy: 36^6 = 2.18 billion combinations
```

The `invite_code` column has a `UNIQUE` database constraint with an index. Generation retries if a collision occurs (statistically irrelevant at this scale).

### QR Code Content

The QR code encodes:
```
safeping://join/{INVITE_CODE}
```

Example: `safeping://join/AB3X7K`

This is a **custom URL scheme** — not a web URL — so it cannot be directly clicked in a browser. The web scanner reads it via camera using `jsQR`, extracts the code with:

```typescript
const match = code.data.match(/join\/([A-Z0-9]+)/i);
const inviteCode = match ? match[1] : code.data;
```

### Join by Code (Backend)

```python
family = db.query(Family).filter(
    Family.invite_code == join_data.invite_code.upper()  # normalized
).first()
```

**Group isolation guarantees:**
- `invite_code` is UNIQUE in the database — two families cannot share a code
- The join endpoint does a duplicate membership check before inserting
- JWT auth ensures only authenticated users can join
- No `family_id` is exposed in the QR code — only the opaque invite code
- The invite code is the **only** way to join; you cannot join by guessing a numeric ID

### Printing QR for Shelter

The dashboard includes a "Print" button that triggers `window.print()`. The QR and family name are in a `.print-section` div; all other UI is hidden via `@media print { .no-print { display: none } }`.

---

## Real-Time Features

### SSE Stream (`/stream/family/{id}`)

The backend sends a `FamilyStatusResponse` JSON event every 5 seconds to all connected clients for a given family. No authentication required — suitable for public shelter displays.

```javascript
const es = new EventSource('http://localhost:8000/api/v1/stream/family/1');
es.onmessage = (e) => {
  const data = JSON.parse(e.data);
  // data.members[].current_status, .location, .status_timestamp
};
```

### Client Polling (Web)

The web app also polls independently:
- Dashboard: `loadDashboard()` on mount + after status changes
- Alert count: every 10s
- AlertsScreen: every 5s

---

## Alert System

### Data Flow

```
Pikud HaOref API
  └── GET https://www.oref.org.il/WarningMessages/alert/alerts.json
        Headers: Referer: https://www.oref.org.il/, X-Requested-With: XMLHttpRequest
        Response: "" (no alerts) or {"id":"...", "cat":"1", "title":"...", "data":["city1","city2"]}
              │
              ▼ alert_worker.py (every 5s)
        Parse → deduplicate by external_id → insert Alert row → expires_at = now+10min
              │
              ▼ cleanup_worker.py (every 60s)
        Mark alerts as inactive where expires_at < now
```

### Mock Alerts

Set `USE_MOCK_ALERTS=true` in `.env` to use `MockAlertService` which generates synthetic alerts. Useful for development and demo.

---

## Frontend Architecture

### Design System (`components/index.tsx`)

All UI primitives live in a single file:

| Component | Description |
|---|---|
| `Button` | 6 variants (primary, secondary, danger, ghost, outline, brand), 4 sizes, ripple effect |
| `Avatar` | Initials + status ring (color-coded per status) |
| `AvatarUpload` | Click-to-upload avatar with base64 encoding |
| `StatusBadge` | Pill badge with Hebrew status label |
| `Card` | Glass-morphism card with optional title |
| `Toast / toast` | Global toast system (success/error/warning/info) |
| `Skeleton / SkeletonCard` | Loading placeholders |
| `Modal` | Accessible dialog with backdrop |
| `ProgressBar` | Animated horizontal progress bar |
| `EmptyState` | Centered icon + message |

### CSS Variable System (`index.css`)

```css
--brand: #0ea5e9          /* Sky blue */
--danger: #f43f5e         /* Red */
--success: #10b981        /* Green */
--warning: #f59e0b        /* Amber */
--bg: #030712             /* Near-black background */
--surface: rgba(15,23,42,0.7)   /* Card surface (glassmorphism) */
--text-1/2/3              /* Primary / secondary / muted text */
```

### Auth State (`AuthContext.tsx`)

Stores: `user`, `token`, `familyId`, `avatarUrl`, `isAuthenticated`, `isLoading`

On login: stores token + user in `localStorage`. On 401 response: clears storage + redirects to `/login`.

### Route Map

| Path | Component | Auth |
|---|---|---|
| `/` | LandingPage | No |
| `/login` | LoginScreen | No |
| `/register` | RegisterScreen | No |
| `/dashboard` | DashboardScreen | Yes (PrivateRoute) |
| `/alerts` | AlertsScreen | No |
| `/shelter/:familyId` | ShelterScreen | No |

---

## Deployment

### Cloudflare Quick Tunnel (Dev/Demo)

```bash
# Expose web SPA (port 4173) publicly
cloudflared tunnel --url http://127.0.0.1:4173

# Update web/.env with the returned URL:
# VITE_API_URL=https://xxxx.trycloudflare.com/api/v1

# Rebuild after changing .env:
cd web && npm run build

# (Re)start SPA server:
python spa_server.py

# Expose backend separately if needed:
cloudflared tunnel --url http://127.0.0.1:8000
```

> **Note:** Quick tunnels are ephemeral — URL changes on each restart. For persistent deployment,
> use a named tunnel or a VPS with a reverse proxy (nginx/caddy).

### Production Checklist

- [ ] Set strong `SECRET_KEY` in backend `.env`
- [ ] Switch `DATABASE_URL` to PostgreSQL
- [ ] Set `USE_MOCK_ALERTS=false`
- [ ] Configure `FCM_SERVER_KEY` for push notifications
- [ ] Build frontend with correct `VITE_API_URL`
- [ ] Run backend behind gunicorn or uvicorn with workers
- [ ] Add HTTPS (Let's Encrypt / Cloudflare)
- [ ] Set CORS origins in `app/__init__.py` to your domain
