import Constants from 'expo-constants';

const raw =
  process.env.EXPO_PUBLIC_BACKEND_URL ||
  (Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL as string | undefined) ||
  '';

export const API_BASE = raw.replace(/\/+$/, '');

let _tokenProvider: (() => string | null) | null = null;
export function setAuthTokenProvider(fn: (() => string | null) | null) {
  _tokenProvider = fn;
}
function authHeaders(): Record<string, string> {
  const t = _tokenProvider?.() ?? null;
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}/api${path}`;
  const res = await fetch(url, {
    ...init,
    headers: { ...(init?.headers ?? {}), ...authHeaders() },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API ${res.status}: ${text || url}`);
  }
  return (await res.json()) as T;
}

async function postJson<T>(path: string, body: unknown, extra?: RequestInit): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    ...extra,
    headers: { 'Content-Type': 'application/json', ...(extra?.headers ?? {}) },
    body: JSON.stringify(body),
  });
}

export type Vertical = {
  id: string;
  name: string;
  tone: string;
  emoji: string;
  order: number;
};

export type ModePricing = { chat: number; voice: number; video: number };

export type Service = {
  id: string;
  vertical_id: string;
  title: string;
  tagline?: string;
  about: string;
  bullets: string[];
  tone: string;
  pricing: Record<string, ModePricing>;
  order: number;
};

export type Therapist = {
  id: string;
  name: string;
  title: string;
  experience: string;
  languages: string[];
  specialities: string[];
  bio: string;
  emoji_avatar: string;
  tone: string;
  order: number;
};

export type MoodKey = 'happy' | 'calm' | 'okay' | 'overwhelmed' | 'anxious' | 'sad';

export type MoodLog = {
  id: string;
  device_id: string;
  mood: MoodKey;
  note: string;
  client_local_date: string;
  created_at: string;
  updated_at: string;
};

export type ReactionKind = 'thumbs_up' | 'heart' | 'clap' | 'excited';
export type DailyItemType = 'parenting_insight' | 'motivation' | 'affirmation';

export type DailyContent = {
  date: string;
  parenting_insight: string;
  motivation: string;
  affirmation: string;
};

export const api = {
  health: () => request<{ ok: boolean }>('/health'),
  verticals: () => request<Vertical[]>('/verticals'),
  services: (verticalId?: string) =>
    request<Service[]>(verticalId ? `/services?vertical=${encodeURIComponent(verticalId)}` : '/services'),
  service: (id: string) => request<Service>(`/services/${id}`),
  therapists: () => request<Therapist[]>('/therapists'),
  therapist: (id: string) => request<Therapist>(`/therapists/${id}`),
  dailyContent: (params?: { date?: string; tz_offset_minutes?: number }) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined)
      qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<DailyContent>(`/daily-content${suffix}`);
  },
  saveMoodLog: (body: {
    device_id: string;
    mood: MoodKey;
    note: string;
    client_local_date: string;
  }) => postJson<{ ok: boolean; id: string; updated: boolean }>(`/mood-logs`, body),
  saveReaction: (body: {
    device_id: string;
    date: string;
    item_type: DailyItemType;
    reaction: ReactionKind | null;
  }) => postJson<{ ok: boolean; action: 'set' | 'cleared' }>(`/daily-content/reactions`, body),
  saveGratitude: (body: { device_id: string; text: string; client_local_date: string }) =>
    postJson<{ ok: boolean; id: string; updated: boolean }>(`/gratitude`, body),
  listGratitude: (device_id: string, limit = 60) =>
    request<GratitudeEntry[]>(
      `/gratitude?device_id=${encodeURIComponent(device_id)}&limit=${limit}`,
    ),
  kindnessToday: (params?: { date?: string; tz_offset_minutes?: number }) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined)
      qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ date: string; prompt: string }>(`/self-care/kindness${suffix}`);
  },
  kindnessRandom: () => request<{ prompt: string }>('/self-care/kindness/random'),
  kindnessComplete: (body: { device_id: string; date: string }) =>
    postJson<{ ok: boolean }>(`/self-care/kindness/complete`, body),
  learningToday: (params?: { date?: string; tz_offset_minutes?: number }) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined)
      qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ date: string; title: string; body: string }>(`/self-care/learning${suffix}`);
  },
  learningRandom: () => request<{ title: string; body: string }>('/self-care/learning/random'),

  // ---------- Auth ----------
  emailSignup: (body: EmailSignupBody) =>
    postJson<AuthResponse & { is_new_user: boolean }>(`/auth/email/signup`, body),
  emailLogin: (body: { email: string; password: string }) =>
    postJson<AuthResponse>(`/auth/email/login`, body),
  phoneSendOtp: (body: { phone: string }) =>
    postJson<{ ok: boolean; dev_hint?: string }>(`/auth/phone/send-otp`, body),
  phoneVerifyOtp: (body: PhoneVerifyBody) =>
    postJson<AuthResponse & { is_new_user: boolean }>(`/auth/phone/verify-otp`, body),
  devGoogle: (body: DevGoogleBody) =>
    postJson<AuthResponse & { is_new_user: boolean }>(`/auth/dev/google`, body),
  me: () => request<{ user: AuthUser }>(`/auth/me`),
  patchMe: (
    body: Partial<
      Pick<AuthUser, 'first_name' | 'last_name' | 'city' | 'dob' | 'interest_area'>
    >,
  ) => postJson<{ user: AuthUser }>(`/auth/me`, body, { method: 'PATCH' } as any),
  logout: () => postJson<{ ok: boolean }>(`/auth/logout`, {}),
  linkDevice: (body: { device_id: string }) =>
    postJson<{ ok: boolean; migrated: Record<string, number> }>(`/auth/link-device`, body),
};

export type Role = 'client' | 'therapist';
export type InterestArea = 'parenting' | 'relationships' | 'personal_wellness';
export type AuthUser = {
  id: string;
  email: string | null;
  phone: string | null;
  google_sub: string | null;
  role: Role;
  first_name: string;
  last_name: string | null;
  city: string | null;
  dob: string | null;
  interest_area: InterestArea | null;
  therapist_id: string | null;
  created_at: string;
};
export type AuthResponse = { token: string; user: AuthUser };
export type EmailSignupBody = {
  email: string;
  password: string;
  first_name: string;
  last_name?: string;
  interest_area?: InterestArea;
  device_id?: string;
};
export type PhoneVerifyBody = {
  phone: string;
  code: string;
  first_name?: string;
  last_name?: string;
  interest_area?: InterestArea;
  device_id?: string;
};
export type DevGoogleBody = {
  email: string;
  first_name: string;
  last_name?: string;
  interest_area?: InterestArea;
  device_id?: string;
};

export type GratitudeEntry = {
  id: string;
  device_id: string;
  text: string;
  client_local_date: string;
  created_at: string;
  updated_at: string;
};
