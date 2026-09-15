import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setToken, getToken } from './api';

const TOKEN_KEY = 'lm_jwt';
const DEVICE_ID_KEY = 'lm_device_id';

function tokenGet() { return localStorage.getItem(TOKEN_KEY); }
function tokenSet(t) { localStorage.setItem(TOKEN_KEY, t); }
function tokenClear() { localStorage.removeItem(TOKEN_KEY); }

export function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) { id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`; localStorage.setItem(DEVICE_ID_KEY, id); }
  return id;
}

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, _setToken] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const tokenRef = useRef(null);

  useEffect(() => {
    // Handle Google OAuth redirect return
    const url = new URL(window.location.href);
    const sessionId = url.searchParams.get('session_id');
    if (sessionId) {
      url.searchParams.delete('session_id');
      window.history.replaceState({}, '', url.pathname);
      api.googleSessionExchange(sessionId, getDeviceId())
        .then(res => { tokenRef.current = res.token; setToken(res.token); _setToken(res.token); setUser(res.user); tokenSet(res.token); })
        .catch(() => {})
        .finally(() => setHydrated(true));
      return;
    }

    const t = tokenGet();
    if (t) {
      tokenRef.current = t;
      setToken(t);
      _setToken(t);
      api.me().then(r => setUser(r.user)).catch(() => { setToken(null); tokenClear(); }).finally(() => setHydrated(true));
    } else {
      setHydrated(true);
    }
  }, []);

  const signInWithResponse = useCallback(async (res, opts) => {
    tokenRef.current = res.token;
    setToken(res.token);
    _setToken(res.token);
    setUser(res.user);
    if (opts?.remember !== false) tokenSet(res.token); else tokenClear();
    try { await api.linkDevice({ device_id: getDeviceId() }); } catch {}
  }, []);

  const signOut = useCallback(async () => {
    try { await api.logout(); } catch {}
    tokenRef.current = null;
    setToken(null);
    _setToken(null);
    setUser(null);
    tokenClear();
  }, []);

  const refresh = useCallback(async () => {
    try { const r = await api.me(); setUser(r.user); } catch {}
  }, []);

  const value = useMemo(() => ({
    user, token, hydrated, signedIn: !!user,
    signInWithResponse, signOut, refresh, getDeviceId,
    isAdmin: (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com',
  }), [user, token, hydrated, signInWithResponse, signOut, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be inside <AuthProvider>');
  return ctx;
}
