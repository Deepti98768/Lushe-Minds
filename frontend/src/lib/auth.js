import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setAuthTokenProvider } from './api';

const TOKEN_KEY = 'lm_jwt';
const DEVICE_ID_KEY = 'lm_device_id';

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const tokenRef = useRef(null);
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setAuthTokenProvider(() => tokenRef.current);
    return () => setAuthTokenProvider(null);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const t = localStorage.getItem(TOKEN_KEY);
        if (t) {
          tokenRef.current = t;
          setToken(t);
          try {
            const me = await api.me();
            setUser(me.user);
          } catch {
            tokenRef.current = null;
            setToken(null);
            localStorage.removeItem(TOKEN_KEY);
          }
        }
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  const signInWithResponse = useCallback(async (res) => {
    tokenRef.current = res.token;
    setToken(res.token);
    setUser(res.user);
    localStorage.setItem(TOKEN_KEY, res.token);
    try {
      const did = getDeviceId();
      await api.linkDevice({ device_id: did });
    } catch {}
  }, []);

  const signOut = useCallback(async () => {
    try { await api.logout(); } catch {}
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_KEY);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api.me();
      setUser(me.user);
    } catch {}
  }, []);

  const value = useMemo(() => ({
    user,
    token,
    hydrated,
    signedIn: !!user,
    signInWithResponse,
    signOut,
    refresh,
    getDeviceId,
  }), [user, token, hydrated, signInWithResponse, signOut, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
