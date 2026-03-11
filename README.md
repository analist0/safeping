# SafePing 🛡️

**Family Safety Check System — v1.1.0 MVP**

SafePing allows families to instantly check if their members are safe during emergencies (rocket sirens, earthquakes, disasters). When an alert occurs, the system pings all family members — they respond with one tap: **I'm Safe** or **Need Help**.

## ✅ Current Features (v1.1.0)

- **JWT Auth** — phone-based login, no OTP, 30-day tokens
- **Family Invite Codes** — share a 6-char code to add members
- **One-Tap Status** — SAFE / NEED_HELP / NO_RESPONSE
- **Panic Button** — server-side 60s cooldown
- **Expo Push** — no Firebase key needed
- **SSE Real-time Stream** — `GET /stream/family/{id}`
- **Alert Expiry Cleanup** — background task, runs every 60s
- **Dynamic Onboarding** — skips if user already registered

## 📁 Project Structure

```
safeping/
├── backend/                 # FastAPI Backend
│   ├── app/
│   │   ├── api/            # API endpoints
│   │   ├── models/         # SQLAlchemy models
│   │   ├── services/       # Business logic services
│   │   ├── workers/        # Background workers
│   │   ├── database/       # Database configuration
│   │   └── config.py       # Configuration settings
│   ├── main.py             # Application entry point
│   ├── requirements.txt    # Python dependencies
│   └── .env.example        # Environment variables template
│
├── mobile/                  # React Native Mobile App
│   ├── app/
│   │   ├── screens/        # App screens
│   │   ├── components/     # Reusable components
│   │   ├── services/       # API & services
│   │   ├── navigation/     # Navigation config
│   │   └── assets/         # Images & resources
│   ├── App.tsx             # App entry point
│   ├── package.json        # Node dependencies
│   └── app.json            # Expo configuration
│
└── docs/                    # Documentation
    ├── PRD.md              # Product Requirements
    └── architecture.md     # System Architecture
```

## 🛠️ Tech Stack

### Backend
- **Framework**: FastAPI (Python)
- **Database**: PostgreSQL
- **ORM**: SQLAlchemy
- **Notifications**: Firebase Cloud Messaging
- **Alert Source**: Red Alert Israel API (or mock)

### Mobile
- **Framework**: React Native (Expo)
- **Language**: TypeScript
- **Navigation**: React Navigation
- **Animations**: Lottie
- **HTTP**: Axios

## 📋 Prerequisites

- Python 3.9+
- Node.js 18+
- PostgreSQL 13+
- Expo CLI (`npm install -g expo-cli`)
- Firebase project (for push notifications)

## 🔧 Installation

### Backend Setup

1. **Navigate to backend directory**:
   ```bash
   cd safeping/backend
   ```

2. **Create virtual environment**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables**:
   ```bash
   cp .env.example .env
   # Edit .env with your values
   ```

5. **Create PostgreSQL database**:
   ```bash
   createdb safeping
   # Or using psql:
   # CREATE DATABASE safeping;
   ```

6. **Run the backend server**:
   ```bash
   python main.py
   ```

   The API will be available at `http://localhost:8000`
   API docs at `http://localhost:8000/docs`

### Mobile App Setup

1. **Navigate to mobile directory**:
   ```bash
   cd safeping/mobile
   ```

2. **Install dependencies**:
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up environment variables**:
   ```bash
   cp .env.example .env
   # Edit .env with your backend URL
   ```

4. **Start Expo development server**:
   ```bash
   npx expo start
   ```

5. **Run on device**:
   - Scan QR code with Expo Go app (iOS/Android)
   - Or press `i` for iOS simulator, `a` for Android emulator

## 📱 Usage

### 1. Register a User

```bash
curl -X POST http://localhost:8000/api/v1/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "phone": "+1234567890",
    "device_token": "your-fcm-device-token"
  }'
```

### 2. Login → JWT

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890"}'
# Returns: {"access_token": "eyJ..."}
export TOKEN="eyJ..."
```

### 3. Create a Family

```bash
curl -X POST http://localhost:8000/api/v1/families/create \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"family_name": "Smith Family"}'
# Returns: {"family": {"invite_code": "ABC123", ...}}
```

### 4. Join a Family

```bash
curl -X POST http://localhost:8000/api/v1/families/join \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"invite_code": "ABC123"}'
```

### 5. Update Status

```bash
curl -X POST http://localhost:8000/api/v1/status/update \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"status": "SAFE"}'
```

### 6. Family Dashboard

```bash
curl http://localhost:8000/api/v1/status/family/1
```

### 7. Real-time Stream (SSE)

```bash
curl -N http://localhost:8000/api/v1/stream/family/1
# Streams JSON every 5s
```

### 8. Panic Button (60s cooldown)

```bash
curl -X POST http://localhost:8000/api/v1/status/panic \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"notes": "Emergency!"}'
```

## 🔔 Push Notifications

SafePing uses **Expo Push API** — no Firebase account needed.

Device tokens are stored during registration:
```bash
curl -X POST http://localhost:8000/api/v1/users/register \
  -H "Content-Type: application/json" \
  -d '{"name": "Alice", "phone": "+972...", "device_token": "ExponentPushToken[...]"}'
```

Notifications are sent automatically when:
- A new alert arrives
- Panic button is triggered

## 🏃 Running the Alert Worker

The alert worker polls for new alerts in the background:

```bash
cd safeping/backend
python -m app.workers.alert_worker
```

Or run with the main server for development:
```bash
# In one terminal - run the API server
python main.py

# In another terminal - run the alert worker
python -m app.workers.alert_worker
```

## 🧪 Testing

### Backend Tests

```bash
cd safeping/backend
pytest
```

### Mobile Tests

```bash
cd safeping/mobile
npm test
```

## 📊 API Documentation

Interactive API documentation is available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## 🔐 Security Notes

- Update `DATABASE_URL` with strong credentials in production
- Never commit `.env` files
- Use HTTPS in production
- Implement rate limiting for production
- Add phone number verification for user authentication

## 🚧 Future Enhancements

- [ ] SMS fallback for notifications
- [ ] Multiple family support
- [ ] Map view of family locations
- [ ] Check-in schedules
- [ ] Emergency services integration
- [ ] Multi-language support

## 📄 License

MIT License - See LICENSE file for details

## 👥 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 🆘 Support

For issues and questions:
- Create an issue on GitHub
- Check the documentation in `/docs`

---

**Built with ❤️ for family safety**
