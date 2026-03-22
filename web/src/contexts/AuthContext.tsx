// SafePing Web App - Auth Context
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../services/api';
import type { User } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  familyId: number | null;
  avatarUrl: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (phone: string) => Promise<void>;
  register: (name: string, phone: string) => Promise<void>;
  logout: () => void;
  setFamilyId: (id: number | null) => void;
  setAvatarUrl: (url: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [familyId, setFamilyIdState] = useState<number | null>(null);
  const [avatarUrl, setAvatarUrlState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('safeping_token');
    const savedUser = localStorage.getItem('safeping_user');
    const savedFamilyId = localStorage.getItem('safeping_family_id');
    const savedAvatar = localStorage.getItem('safeping_avatar_url');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    if (savedFamilyId) setFamilyIdState(parseInt(savedFamilyId));
    if (savedAvatar) setAvatarUrlState(savedAvatar);
    setIsLoading(false);
  }, []);

  // Load avatar from server on auth
  useEffect(() => {
    if (token && !avatarUrl) {
      api.getAvatar().then(data => {
        if (data.avatar_url) {
          setAvatarUrlState(data.avatar_url);
          localStorage.setItem('safeping_avatar_url', data.avatar_url);
        }
      }).catch(() => { /* ignore */ });
    }
  }, [token]);

  const login = async (phone: string) => {
    const response = await api.login(phone);
    if (response.success && response.access_token && response.user) {
      localStorage.setItem('safeping_token', response.access_token);
      localStorage.setItem('safeping_user', JSON.stringify(response.user));
      setToken(response.access_token);
      setUser(response.user);
      if (response.user.avatar_url) {
        setAvatarUrlState(response.user.avatar_url);
        localStorage.setItem('safeping_avatar_url', response.user.avatar_url);
      }
      // Load user's families
      try {
        const famData = await api.getUserFamilies(response.user.id);
        if (famData.families.length > 0) {
          const fid = famData.families[0].id;
          localStorage.setItem('safeping_family_id', String(fid));
          setFamilyIdState(fid);
        }
      } catch {
        // No family yet, that's ok
      }
    } else {
      throw new Error(response.message || 'Login failed');
    }
  };

  const register = async (name: string, phone: string) => {
    const response = await api.register(name, phone);
    if (response.success) {
      await login(phone);
    } else {
      throw new Error(response.message || 'Registration failed');
    }
  };

  const logout = () => {
    localStorage.removeItem('safeping_token');
    localStorage.removeItem('safeping_user');
    localStorage.removeItem('safeping_family_id');
    localStorage.removeItem('safeping_avatar_url');
    setToken(null);
    setUser(null);
    setFamilyIdState(null);
    setAvatarUrlState(null);
  };

  const setFamilyId = (id: number | null) => {
    if (id === null) {
      localStorage.removeItem('safeping_family_id');
    } else {
      localStorage.setItem('safeping_family_id', String(id));
    }
    setFamilyIdState(id);
  };

  const setAvatarUrl = (url: string | null) => {
    if (url) {
      localStorage.setItem('safeping_avatar_url', url);
    } else {
      localStorage.removeItem('safeping_avatar_url');
    }
    setAvatarUrlState(url);
  };

  return (
    <AuthContext.Provider value={{ user, token, familyId, avatarUrl, isAuthenticated: !!user && !!token, isLoading, login, register, logout, setFamilyId, setAvatarUrl }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
