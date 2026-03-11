# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SafePing is a family safety check system with two components:
- **`backend/`** — FastAPI (Python) REST API with PostgreSQL
- **`mobile/`** — React Native (Expo + TypeScript) mobile app

## Commands

### Backend

```bash
cd backend

# Setup (first time)
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env && createdb safeping

# Run server (auto-reload enabled by default)
python main.py                          # http://localhost:8000, docs at /docs

# Run background alert worker (separate terminal)
python -m app.workers.alert_worker

# Lint
flake8 app/

# Tests
pytest
```

### Mobile

```bash
cd mobile

# Setup (first time)
npm install && cp .env.example .env
# Set EXPO_PUBLIC_API_URL=http://<YOUR_IP>:8000/api/v1 in .env

# Run dev server
npx expo start
npx expo start --ios      # iOS simulator
npx expo start --android  # Android emulator

# Production build
eas build --platform ios

# Tests
npm test
```

## Architecture

### Backend

The app entry is `backend/app/__init__.py` (imported as `"app:app"` by uvicorn in `main.py`). Tables are auto-created on startup via `init_db()` in `backend/app/database/__init__.py`.

**Key layers:**
- `app/api/` — FastAPI routers: `users.py`, `families.py`, `status.py`, `alerts.py`. All schemas live in `api/schemas.py`.
- `app/models/` — SQLAlchemy ORM models: `User`, `Family`, `FamilyMember`, `StatusLog`, `Alert`.
- `app/services/` — `NotificationService` (FCM via HTTP), `AlertService`/`MockAlertService` (external alert API polling).
- `app/workers/alert_worker.py` — Async background worker that polls for alerts, deduplicates by `external_id`, stores them, and sends FCM notifications to all family members.
- `app/config.py` — `Settings` singleton loaded from `.env`. Key flags: `USE_MOCK_ALERTS` (default `true`) and `FCM_SERVER_KEY` (optional; notifications silently skip if unset).

**Database schema:** Users → FamilyMembers (join table) → Families. StatusLogs records each status event (`SAFE`, `NEED_HELP`, `NO_RESPONSE`). Alerts are separate from family structure.

**API base path:** `/api/v1/`

**Response format:** All endpoints return `{"success": bool, "data/key": ..., "message": str}`.

### Mobile

Entry: `App.tsx` → `AppNavigator` (React Navigation). Navigation structure:
- Root `Stack`: `Onboarding` → `Main` (onboarding gated by `showOnboarding` flag, currently hardcoded `false`)
- `Main` is a `BottomTabNavigator` with tabs: `Home`, `Family`, `Panic`, `Alerts`

**Services in `app/services/`:**
- `api.ts` — Axios client; base URL from `EXPO_PUBLIC_API_URL` env var. Exports namespaced objects: `userAPI`, `familyAPI`, `statusAPI`, `alertAPI`.
- `notificationService.ts`, `locationService.ts`, `storageService.ts` — Expo-based wrappers.

**Environment:** Mobile uses Expo's `EXPO_PUBLIC_` prefix for env vars. The backend URL must be a LAN IP (not `localhost`) when running on a physical device.

## Key Configuration

### Backend `.env`
```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/safeping
FCM_SERVER_KEY=                  # Optional; push notifications disabled without it
USE_MOCK_ALERTS=true             # Set false to use real Red Alert Israel API
ALERT_API_URL=https://...        # External alert source
ALERT_POLL_INTERVAL=30           # Seconds
```

### Mobile `.env`
```
EXPO_PUBLIC_API_URL=http://<IP>:8000/api/v1
```
