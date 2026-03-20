/**
 * API Service for SafePing Mobile App
 * All authenticated requests include JWT via Authorization header.
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import { getAuthToken } from './storageService';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request if available
api.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('[API] Request error:', error);
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    console.error('[API] Response error:', error.message);
    return Promise.reject(error);
  }
);

// ============== Types ==============

export interface User {
  id: number;
  name: string;
  phone: string;
  created_at: string;
}

export interface UserRegisterRequest {
  name: string;
  phone: string;
  device_token?: string;
}

export interface Family {
  id: number;
  family_name: string;
  invite_code?: string;
  created_at: string;
  members: FamilyMember[];
}

export interface FamilyMember {
  id: number;
  user_id: number;
  user_name: string;
  role: string;
  joined_at: string;
  current_status?: string;
  status_timestamp?: string;
}

export interface StatusUpdateRequest {
  status: 'SAFE' | 'NEED_HELP' | 'NO_RESPONSE';
  location?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export interface StatusLog {
  id: number;
  user_id: number;
  status: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
  timestamp: string;
}

export interface Alert {
  id: number;
  location: string;
  latitude?: number;
  longitude?: number;
  title?: string;
  description?: string;
  severity: string;
  active: boolean;
  source: string;
  timestamp: string;
  expires_at?: string;
}

export interface PanicRequest {
  location?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export interface AuthLoginRequest {
  phone: string;
  device_token?: string;
}

export interface AuthLoginResponse {
  success: boolean;
  access_token: string;
  token_type: string;
  user: User;
  message: string;
}

// ============== Auth Endpoints ==============

export const authAPI = {
  /**
   * Login with phone number — returns JWT.
   * Must register via userAPI.register first.
   */
  login: async (data: AuthLoginRequest): Promise<AuthLoginResponse> => {
    const response = await api.post('/auth/login', data);
    return response.data;
  },
};

// ============== User Endpoints ==============

export const userAPI = {
  register: async (data: UserRegisterRequest): Promise<{ success: boolean; user: User; message: string }> => {
    const response = await api.post('/users/register', data);
    return response.data;
  },

  getUser: async (userId: number): Promise<User> => {
    const response = await api.get(`/users/${userId}`);
    return response.data;
  },

  updateDeviceToken: async (userId: number, deviceToken: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.put(`/users/${userId}/device-token?device_token=${encodeURIComponent(deviceToken)}`);
    return response.data;
  },

  getUserFamilies: async (userId: number): Promise<{ user_id: number; families: { id: number; family_name: string; role: string; joined_at: string }[] }> => {
    const response = await api.get(`/users/${userId}/families`);
    return response.data;
  },
};

// ============== Family Endpoints ==============

export const familyAPI = {
  /**
   * Create family — JWT required. Returns invite_code for sharing.
   */
  create: async (familyName: string): Promise<{ success: boolean; family: Family; message: string }> => {
    const response = await api.post('/families/create', { family_name: familyName });
    return response.data;
  },

  /**
   * Join family via invite code — JWT required.
   */
  joinByCode: async (inviteCode: string): Promise<{ success: boolean; family: Family; message: string }> => {
    const response = await api.post('/families/join', { invite_code: inviteCode.toUpperCase() });
    return response.data;
  },

  getFamily: async (familyId: number): Promise<Family> => {
    const response = await api.get(`/families/${familyId}`);
    return response.data;
  },

  getMembers: async (familyId: number): Promise<{ family_id: number; members: FamilyMember[] }> => {
    const response = await api.get(`/families/${familyId}/members`);
    return response.data;
  },

  removeMember: async (familyId: number, userId: number): Promise<{ success: boolean; message: string }> => {
    const response = await api.post(`/families/${familyId}/remove?user_id=${userId}`);
    return response.data;
  },
};

// ============== Status Endpoints ==============

export const statusAPI = {
  /**
   * Update status — JWT required. No user_id in body.
   */
  update: async (data: StatusUpdateRequest): Promise<{ success: boolean; status_log: StatusLog; message: string }> => {
    const response = await api.post('/status/update', data);
    return response.data;
  },

  getFamilyStatus: async (familyId: number): Promise<{ family_id: number; family_name: string; members: FamilyMember[]; last_updated: string }> => {
    const response = await api.get(`/status/family/${familyId}`);
    return response.data;
  },

  /**
   * Panic — JWT required. No user_id in body.
   */
  triggerPanic: async (data: PanicRequest): Promise<{ success: boolean; message: string; notifications_sent: number; family_notified: number[] }> => {
    const response = await api.post('/status/panic', data);
    return response.data;
  },

  getHistory: async (userId: number, limit: number = 10): Promise<{ user_id: number; history: StatusLog[] }> => {
    const response = await api.get(`/status/user/${userId}/history?limit=${limit}`);
    return response.data;
  },
};

// ============== Alert Endpoints ==============

export const alertAPI = {
  getAlerts: async (activeOnly: boolean = true, limit: number = 50): Promise<{ alerts: Alert[]; total: number; active_count: number }> => {
    const response = await api.get(`/alerts?active_only=${activeOnly}&limit=${limit}`);
    return response.data;
  },

  getAlert: async (alertId: number): Promise<Alert> => {
    const response = await api.get(`/alerts/${alertId}`);
    return response.data;
  },

  getActiveCount: async (): Promise<{ active_alerts: number }> => {
    const response = await api.get('/alerts/active/count');
    return response.data;
  },
};

// ============== Check-in Event Types ==============

export type CheckInStatus = 'PRESENT' | 'ABSENT' | 'LATE';

export interface CheckInResponse {
  user_id: number;
  user_name: string;
  status: CheckInStatus;
  notes?: string;
  timestamp: string;
}

export interface Event {
  id: number;
  family_id: number;
  title: string;
  description?: string;
  starts_at?: string;
  ends_at?: string;
  active: boolean;
  created_at: string;
  created_by_name?: string;
  responses: CheckInResponse[];
  total_members: number;
  checked_in_count: number;
  completion_percent: number;
}

export interface EventCreateRequest {
  title: string;
  description?: string;
  starts_at?: string;
  ends_at?: string;
}

export interface CheckInRequest {
  status: CheckInStatus;
  notes?: string;
}

// ============== Events Endpoints ==============

export const eventsAPI = {
  /**
   * Create a new check-in event for the user's family — JWT required.
   */
  create: async (data: EventCreateRequest): Promise<Event> => {
    const response = await api.post('/events/create', data);
    return response.data;
  },

  /**
   * List all events for a family (active only by default).
   */
  listForFamily: async (familyId: number, activeOnly = true): Promise<{ events: Event[]; total: number }> => {
    const response = await api.get(`/events/family/${familyId}?active_only=${activeOnly}`);
    return response.data;
  },

  /**
   * Get a single event with all check-in responses.
   */
  getEvent: async (eventId: number): Promise<Event> => {
    const response = await api.get(`/events/${eventId}`);
    return response.data;
  },

  /**
   * Check in to an event — JWT required.
   */
  checkIn: async (eventId: number, data: CheckInRequest): Promise<Event> => {
    const response = await api.post(`/events/${eventId}/checkin`, data);
    return response.data;
  },

  /**
   * Close an event (creator or admin only) — JWT required.
   */
  close: async (eventId: number): Promise<{ success: boolean; message: string }> => {
    const response = await api.post(`/events/${eventId}/close`);
    return response.data;
  },
};

export default api;
