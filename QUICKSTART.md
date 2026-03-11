# SafePing - Quick Start Guide

## Getting Started in 5 Minutes

### Prerequisites Check
- [ ] Python 3.9+ installed
- [ ] Node.js 18+ installed
- [ ] PostgreSQL installed and running
- [ ] Expo CLI installed (`npm install -g expo-cli`)

### Step 1: Clone and Setup

```bash
# Navigate to the project
cd safeping
```

### Step 2: Start the Backend

```bash
# Go to backend directory
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Copy environment file
cp .env.example .env

# Create database
createdb safeping  # Or use your preferred method

# Start the server
python main.py
```

Backend is now running at: **http://localhost:8000**
API Docs at: **http://localhost:8000/docs**

### Step 3: Start the Mobile App

```bash
# Open new terminal, go to mobile directory
cd safeping/mobile

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Update .env with your local IP
# EXPO_PUBLIC_API_URL=http://YOUR_IP:8000/api/v1

# Start Expo
npx expo start
```

Scan the QR code with Expo Go app on your phone!

### Step 4: Test the API

```bash
# Register a user
curl -X POST http://localhost:8000/api/v1/users/register \
  -H "Content-Type: application/json" \
  -d '{"name": "Test User", "phone": "+1234567890"}'

# Create a family
curl -X POST http://localhost:8000/api/v1/families/create \
  -H "Content-Type: application/json" \
  -d '{"family_name": "Test Family", "admin_user_id": 1}'

# Check API docs
open http://localhost:8000/docs
```

### Step 5: (Optional) Start Alert Worker

```bash
# In another terminal
cd safeping/backend
source venv/bin/activate
python -m app.workers.alert_worker
```

## Troubleshooting

### Backend won't start
```bash
# Check PostgreSQL is running
pg_isready

# Check database exists
psql -l | grep safeping

# Check port 8000 is free
lsof -i :8000
```

### Mobile app can't connect
```bash
# Make sure devices are on same network
# Update EXPO_PUBLIC_API_URL with your computer's IP
# Find your IP:
# Mac/Linux: ipconfig getifaddr en0
# Windows: ipconfig
```

### Dependencies fail to install
```bash
# Clear npm cache
npm cache clean --force

# Remove node_modules and reinstall
rm -rf node_modules
npm install

# For Python:
pip install --upgrade pip
pip install -r requirements.txt
```

## Next Steps

1. **Configure Firebase** for push notifications
   - See README.md for Firebase setup

2. **Customize the app**
   - Add your app icon and splash screen
   - Update app.json with your bundle identifier

3. **Test on real device**
   - Install Expo Go from App Store / Play Store
   - Scan QR code from Expo terminal

4. **Deploy**
   - Backend: Deploy to Heroku, AWS, or similar
   - Mobile: Build with `eas build`

## Useful Commands

### Backend
```bash
# Run server with reload
python main.py

# Run tests
pytest

# Check code style
flake8 app/
```

### Mobile
```bash
# Start Expo
npx expo start

# Run on iOS simulator
npx expo start --ios

# Run on Android emulator
npx expo start --android

# Build for production
eas build --platform ios
```

## Support

- Check the full README.md for detailed documentation
- View API examples in docs/API_EXAMPLES.md
- Review architecture in docs/architecture.md

---

**Happy coding! 🚀**
