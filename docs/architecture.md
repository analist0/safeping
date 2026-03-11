# SafePing - System Architecture

## System Overview

SafePing is a mobile-first application with a cloud-based backend that enables real-time family safety monitoring during emergency situations.

```
┌─────────────────────────────────────────────────────────────────┐
│                         SafePing System                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐      │
│  │   Mobile     │    │   Mobile     │    │   Mobile     │      │
│  │   App (1)    │    │   App (2)    │    │   App (N)    │      │
│  │  React Native│    │  React Native│    │  React Native│      │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘      │
│         │                   │                   │               │
│         └───────────────────┼───────────────────┘               │
│                             │                                   │
│                    ┌────────▼────────┐                          │
│                    │   Load Balancer │                          │
│                    └────────┬────────┘                          │
│                             │                                   │
│              ┌──────────────┼──────────────┐                   │
│              │              │              │                   │
│     ┌────────▼────┐  ┌──────▼──────┐  ┌───▼────────┐          │
│     │   FastAPI   │  │  FastAPI    │  │  FastAPI   │          │
│     │   Server 1  │  │  Server 2   │  │  Server N  │          │
│     └──────┬──────┘  └──────┬──────┘  └─────┬──────┘          │
│            │                │                │                 │
│            └────────────────┼────────────────┘                 │
│                             │                                   │
│         ┌───────────────────┼───────────────────┐              │
│         │                   │                   │              │
│  ┌──────▼──────┐    ┌───────▼───────┐   ┌──────▼──────┐       │
│  │ PostgreSQL  │    │  Redis Cache  │   │  File Store │       │
│  │  Database   │    │   (Optional)  │   │  (Optional) │       │
│  └─────────────┘    └───────────────┘   └─────────────┘       │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    External Services                      │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │  │
│  │  │ Firebase    │  │ Alert API   │  │ Location        │  │  │
│  │  │ Cloud Msg   │  │ (Red Alert) │  │ Services        │  │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Architecture Components

### 1. Mobile Application (React Native + Expo)

#### Screens
- **Home Screen**: User's current safety status
- **Alert Screen**: Emergency alerts list with details
- **Family Dashboard**: Real-time status of all family members
- **Panic Button**: Emergency help signal

#### Services
- **API Service**: Axios-based HTTP client for backend communication
- **Notification Service**: Expo Notifications for push notifications
- **Location Service**: Expo Location for GPS coordinates
- **Storage Service**: AsyncStorage for local data persistence

#### Navigation
- React Navigation with Bottom Tabs
- Stack navigation for modals and detail screens

### 2. Backend API (FastAPI)

#### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/users/register` | Register new user |
| GET | `/api/v1/users/{id}` | Get user details |
| PUT | `/api/v1/users/{id}/device-token` | Update FCM token |
| POST | `/api/v1/families/create` | Create family group |
| POST | `/api/v1/families/join` | Join existing family |
| GET | `/api/v1/families/{id}` | Get family details |
| POST | `/api/v1/status/update` | Update user status |
| GET | `/api/v1/status/family/{id}` | Get family dashboard |
| POST | `/api/v1/status/panic` | Trigger panic button |
| POST | `/api/v1/alerts/incoming` | Receive external alert |
| GET | `/api/v1/alerts` | List alerts |

#### Services
- **Notification Service**: FCM push notification delivery
- **Alert Service**: External alert API polling and parsing

#### Workers
- **Alert Worker**: Background polling for new alerts

### 3. Database (PostgreSQL)

#### Schema

```
┌─────────────────┐     ┌─────────────────┐
│     Users       │     │    Families     │
├─────────────────┤     ├─────────────────┤
│ id (PK)         │     │ id (PK)         │
│ name            │     │ family_name     │
│ phone (UNIQUE)  │     │ created_at      │
│ device_token    │     └────────┬────────┘
│ created_at      │              │
└────────┬────────┘              │
         │                       │
         │    ┌──────────────────┘
         │    │
         ▼    ▼
┌─────────────────┐
│  FamilyMembers  │
├─────────────────┤
│ id (PK)         │
│ user_id (FK)    │
│ family_id (FK)  │
│ role            │
│ joined_at       │
└─────────────────┘

┌─────────────────┐     ┌─────────────────┐
│   StatusLogs    │     │     Alerts      │
├─────────────────┤     ├─────────────────┤
│ id (PK)         │     │ id (PK)         │
│ user_id (FK)    │     │ location        │
│ status          │     │ latitude        │
│ location        │     │ longitude       │
│ latitude        │     │ title           │
│ longitude       │     │ description     │
│ notes           │     │ severity        │
│ timestamp       │     │ active          │
└─────────────────┘     │ source          │
                        │ external_id     │
                        │ timestamp       │
                        │ expires_at      │
                        └─────────────────┘
```

## Data Flow

### Emergency Alert Flow

```
1. External Alert API
         │
         ▼
2. Alert Worker (Polling)
         │
         ▼
3. Store Alert in Database
         │
         ▼
4. Get All Family Members
         │
         ▼
5. Send FCM Notifications
         │
         ▼
6. Mobile Apps Receive Alert
         │
         ▼
7. Users Respond (Safe/Help)
         │
         ▼
8. Status Updated in Database
         │
         ▼
9. Family Dashboard Updates
```

### Panic Button Flow

```
1. User Presses Panic Button
         │
         ▼
2. Get Current Location
         │
         ▼
3. Send NEED_HELP Status
         │
         ▼
4. Get User's Families
         │
         ▼
5. Send FCM to Family Members
         │
         ▼
6. Family Receives Alert
         │
         ▼
7. Dashboard Shows Emergency
```

## Security Considerations

### Data Protection
- All API communication over HTTPS
- Device tokens stored securely
- No sensitive data in local storage

### Authentication
- Phone number as unique identifier
- Device-based session management
- Token-based API authentication (future)

### Authorization
- Family member verification
- Role-based access control
- Admin privileges for family management

## Scalability

### Horizontal Scaling
- Stateless API servers
- Database connection pooling
- Load balancer distribution

### Performance Optimization
- Database indexing on frequently queried columns
- Caching for family status queries
- Batch notification sending

### Monitoring
- API response time tracking
- Error rate monitoring
- Database query performance

## Deployment Architecture

```
                    ┌─────────────────┐
                    │   CloudFlare    │
                    │   (DNS/CDN)     │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  Load Balancer  │
                    └────────┬────────┘
                             │
         ┌───────────────────┼───────────────────┐
         │                   │                   │
┌────────▼────────┐ ┌────────▼────────┐ ┌────────▼────────┐
│   App Server    │ │   App Server    │ │   App Server    │
│   (FastAPI)     │ │   (FastAPI)     │ │   (FastAPI)     │
└────────┬────────┘ └────────┬────────┘ └────────┬────────┘
         │                   │                   │
         └───────────────────┼───────────────────┘
                             │
                    ┌────────▼────────┐
                    │   PostgreSQL    │
                    │   (Primary)     │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │   PostgreSQL    │
                    │   (Replica)     │
                    └─────────────────┘
```

## Technology Stack Summary

| Component | Technology | Purpose |
|-----------|------------|---------|
| Mobile App | React Native + Expo | Cross-platform mobile development |
| Navigation | React Navigation | App navigation |
| Backend | FastAPI (Python) | REST API server |
| Database | PostgreSQL | Data persistence |
| ORM | SQLAlchemy | Database operations |
| Notifications | Firebase Cloud Messaging | Push notifications |
| Location | Expo Location | GPS services |
| Storage | AsyncStorage | Local data persistence |
| HTTP Client | Axios | API communication |

## API Response Format

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation completed successfully"
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message"
  }
}
```

---

*Document Version: 1.0*  
*Last Updated: 2024*
