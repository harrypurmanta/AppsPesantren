import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [waliSantris, setWaliSantris] = useState([]);
  const [selectedSantriId, setSelectedSantriId] = useState(() => {
    const saved = localStorage.getItem('sim_santri_active_child');
    return saved ? Number(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  const syncUserPayload = useCallback((payload) => {
    const usr = payload?.user || null;
    setUser(usr);
    const list = usr?.santris || payload?.santris || [];
    setWaliSantris(list);
    if (list.length > 0) {
      setSelectedSantriId((prev) => {
        const exists = list.some((s) => s.id === prev);
        const chosen = exists ? prev : list[0].id;
        localStorage.setItem('sim_santri_active_child', String(chosen));
        return chosen;
      });
    } else {
      setSelectedSantriId(null);
      localStorage.removeItem('sim_santri_active_child');
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch('/auth/me');
      syncUserPayload(data);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [syncUserPayload]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (identifier, password) => {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: { identifier, password },
    });
    setToken(data.token);
    syncUserPayload(data);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore network failure on logout
    } finally {
      setToken(null);
      setUser(null);
      setWaliSantris([]);
      localStorage.removeItem('sim_santri_active_child');
    }
  };

  const selectChild = (id) => {
    const numId = Number(id);
    setSelectedSantriId(numId);
    localStorage.setItem('sim_santri_active_child', String(numId));
  };

  const selectedSantri = waliSantris.find((s) => s.id === selectedSantriId) || waliSantris[0] || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        refreshProfile,
        waliSantris,
        selectedSantri,
        selectChild,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
