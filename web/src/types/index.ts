// SafePing Web App - Type Definitions

export interface User {
  id: number;
  name: string;
  phone: string;
  created_at: string;
  device_token?: string;
}

export interface Family {
  id: number;
  family_name: string;
  invite_code: string;
  created_at: string;
  members?: FamilyMember[];
}

export interface FamilyMember {
  id: number;
  user_id: number;
  family_id: number;
  role: 'admin' | 'member';
  joined_at: string;
  user?: User;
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
  user?: User;
}

export interface Alert {
  id: number;
  location: string;
  latitude?: number;
  longitude?: number;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  active: boolean;
  source: string;
  external_id?: string;
  timestamp: string;
  expires_at?: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  message?: string;
}
