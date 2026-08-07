import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { api, AuthResponse, AuthUser, setAuthTokenProvider } from '@/src/api';

const TOKEN_KEY = 'lm_jwt';
const DEVICE_ID_KEY = 'lm_device_id';

// SecureStore is unavailable on web — fall back to AsyncStorage there.
async function tokenGet(): Promise<string | null> {
  if (Platform.OS === 'web') return AsyncStorage.getItem(TOKEN_KEY);
  return SecureStore.getItemAsync(TOKEN_KEY);
}
async function tokenSet(token: string) {
  if (Platform.OS === 'web') return AsyncStorage.setItem(TOKEN_KEY, token);
  return SecureStore.setItemAsync(TOKEN_KEY, token);
}
async function tokenClear() {
  if (Platform.OS === 'web') return AsyncStorage.removeItem(TOKEN_KEY);
  return SecureStore.deleteItemAsync(TOKEN_KEY);
}
async function getDeviceId(): Promise<string> {
  let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    await AsyncStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

type AuthCtx = {
  user: AuthUser | null;
  token: string | null;
  hydrated: boolean;
  signedIn: boolean;
  signInWithResponse: (res: AuthResponse, opts?: { remember?: boolean }) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  getDeviceId: () => Promise<string>;
};

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const tokenRef = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Inject Bearer header into api.ts
  useEffect(() => {
    setAuthTokenProvider(() => tokenRef.current);
    return () => setAuthTokenProvider(null);
  }, []);

  // Boot: load token → /me
  useEffect(() => {
    (async () => {
      try {
        const t = await tokenGet();
        if (t) {
          tokenRef.current = t;
          setToken(t);
          try {
            const me = await api.me();
            setUser(me.user);
          } catch {
            // invalid/expired — silently clear
            tokenRef.current = null;
            setToken(null);
            await tokenClear();
          }
        }
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  const signInWithResponse = useCallback(async (res: AuthResponse, opts?: { remember?: boolean }) => {
    tokenRef.current = res.token;
    setToken(res.token);
    setUser(res.user);
    // Remember me: persist token to SecureStore. Otherwise keep it in-memory
    // only (token disappears on cold-start / app quit).
    if (opts?.remember !== false) {
      await tokenSet(res.token);
    } else {
      await tokenClear();
    }
    // Retro-link this device's guest history to the user
    try {
      const did = await getDeviceId();
      await api.linkDevice({ device_id: did });
    } catch {
      // best-effort
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // logout is tolerant server-side; also ignore local network errors
    }
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    await tokenClear();
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api.me();
      setUser(me.user);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      token,
      hydrated,
      signedIn: !!user,
      signInWithResponse,
      signOut,
      refresh,
      getDeviceId,
    }),
    [user, token, hydrated, signInWithResponse, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
