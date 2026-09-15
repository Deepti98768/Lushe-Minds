import Constants from 'expo-constants';

const raw =
  process.env.EXPO_PUBLIC_BACKEND_URL ||
  (Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL as string | undefined) ||
  ((Constants.expoConfig?.extra as any)?.backendUrl as string | undefined) ||
  '';

if (!raw) {
  // Hard-fail loudly rather than silently talking to some default host,
  // that behaviour caused hours of "stale APK" debugging in the past.
  // eslint-disable-next-line no-console
  console.error(
    '[LUSHE MINDS] EXPO_PUBLIC_BACKEND_URL is missing. Check .env / eas.json / app.json.extra.'
  );
  throw new Error(
    'LUSHE MINDS is misconfigured (missing backend URL). Please reinstall the app.'
  );
}

export const API_BASE = raw.replace(/\/+$/, '');
/**
 * Last 3 characters of the resolved backend host, used by the on-screen
 * debug footer so users/testers can tell at a glance which environment
 * the installed APK is talking to.
 *
 *   preview.emergentagent.com → "com"
 *   mindful-india-5.emergent.host → "ost"
 */
export const API_HOST_TAIL: string = (() => {
  try {
    const host = API_BASE.replace(/^https?:\/\//, '').split('/')[0] || '';
    return host.slice(-3);
  } catch {
    return '???';
  }
})();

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

async function patchJson<T>(path: string, body: unknown, extra?: RequestInit): Promise<T> {
  return request<T>(path, {
    method: 'PATCH',
    ...extra,
    headers: { 'Content-Type': 'application/json', ...(extra?.headers ?? {}) },
    body: JSON.stringify(body),
  });
}

async function deleteJson<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'DELETE' });
}

async function postFormData<T>(path: string, formData: FormData): Promise<T> {
  // Do NOT set Content-Type, fetch/undici must inject its own boundary.
  return request<T>(path, {
    method: 'POST',
    body: formData as any,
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
  photo_url?: string | null;
  tone: string;
  order: number;
  is_active?: boolean;
  rating_summary?: { avg_stars: number; count: number };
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
  moodWeekly: (device_id: string) => {
    const qs = new URLSearchParams({
      device_id,
      tz_offset_minutes: String(new Date().getTimezoneOffset()),
    });
    return request<{ days: { date: string; mood: MoodKey | null; score: number | null }[]; entries_count: number }>(
      `/mood-logs/weekly?${qs.toString()}`,
    );
  },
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

  connectionCardToday: (params?: { date?: string; tz_offset_minutes?: number }) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined)
      qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ date: string; prompt: string }>(`/parents-corner/daily-card${suffix}`);
  },
  connectionCardRandom: () => request<{ prompt: string }>('/parents-corner/daily-card/random'),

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

  // ---------- Bookings ----------
  availability: (therapistId: string, dateYMD: string, durationMin: number) =>
    request<AvailabilityResponse>(
      `/therapists/${therapistId}/availability?date=${encodeURIComponent(dateYMD)}&duration_min=${durationMin}`,
    ),
  createBooking: (body: CreateBookingBody) =>
    postJson<CreateBookingResponse>(`/bookings`, body),
  verifyPayment: (bookingId: string, body: VerifyPaymentBody) =>
    postJson<{ booking: Booking }>(`/bookings/${bookingId}/verify-payment`, body),
  listBookings: (params?: { role_view?: 'client' | 'therapist'; tab?: 'upcoming' | 'past' | 'cancelled' }) => {
    const qs = new URLSearchParams();
    if (params?.role_view) qs.set('role_view', params.role_view);
    if (params?.tab) qs.set('tab', params.tab);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ bookings: Booking[] }>(`/bookings${suffix}`);
  },
  getBooking: (id: string) => request<{ booking: Booking }>(`/bookings/${id}`),
  nextUpcoming: () => request<{ booking: Booking | null }>(`/bookings/upcoming/next`),
  cancelBooking: (id: string, reason?: string, by_therapist?: boolean) =>
    postJson<{ booking: Booking }>(`/bookings/${id}/cancel`, {
      reason: reason ?? null,
      by_therapist: !!by_therapist,
    }),
  rescheduleBooking: (id: string, newIso: string) =>
    postJson<{ booking: Booking }>(`/bookings/${id}/reschedule`, {
      new_scheduled_at_iso: newIso,
    }),

  // ---------- Subscription (LM PLUS) ----------
  subscriptionMe: () => request<{ subscription: Subscription }>(`/subscription/me`),
  subscriptionCreateOrder: () =>
    postJson<{ razorpay: RazorpayCheckout }>(`/subscription/create-order`, {}),
  subscriptionVerify: (body: VerifyPaymentBody) =>
    postJson<{ subscription: Subscription }>(`/subscription/verify-payment`, body),

  // ---------- Store ----------
  storeProducts: (activeOnly = true, categoryId?: string) => {
    const params = new URLSearchParams({ active_only: activeOnly ? 'true' : 'false' });
    if (categoryId) params.set('category_id', categoryId);
    return request<{ products: StoreProduct[] }>(`/store/products?${params.toString()}`);
  },
  storeProduct: (id: string) => request<{ product: StoreProduct }>(`/store/products/${id}`),
  storeCreateOrder: (productId: string) =>
    postJson<{ order: StoreOrder; razorpay: RazorpayCheckout }>(`/store/orders`, { product_id: productId }),
  storeVerifyOrder: (orderId: string, body: VerifyPaymentBody) =>
    postJson<{ order: StoreOrder }>(`/store/orders/${orderId}/verify-payment`, body),
  storeMyOrders: () => request<{ orders: StoreOrder[] }>(`/store/orders/mine`),
  storeAdminList: (activeOnly = false) =>
    request<{ products: StoreProduct[] }>(`/store/products?active_only=${activeOnly ? 'true' : 'false'}`),
  storeAdminCreate: (payload: StoreProductInput) =>
    postJson<{ product: StoreProduct }>(`/store/admin/products`, payload),
  storeAdminUpdate: (id: string, payload: Partial<StoreProductInput>) =>
    patchJson<{ product: StoreProduct }>(`/store/admin/products/${id}`, payload),
  storeAdminDelete: (id: string) =>
    deleteJson<{ ok: boolean }>(`/store/admin/products/${id}`),
  storeAdminUploadImage: (formData: FormData) =>
    postFormData<{ image_url: string }>(`/store/admin/upload`, formData),
  storeAdminUploadFile: (formData: FormData) =>
    postFormData<{ url: string; file_type: 'audio' | 'video' | 'pdf' | 'image'; size: number; filename: string }>(
      `/store/admin/upload-file`,
      formData,
    ),
  storeAdminOrders: () => request<{ orders: StoreOrder[] }>(`/store/admin/orders`),

  // ---------- Forgot Password ----------
  forgotPasswordRequest: (email: string) =>
    postJson<{ ok: boolean; message: string; dev_otp?: string; dev_message?: string }>(
      `/auth/forgot-password/request`,
      { email },
    ),
  forgotPasswordVerify: (email: string, otp: string) =>
    postJson<{ ok: boolean; reset_token: string; expires_in_min: number }>(
      `/auth/forgot-password/verify`,
      { email, otp },
    ),
  forgotPasswordReset: (reset_token: string, new_password: string) =>
    postJson<{ ok: boolean; message: string }>(`/auth/forgot-password/reset`, {
      reset_token,
      new_password,
    }),

  // ---------- SOS scripts ----------
  sosScripts: () => request<{ scripts: SosScript[] }>(`/sos-scripts`),
  sosScriptsAdminList: () => request<{ scripts: SosScript[] }>(`/sos-scripts/admin`),
  sosScriptCreate: (body: { title: string; script_text: string; order?: number }) =>
    postJson<{ script: SosScript }>(`/sos-scripts`, body),
  sosScriptUpdate: (id: string, body: Partial<SosScript>) =>
    request<{ script: SosScript }>(`/sos-scripts/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  sosScriptDelete: (id: string) =>
    request<{ ok: boolean }>(`/sos-scripts/${id}`, { method: 'DELETE' }),

  // ---------- Reflections ----------
  reflectionsToday: () =>
    request<{ reflection: { id: string; prompt: string }; date: string }>(`/reflections/today`),
  reflectionsLog: (prompt_id: string, text: string) =>
    postJson<{ ok: boolean; date: string }>(`/reflections/log`, { prompt_id, text }),
  reflectionsLogToday: () =>
    request<{ log: { prompt_id: string; text: string; date: string } | null }>(`/reflections/log/today`),

  // ---------- Polls ----------
  pollsToday: () => request<PollsTodayResponse>(`/polls/today`),
  pollsVote: (poll_id: string, option_key: string) =>
    postJson<PollsTodayResponse>(`/polls/${poll_id}/vote`, { option_key }),

  // ---------- Forum trending ----------
  forumTrending: (limit = 3) =>
    request<{ posts: TrendingForumPost[] }>(`/forum/trending?limit=${limit}`),

  // ---------- Google Sign-In (Emergent-managed OAuth) ----------
  googleSessionExchange: (session_id: string, device_id?: string) =>
    postJson<AuthResponse & { is_new_user?: boolean }>(`/auth/google/session`, {
      session_id,
      ...(device_id ? { device_id } : {}),
    }),

  // ---------- Specialists admin (Owner only) ----------
  specialistsAdminList: () => request<{ specialists: Therapist[] }>(`/specialists/admin/list`),
  specialistCreate: (payload: SpecialistInput) =>
    postJson<{ specialist: Therapist }>(`/specialists`, payload),
  specialistUpdate: (id: string, payload: Partial<SpecialistInput>) =>
    patchJson<{ specialist: Therapist }>(`/specialists/${id}`, payload),
  specialistDelete: (id: string) => deleteJson<{ ok: boolean }>(`/specialists/${id}`),

  // ---------- Legal pages ----------
  legalGet: (key: string) => request<LegalDoc>(`/legal/${key}`),
  legalPut: (key: string, body: { title: string; content: string }) =>
    request<LegalDoc>(`/legal/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  // ---------- Availability (admin) ----------
  availabilityConfig: (therapistId: string) =>
    request<AvailabilityConfig>(`/therapists/${therapistId}/availability-config`),
  availabilityPut: (therapistId: string, body: Partial<AvailabilityConfig>) =>
    request<{ availability: AvailabilityConfig }>(`/therapists/${therapistId}/availability`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  availableSlots: (therapistId: string, date: string, durationMin: number = 30) =>
    request<AvailabilityResponse>(
      `/therapists/${therapistId}/available-slots?date=${encodeURIComponent(date)}&duration_min=${durationMin}`,
    ),

  // ---------- Forum ----------
  forumList: (category?: string, sort: 'recent' | 'popular' = 'recent') => {
    const params = new URLSearchParams({ sort });
    if (category) params.set('category', category);
    return request<{ posts: ForumPost[] }>(`/forum/posts?${params.toString()}`);
  },
  forumGet: (postId: string) =>
    request<{ post: ForumPost; replies: ForumReply[] }>(`/forum/posts/${postId}`),
  forumCreatePost: (body: {
    title: string;
    body: string;
    category: string;
    is_anonymous: boolean;
    child_age?: number | null;
    voice_url?: string | null;
    parent_name_override?: string | null;
  }) =>
    request<{ post: ForumPost }>(`/forum/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  forumCreateReply: (postId: string, body: {
    body: string;
    is_anonymous: boolean;
    child_age?: number | null;
    voice_url?: string | null;
  }) =>
    request<{ reply: ForumReply }>(`/forum/posts/${postId}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  forumDeletePost: (postId: string) =>
    deleteJson<{ ok: boolean }>(`/forum/posts/${postId}`),
  forumDeleteReply: (replyId: string) =>
    deleteJson<{ ok: boolean }>(`/forum/replies/${replyId}`),
  forumEditPost: (postId: string, body: { title?: string; body?: string }) =>
    patchJson<{ post: ForumPost }>(`/forum/posts/${postId}`, body),
  forumEditReply: (replyId: string, body: { body: string }) =>
    patchJson<{ reply: ForumReply }>(`/forum/replies/${replyId}`, body),

  // ---------- Store categories ----------
  storeCategoriesList: (includeInactive = false) =>
    request<{ categories: StoreCategory[] }>(
      `/store/categories?include_inactive=${includeInactive ? 'true' : 'false'}`,
    ),
  storeCategoryCreate: (body: Partial<StoreCategory>) =>
    postJson<{ category: StoreCategory }>(`/store/categories`, body),
  storeCategoryUpdate: (id: string, body: Partial<StoreCategory>) =>
    request<{ category: StoreCategory }>(`/store/categories/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  storeCategoryDelete: (id: string) =>
    deleteJson<{ ok: boolean; soft_deleted?: boolean }>(`/store/categories/${id}`),

  // ---------- LM Plus content library ----------
  plusContentList: () =>
    request<{ items: PlusContentItem[] }>(`/plus/content`),
  plusContentCreate: (body: Partial<PlusContentItem>) =>
    postJson<{ item: PlusContentItem }>(`/plus/content`, body),
  plusContentUpdate: (id: string, body: Partial<PlusContentItem>) =>
    request<{ item: PlusContentItem }>(`/plus/content/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  plusContentDelete: (id: string) =>
    deleteJson<{ ok: boolean }>(`/plus/content/${id}`),

  // ---------- Store playback (signed stream) ----------
  storeStreamToken: (productId: string) =>
    request<{
      url: string;
      token: string;
      expires_at: number;
      file_kind: 'audio' | 'video' | 'pdf' | 'other';
      thumbnail_url?: string | null;
    }>(`/store/products/${productId}/stream-token`),

  // ---------- Chat ----------
  chatThread: (bookingId: string) =>
    request<ChatThreadResponse>(`/chat/${bookingId}/thread`),
  chatMessages: (bookingId: string, params?: { before?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.before) qs.set('before', params.before);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ messages: ChatMessage[] }>(`/chat/${bookingId}/messages${suffix}`);
  },
  chatSendText: (bookingId: string, text: string) =>
    postJson<ChatMessage>(`/chat/${bookingId}/messages`, { kind: 'text', text }),
  chatSendImage: (bookingId: string, image_url: string) =>
    postJson<ChatMessage>(`/chat/${bookingId}/messages`, { kind: 'image', image_url }),
  chatMarkRead: (bookingId: string) =>
    postJson<{ ok: boolean; marked: number }>(`/chat/${bookingId}/mark-read`, {}),

  // ---------- Session URL (voice/video) ----------
  getSessionUrl: (bookingId: string) =>
    request<SessionUrlResponse>(`/bookings/${bookingId}/session-url`),

  // ---------- Reviews ----------
  createReview: (body: { booking_id: string; stars: number; text?: string | null }) =>
    postJson<Review>(`/reviews`, body),
  updateReview: (bookingId: string, body: { stars?: number; text?: string | null }) =>
    postJson<Review>(`/reviews/${bookingId}`, body, { method: 'PATCH' } as any),
  myReviews: () => request<{ reviews: Review[] }>(`/reviews/mine`),
  reviewByBooking: (bookingId: string) =>
    request<Review>(`/reviews/booking/${bookingId}`),
  therapistReviews: (id: string, params?: { limit?: number; before?: string }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.before) qs.set('before', params.before);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ reviews: PublicReview[] }>(`/therapists/${id}/reviews${suffix}`);
  },
  therapistRatingSummary: (id: string) =>
    request<RatingSummary>(`/therapists/${id}/rating-summary`),
  therapistEarnings: (period: 'this_week' | 'this_month' | 'all_time' = 'this_month') =>
    request<TherapistEarnings>(`/therapist/earnings?period=${period}`),
};

export type TherapistEarnings = {
  period: 'this_week' | 'this_month' | 'all_time';
  sessions_count: number;
  gross_paise: number;
  platform_fee_paise: number;
  gateway_fee_paise: number;
  net_payout_paise: number;
  display: { gross: string; fee: string; gateway: string; net: string };
};

export type Review = {
  id: string;
  booking_id: string;
  client_user_id: string;
  therapist_profile_id: string;
  stars: number;
  text: string | null;
  created_at_iso: string;
  updated_at_iso: string;
};

export type PublicReview = {
  stars: number;
  text: string | null;
  created_at_iso: string;
  client_first_name_masked: string;
};

export type RatingSummary = {
  avg_stars: number;
  count: number;
  distribution: Record<string, number>;
};

export type SessionUrlResponse = {
  window_status: ChatWindowStatus;
  seconds_until_open: number;
  seconds_until_close: number | null;
  session_url: string | null;
  peer_first_name: string;
  peer_role: 'client' | 'therapist';
  self_display_name: string;
};

// ---------- Chat types ----------
export type ChatWindowStatus = 'not_yet' | 'open' | 'closed';

export type ChatMessage = {
  id: string;
  booking_id: string;
  sender_id: string;
  sender_role: 'client' | 'therapist';
  kind: 'text' | 'image';
  text: string | null;
  image_url: string | null;
  created_at_iso: string;
  delivered_at_iso: string | null;
  read_at_iso: string | null;
};

export type ChatThread = {
  id: string;
  booking_id: string;
  client_id: string;
  therapist_id_user: string;
  therapist_profile_id: string;
  last_message_at_iso: string | null;
  last_message_preview: string | null;
  client_unread_count: number;
  therapist_unread_count: number;
  window_opens_at_iso: string;
  window_closes_at_iso: string;
  created_at_iso: string;
};

export type ChatThreadResponse = {
  thread: ChatThread;
  window_status: ChatWindowStatus;
  seconds_until_open: number;
  seconds_until_close: number | null;
  now_iso: string;
  can_send: boolean;
};

// ---------- Booking types ----------
export type BookingMode = 'chat' | 'voice' | 'video';
export type BookingDuration = 15 | 30 | 45 | 60;
export type BookingStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'payment_failed'
  | 'refunded';

export type Slot = { start_iso: string; label: string };
export type AvailabilityResponse = {
  therapist_id: string;
  date: string;
  timezone: string;
  duration_min: number;
  slots: Slot[];
};

export type Booking = {
  id: string;
  user_id: string;
  therapist_id: string;
  service_id: string;
  duration_min: number;
  mode: BookingMode;
  amount_paise: number;
  base_amount_paise?: number;
  subscription_discount_paise?: number;
  lm_plus_at_booking?: boolean;
  currency: 'INR';
  scheduled_at_iso: string;
  scheduled_tz: string;
  status: BookingStatus;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  cancelled_at_iso: string | null;
  cancellation_reason: string | null;
  refund_amount_paise: number | null;
  notes_by_client: string | null;
  created_at_iso: string;
  updated_at_iso: string;
  // enriched
  service_title: string;
  service_emoji: string;
  therapist_name: string;
  therapist_emoji: string;
  amount_inr_display: string;
  can_cancel: boolean;
  can_reschedule: boolean;
  // Present only when the booking is fetched via role_view=therapist
  client_display_name?: string;
};

export type CreateBookingBody = {
  therapist_id: string;
  service_id: string;
  duration_min: BookingDuration;
  mode: BookingMode;
  scheduled_at_iso: string;
  scheduled_tz?: string;
  notes_by_client?: string;
};

export type CreateBookingResponse = {
  booking: Booking;
  razorpay: {
    key_id: string;
    order_id: string;
    amount_paise: number;
    currency: 'INR';
    prefill: { name: string; email: string; contact: string };
    is_dev_mode: boolean;
  };
};

export type VerifyPaymentBody = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

export type RazorpayCheckout = {
  key_id: string;
  order_id: string;
  amount_paise: number;
  currency: 'INR';
  prefill?: { name: string; email: string; contact: string };
  is_dev_mode: boolean;
};

export type Subscription = {
  status: 'none' | 'active' | 'expired';
  plan: string | null;
  started_at_iso: string | null;
  expires_at_iso: string | null;
  razorpay_order_id: string | null;
  days_remaining: number;
  is_active: boolean;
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


// ---------- Store ----------
export type StoreContentType = 'audio' | 'video' | 'pdf' | 'image';
export type StoreProduct = {
  id: string;
  title: string;
  description: string;
  price_paise: number;
  price_display: string;
  emoji?: string | null;
  thumbnail_image_url?: string | null;
  image_urls?: string[] | null;
  digital_file_url: string;
  content_url?: string | null;
  content_type?: StoreContentType | null;
  is_active: boolean;
  created_at_iso: string;
  updated_at_iso?: string;
  created_by_user_id?: string;
  category_id?: string | null;
  available_from_iso?: string | null;
  is_lm_plus_early_access?: boolean;
};

export type StoreProductInput = {
  title: string;
  description?: string;
  price_paise: number;
  emoji?: string | null;
  thumbnail_image_url?: string | null;
  image_urls?: string[] | null;
  digital_file_url?: string;
  content_url?: string | null;
  content_type?: StoreContentType | null;
  is_active?: boolean;
  category_id?: string | null;
  available_from_iso?: string | null;
};

// ---------- Store categories ----------
export type StoreCategoryContentType = 'audio' | 'video' | 'pdf' | 'image' | 'mixed';
export type StoreCategory = {
  id: string;
  name: string;
  slug: string;
  icon_emoji?: string | null;
  sort_order: number;
  is_active: boolean;
  content_type?: StoreCategoryContentType | null;
};

// ---------- Parenting (SOS / Reflections / Polls / Trending) ----------
export type SosScript = {
  id: string;
  title: string;
  script_text: string;
  order: number;
  is_active: boolean;
  updated_at?: string;
};

export type PollOption = { key: string; label: string };
export type Poll = {
  id: string;
  question: string;
  options: PollOption[];
  is_manual_override?: boolean;
  active_date?: string | null;
  sort_order?: number;
  is_active?: boolean;
};
export type PollResults = Record<string, { count: number; percentage: number }>;
export type PollsTodayResponse = {
  poll: Poll | null;
  user_vote?: string | null;
  results?: PollResults;
  total_votes?: number;
};

export type TrendingForumPost = {
  id: string;
  title: string;
  body_preview: string;
  category: string;
  is_anonymous: boolean;
  child_age?: number | null;
  author_display: string;
  reply_count: number;
  created_at: string;
  expert_reply: { author_display: string; body_preview: string };
};

// ---------- LM Plus content ----------
export type PlusContentType = 'meditation' | 'worksheet' | 'guide' | 'video';
export type PlusContentItem = {
  id: string;
  title: string;
  description: string;
  type: PlusContentType | string;
  url: string;
  thumbnail_url?: string | null;
  is_featured: boolean;
  created_at: string;
};

export type StoreOrderStatus = 'pending_payment' | 'confirmed' | 'refunded';

export type StoreOrder = {
  id: string;
  user_id: string;
  product_id: string;
  base_amount_paise: number;
  subscription_discount_paise: number;
  lm_plus_at_purchase: boolean;
  amount_paise: number;
  amount_display: string;
  discount_display?: string;
  currency: 'INR';
  status: StoreOrderStatus;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  digital_delivery_url: string | null;
  created_at_iso: string;
  confirmed_at_iso: string | null;
  // enriched:
  product_title?: string;
  product_emoji?: string;
  product_thumbnail_image_url?: string | null;
  buyer_display_name?: string;
};

export type SpecialistInput = {
  full_name: string;
  title_role?: string;
  years_experience: number;
  languages_spoken?: string[];
  specialities?: string[];
  short_bio?: string;
  emoji?: string | null;
  photo_url?: string | null;
  is_active?: boolean;
};

// ---------- Legal pages ----------
export type LegalKey = 'privacy' | 'terms' | 'refund';
export type LegalDoc = {
  key: LegalKey | string;
  title: string;
  content: string;
  updated_at: string;
};

// ---------- Forum ----------
export type ForumCategory =
  | 'parenting' | 'self_care' | 'relationships' | 'kids_behavior' | 'general';

export type ForumPost = {
  id: string;
  author_id: string;
  author_display: string;
  is_anonymous: boolean;
  child_age?: number | null;
  is_expert: boolean;
  is_lm_plus?: boolean;
  title: string;
  body: string;
  voice_url?: string | null;
  category: ForumCategory | string;
  created_at: string;
  updated_at: string;
  reply_count: number;
  is_pinned: boolean;
};

export type ForumReply = {
  id: string;
  post_id: string;
  author_id: string;
  author_display: string;
  is_anonymous: boolean;
  child_age?: number | null;
  is_expert: boolean;
  is_lm_plus?: boolean;
  body: string;
  voice_url?: string | null;
  created_at: string;
};

export const FORUM_CATEGORIES: { key: ForumCategory; label: string }[] = [
  { key: 'parenting', label: 'Parenting' },
  { key: 'self_care', label: 'Self-Care' },
  { key: 'relationships', label: 'Relationships' },
  { key: 'kids_behavior', label: 'Kids Behavior' },
  { key: 'general', label: 'General' },
];

// ---------- Availability admin ----------
export type WeeklyRange = { start: string; end: string };
export type WeeklySchedule = {
  mon: WeeklyRange[]; tue: WeeklyRange[]; wed: WeeklyRange[];
  thu: WeeklyRange[]; fri: WeeklyRange[]; sat: WeeklyRange[]; sun: WeeklyRange[];
};
export type AvailabilityConfig = {
  therapist_id: string;
  timezone: string;
  weekly_schedule: WeeklySchedule;
  slot_granularity_min: number;
  buffer_between_sessions_min: number;
  blackout_dates: string[];
  is_active: boolean;
};
