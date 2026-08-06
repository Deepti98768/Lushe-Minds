import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setAuthTokenProvider } from './api';

const TOKEN_KEY = 'lm_jwt';
const STORAGE_PREF_KEY = 'lm_remember';
const DEVICE_ID_KEY = 'lm_device_id';

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

function readToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

function writeToken(token, remember) {
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(STORAGE_PREF_KEY, '1');
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(STORAGE_PREF_KEY);
  }
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(STORAGE_PREF_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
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
        const t = readToken();
        if (t) {
          tokenRef.current = t;
          setToken(t);
          try {
            const me = await api.me();
            setUser(me.user);
          } catch {
            tokenRef.current = null;
            setToken(null);
            clearToken();
          }
        }
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  const signInWithResponse = useCallback(async (res, remember = true) => {
    tokenRef.current = res.token;
    setToken(res.token);
    setUser(res.user);
    writeToken(res.token, remember);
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
    clearToken();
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
