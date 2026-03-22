// SafePing Web App - API Service
import axios from 'axios';
import type { AxiosInstance, AxiosError } from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export interface User {
  id: number;
  name: string;
  phone: string;
  created_at: string;
  device_token?: string;
  avatar_url?: string | null;
}

export interface FamilyMember {
  id: number;
  user_id: number;
  user_name: string;
  role: 'admin' | 'member';
  joined_at: string;
  current_status?: string;
  status_timestamp?: string;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface Family {
  id: number;
  family_name: string;
  invite_code?: string;
  created_at: string;
  members: FamilyMember[];
}

export type UserStatus = 'SAFE' | 'NEED_HELP' | 'NO_RESPONSE';

export interface StatusLog {
  id: number;
  user_id: number;
  status: UserStatus;
  location?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
  timestamp: string;
}

export interface FamilyStatusResponse {
  family_id: number;
  family_name: string;
  members: FamilyMember[];
  last_updated: string;
}

export interface PublicShelter {
  id: string;
  city: string;
  name?: string | null;
  address?: string | null;
  lat: number;
  lng: number;
  shelter_type?: string | null;
  capacity?: number | null;
  accessible?: boolean | null;
  status?: 'active' | 'stale' | 'closed' | 'unknown';
  confidence_score?: number;
  /** Distance in km — present when returned by the nearest_shelters RPC */
  distance_km?: number;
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

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: { 'Content-Type': 'application/json' },
    });

    this.client.interceptors.request.use((config) => {
      const token = localStorage.getItem('safeping_token');
      if (token) config.headers.Authorization = `Bearer ${token}`;
      return config;
    });

    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('safeping_token');
          localStorage.removeItem('safeping_user');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  async login(phone: string): Promise<{ success: boolean; access_token?: string; user?: User; message?: string }> {
    const response = await this.client.post('/auth/login', { phone });
    return response.data;
  }

  async register(name: string, phone: string, device_token?: string): Promise<{ success: boolean; user?: User; message?: string }> {
    const response = await this.client.post('/users/register', { name, phone, device_token });
    return response.data;
  }

  async getUserFamilies(userId: number): Promise<{ user_id: number; families: Family[] }> {
    const response = await this.client.get(`/users/${userId}/families`);
    return response.data;
  }

  async createFamily(familyName: string): Promise<{ success: boolean; family?: Family; message?: string }> {
    const response = await this.client.post('/families/create', { family_name: familyName });
    return response.data;
  }

  async joinFamily(inviteCode: string): Promise<{ success: boolean; family?: Family; message?: string }> {
    const response = await this.client.post('/families/join', { invite_code: inviteCode });
    return response.data;
  }

  async getFamily(familyId: number): Promise<Family> {
    const response = await this.client.get(`/families/${familyId}`);
    return response.data;
  }

  async updateStatus(status: string, location?: string, notes?: string, latitude?: number, longitude?: number): Promise<{ success: boolean; status_log?: StatusLog; message?: string }> {
    const response = await this.client.post('/status/update', { status, location, notes, latitude, longitude });
    return response.data;
  }

  async getFamilyStatus(familyId: number): Promise<FamilyStatusResponse> {
    const response = await this.client.get(`/status/family/${familyId}`);
    return response.data;
  }

  async triggerPanic(): Promise<{ success: boolean; message?: string; notifications_sent?: number }> {
    const response = await this.client.post('/status/panic');
    return response.data;
  }

  async getAlerts(activeOnly?: boolean): Promise<{ alerts: Alert[]; total: number; active_count: number }> {
    const params = activeOnly ? { active: true } : {};
    const response = await this.client.get('/alerts', { params });
    return response.data;
  }

  async getActiveAlertAreas(): Promise<{ areas: string[]; count: number; has_alerts: boolean }> {
    const response = await this.client.get('/alerts/areas');
    return response.data;
  }

  async reverseGeocode(lat: number, lon: number): Promise<string | null> {
    try {
      const response = await axios.get(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=he`,
        { headers: { 'User-Agent': 'SafePing/1.0' } }
      );
      const d = response.data;
      const addr = d.address || {};
      const road = addr.road || addr.pedestrian || addr.footway || addr.path;
      const num = addr.house_number;
      const city = addr.city || addr.town || addr.village || addr.suburb || addr.county;
      if (road && num && city) return `${road} ${num}, ${city}`;
      if (road && city) return `${road}, ${city}`;
      if (road) return road;
      return city || null;
    } catch {
      return null;
    }
  }

  async postLocation(latitude: number, longitude: number, location?: string): Promise<void> {
    await this.client.post('/location/ping', { latitude, longitude, location });
  }

  async getNearestShelters(lat: number, lng: number, limit = 5): Promise<PublicShelter[]> {
    try {
      const response = await this.client.get('/shelters/nearest', { params: { lat, lng, limit } });
      return response.data?.shelters ?? [];
    } catch {
      return [];
    }
  }

  async getMe(): Promise<User> {
    const response = await this.client.get('/users/me');
    return response.data;
  }

  async uploadAvatar(file: File): Promise<{ success: boolean; avatar_url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await this.client.post('/users/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async getAvatar(): Promise<{ avatar_url: string | null }> {
    const response = await this.client.get('/users/me/avatar');
    return response.data;
  }

  subscribeToSSE(familyId: number): EventSource {
    return new EventSource(`${API_BASE_URL}/stream/family/${familyId}`);
  }
}

export const api = new ApiClient();
export default api;
