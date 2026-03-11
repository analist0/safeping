# SafePing API - Example Requests

This file contains example API requests for testing the SafePing backend.

## Base URL
```
http://localhost:8000/api/v1
```

---

## User Endpoints

### Register a New User
```bash
curl -X POST http://localhost:8000/api/v1/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "phone": "+1234567890",
    "device_token": "ExponentPushToken[abcdefghijklmnopqrstuvwxyz123456]"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "user": {
    "id": 1,
    "name": "John Doe",
    "phone": "+1234567890",
    "created_at": "2024-01-15T10:30:00Z"
  },
  "message": "User registered successfully"
}
```

### Get User by ID
```bash
curl http://localhost:8000/api/v1/users/1
```

### Update Device Token
```bash
curl -X PUT "http://localhost:8000/api/v1/users/1/device-token?device_token=new-token-123"
```

### Get User's Families
```bash
curl http://localhost:8000/api/v1/users/1/families
```

---

## Family Endpoints

### Create a New Family
```bash
curl -X POST http://localhost:8000/api/v1/families/create \
  -H "Content-Type: application/json" \
  -d '{
    "family_name": "Smith Family",
    "admin_user_id": 1
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "family": {
    "id": 1,
    "family_name": "Smith Family",
    "created_at": "2024-01-15T10:35:00Z",
    "members": [
      {
        "id": 1,
        "user_id": 1,
        "user_name": "John Doe",
        "role": "admin",
        "joined_at": "2024-01-15T10:35:00Z",
        "current_status": null,
        "status_timestamp": null
      }
    ]
  },
  "message": "Family created successfully"
}
```

### Join an Existing Family
```bash
curl -X POST http://localhost:8000/api/v1/families/join \
  -H "Content-Type: application/json" \
  -d '{
    "family_id": 1,
    "user_id": 2,
    "role": "member"
  }'
```

### Get Family Details
```bash
curl http://localhost:8000/api/v1/families/1
```

### Get Family Members
```bash
curl http://localhost:8000/api/v1/families/1/members
```

### Remove a Member
```bash
curl -X POST "http://localhost:8000/api/v1/families/1/remove?user_id=2"
```

---

## Status Endpoints

### Update User Status (I'm Safe)
```bash
curl -X POST http://localhost:8000/api/v1/status/update \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "status": "SAFE",
    "latitude": 32.0853,
    "longitude": 34.7818,
    "location": "32.0853,34.7818",
    "notes": "At home, everyone is safe"
  }'
```

### Update User Status (Need Help)
```bash
curl -X POST http://localhost:8000/api/v1/status/update \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "status": "NEED_HELP",
    "latitude": 32.0853,
    "longitude": 34.7818,
    "location": "32.0853,34.7818",
    "notes": "Need assistance, injured"
  }'
```

### Get Family Status Dashboard
```bash
curl http://localhost:8000/api/v1/status/family/1
```

**Expected Response:**
```json
{
  "family_id": 1,
  "family_name": "Smith Family",
  "members": [
    {
      "id": 1,
      "user_id": 1,
      "user_name": "John Doe",
      "role": "admin",
      "joined_at": "2024-01-15T10:35:00Z",
      "current_status": "SAFE",
      "status_timestamp": "2024-01-15T11:00:00Z"
    },
    {
      "id": 2,
      "user_id": 2,
      "user_name": "Jane Doe",
      "role": "member",
      "joined_at": "2024-01-15T10:40:00Z",
      "current_status": "NO_RESPONSE",
      "status_timestamp": null
    }
  ],
  "last_updated": "2024-01-15T11:00:00Z"
}
```

### Trigger Panic Button
```bash
curl -X POST http://localhost:8000/api/v1/status/panic \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "latitude": 32.0853,
    "longitude": 34.7818,
    "location": "32.0853,34.7818",
    "notes": "EMERGENCY - Need immediate help!"
  }'
```

### Get User Status History
```bash
curl "http://localhost:8000/api/v1/status/user/1/history?limit=10"
```

---

## Alert Endpoints

### Receive Incoming Alert
```bash
curl -X POST http://localhost:8000/api/v1/alerts/incoming \
  -H "Content-Type: application/json" \
  -d '{
    "location": "Tel Aviv",
    "latitude": 32.0853,
    "longitude": 34.7818,
    "title": "Rocket Alert",
    "description": "Rocket alert detected in Tel Aviv area. Seek shelter immediately.",
    "severity": "high",
    "source": "red_alert_israel",
    "external_id": "alert-12345"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "alert": {
    "id": 1,
    "location": "Tel Aviv",
    "latitude": 32.0853,
    "longitude": 34.7818,
    "title": "Rocket Alert",
    "description": "Rocket alert detected in Tel Aviv area. Seek shelter immediately.",
    "severity": "high",
    "active": true,
    "source": "red_alert_israel",
    "timestamp": "2024-01-15T11:30:00Z",
    "expires_at": "2024-01-15T11:45:00Z"
  },
  "notifications_sent": 5,
  "message": "Alert received and 5 notifications sent"
}
```

### Get All Active Alerts
```bash
curl "http://localhost:8000/api/v1/alerts?active_only=true&limit=50"
```

### Get Specific Alert
```bash
curl http://localhost:8000/api/v1/alerts/1
```

### Get Active Alert Count
```bash
curl http://localhost:8000/api/v1/alerts/active/count
```

### Deactivate an Alert
```bash
curl -X POST http://localhost:8000/api/v1/alerts/1/deactivate
```

---

## Health Check Endpoints

### Root Endpoint
```bash
curl http://localhost:8000/
```

### Health Check
```bash
curl http://localhost:8000/health
```

### API Info
```bash
curl http://localhost:8000/api/v1
```

---

## Complete Flow Example

### Step 1: Register Two Users
```bash
# Register John (Admin)
curl -X POST http://localhost:8000/api/v1/users/register \
  -H "Content-Type: application/json" \
  -d '{"name": "John Doe", "phone": "+1234567890", "device_token": "token1"}'

# Register Jane (Member)
curl -X POST http://localhost:8000/api/v1/users/register \
  -H "Content-Type: application/json" \
  -d '{"name": "Jane Doe", "phone": "+1234567891", "device_token": "token2"}'
```

### Step 2: Create Family
```bash
curl -X POST http://localhost:8000/api/v1/families/create \
  -H "Content-Type: application/json" \
  -d '{"family_name": "Doe Family", "admin_user_id": 1}'
```

### Step 3: Jane Joins Family
```bash
curl -X POST http://localhost:8000/api/v1/families/join \
  -H "Content-Type: application/json" \
  -d '{"family_id": 1, "user_id": 2, "role": "member"}'
```

### Step 4: John Updates Status to SAFE
```bash
curl -X POST http://localhost:8000/api/v1/status/update \
  -H "Content-Type: application/json" \
  -d '{"user_id": 1, "status": "SAFE"}'
```

### Step 5: Check Family Dashboard
```bash
curl http://localhost:8000/api/v1/status/family/1
```

### Step 6: Simulate Emergency Alert
```bash
curl -X POST http://localhost:8000/api/v1/alerts/incoming \
  -H "Content-Type: application/json" \
  -d '{"location": "Jerusalem", "title": "Security Alert", "severity": "medium"}'
```

### Step 7: Jane Responds with NEED_HELP
```bash
curl -X POST http://localhost:8000/api/v1/status/update \
  -H "Content-Type: application/json" \
  -d '{"user_id": 2, "status": "NEED_HELP", "notes": "Need assistance"}'
```

### Step 8: Check Updated Dashboard
```bash
curl http://localhost:8000/api/v1/status/family/1
```

---

## Error Responses

### User Not Found
```json
{
  "detail": "User not found"
}
```

### Already Registered
```json
{
  "detail": "User with this phone number already exists"
}
```

### Family Not Found
```json
{
  "detail": "Family not found"
}
```

### Already a Member
```json
{
  "detail": "User is already a member of this family"
}
```

---

## Testing with Postman

Import these requests into Postman:
1. Create a new collection called "SafePing API"
2. Set base URL variable: `{{baseUrl}} = http://localhost:8000/api/v1`
3. Add requests as shown above
4. Use environment variables for user IDs and family IDs

## Testing with Python

```python
import requests

BASE_URL = "http://localhost:8000/api/v1"

# Register user
response = requests.post(f"{BASE_URL}/users/register", json={
    "name": "Test User",
    "phone": "+1234567890",
    "device_token": "test-token"
})
print(response.json())

# Create family
response = requests.post(f"{BASE_URL}/families/create", json={
    "family_name": "Test Family",
    "admin_user_id": 1
})
print(response.json())

# Update status
response = requests.post(f"{BASE_URL}/status/update", json={
    "user_id": 1,
    "status": "SAFE"
})
print(response.json())

# Get family status
response = requests.get(f"{BASE_URL}/status/family/1")
print(response.json())
```
