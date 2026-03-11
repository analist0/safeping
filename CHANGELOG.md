# SafePing Changelog

---

## v1.1.0 — MVP Hardened (2026-03-11)

### Backend

**Auth**
- Added `POST /api/v1/auth/login` — phone-based login returns JWT (30-day expiry)
- Added `app/api/auth.py` with `create_access_token()` helper
- Added `app/api/dependencies.py` with `get_current_user()` JWT dependency
- Protected endpoints: `/status/update`, `/status/panic`, `/families/create`, `/families/join`
- User identity now comes from JWT token, not request body

**Families**
- `invite_code` field added to `Family` model (6-char alphanumeric, unique)
- Auto-generated on family creation
- `POST /families/join` now accepts `{"invite_code": "ABC123"}` instead of `family_id`
- Auto-migration adds `invite_code` column on startup for existing SQLite DBs
- Legacy families get invite codes auto-generated on next GET request

**Notifications**
- Replaced Firebase Cloud Messaging (FCM) with Expo Push API
- No server key required — works out of the box
- `notification_service.py` fully rewritten with same public interface

**Workers**
- Added `app/workers/cleanup_worker.py` — deactivates expired alerts every 60s
- Worker started as asyncio background task on server startup
- Alert worker (`alert_worker.py`) kept intact

**Realtime**
- Added `GET /api/v1/stream/family/{id}` — Server-Sent Events stream, updates every 5s
- SSE heartbeat comment every 15s to prevent proxy/load-balancer disconnects

**Performance**
- Fixed N+1 query in family dashboard and status endpoints
- Now uses single subquery to fetch latest status per member

**Safety**
- Server-side panic cooldown: HTTP 429 if user triggers panic within 60s of last trigger
- Fixed `datetime.utcnow()` deprecation — replaced with `datetime.now(timezone.utc)`

**Config**
- Added `JWT_SECRET_KEY`, `JWT_EXPIRE_HOURS` to config and `.env.example`
- Removed FCM dependency, added `python-jose[cryptography]`, `passlib[bcrypt]`

### Mobile

**Onboarding**
- `AppNavigator.tsx` — `showOnboarding` is now dynamic (reads AsyncStorage on startup)
- Shows loading spinner while checking auth state
- `OnboardingScreen.tsx` — added "Join with Invite Code" step with 6-char input
- After registration: automatically calls `/auth/login` and stores JWT

**API**
- `api.ts` — axios interceptor automatically attaches `Authorization: Bearer <token>`
- `authAPI.login(phone, device_token?)` added
- `familyAPI.create()` no longer requires `admin_user_id`
- `familyAPI.joinByCode(inviteCode)` replaces `familyAPI.join()`
- `statusAPI.update()` and `statusAPI.triggerPanic()` no longer send `user_id` in body

**Storage**
- `storageService.ts` — added `storeAuthToken()`, `getAuthToken()`, `clearAuthToken()`
- Added `setUserId()`, `setOnboardingComplete(bool)`

**Screens**
- `HomeScreen.tsx` — removed `user_id` from status update request
- `PanicButtonScreen.tsx` — removed `user_id` from panic request

---

## v1.0.0 — Initial Prototype

- FastAPI backend with SQLite
- User registration, family creation/join (by ID)
- Status updates (SAFE / NEED_HELP / NO_RESPONSE)
- Panic button
- Alert ingestion and listing
- Alert worker (mock mode)
- FCM push notifications (optional)
- React Native mobile app with 4 screens: Home, Family, Panic, Alerts
- Onboarding screen (hardcoded off)
