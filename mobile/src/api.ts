import Constants from 'expo-constants';

const raw =
  process.env.EXPO_PUBLIC_BACKEND_URL ||
  (Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL as string | undefined) ||
  '';

export const API_BASE = raw.replace(/\/+$/, '');

async function request<T>(path: string): Promise<T> {
  const url = `${API_BASE}/api${path}`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API ${res.status} ${res.statusText}: ${text || url}`);
  }
  return (await res.json()) as T;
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
  saveMoodLog: async (body: {
    device_id: string;
    mood: MoodKey;
    note: string;
    client_local_date: string;
  }) => {
    const res = await fetch(`${API_BASE}/api/mood-logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      throw new Error(`API ${res.status}: ${t}`);
    }
    return (await res.json()) as { ok: boolean; id: string; updated: boolean };
  },
  saveReaction: async (body: {
    device_id: string;
    date: string;
    item_type: DailyItemType;
    reaction: ReactionKind | null;
  }) => {
    const res = await fetch(`${API_BASE}/api/daily-content/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      throw new Error(`API ${res.status}: ${t}`);
    }
    return (await res.json()) as { ok: boolean; action: 'set' | 'cleared' };
  },
  saveGratitude: async (body: {
    device_id: string;
    text: string;
    client_local_date: string;
  }) => {
    const res = await fetch(`${API_BASE}/api/gratitude`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      throw new Error(`API ${res.status}: ${t}`);
    }
    return (await res.json()) as { ok: boolean; id: string; updated: boolean };
  },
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
  kindnessComplete: async (body: { device_id: string; date: string }) => {
    const res = await fetch(`${API_BASE}/api/self-care/kindness/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`API ${res.status}`);
    return (await res.json()) as { ok: boolean };
  },
  learningToday: (params?: { date?: string; tz_offset_minutes?: number }) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined)
      qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ date: string; title: string; body: string }>(`/self-care/learning${suffix}`);
  },
  learningRandom: () => request<{ title: string; body: string }>('/self-care/learning/random'),
};

export type GratitudeEntry = {
  id: string;
  device_id: string;
  text: string;
  client_local_date: string;
  created_at: string;
  updated_at: string;
};
