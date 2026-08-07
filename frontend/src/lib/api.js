/**
 * LUSHE MINDS — Web API Client
 * Mirrors /app/mobile/src/api.ts — same endpoints, same patterns
 */

const API_BASE = (process.env.REACT_APP_BACKEND_URL || '').replace(/\/+$/, '');

let _tokenProvider = null;
export function setAuthTokenProvider(fn) {
  _tokenProvider = fn;
}

function authHeaders() {
  const t = _tokenProvider?.() ?? null;
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function request(path, init) {
  const url = `${API_BASE}/api${path}`;
  const res = await fetch(url, {
    ...init,
    headers: { ...(init?.headers ?? {}), ...authHeaders() },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API ${res.status}: ${text || url}`);
  }
  return res.json();
}

async function postJson(path, body, extra) {
  return request(path, {
    method: 'POST',
    ...extra,
    headers: { 'Content-Type': 'application/json', ...(extra?.headers ?? {}) },
    body: JSON.stringify(body),
  });
}

async function patchJson(path, body) {
  return request(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function putJson(path, body) {
  return request(path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function deleteJson(path) {
  return request(path, { method: 'DELETE' });
}

async function uploadFile(path, file) {
  const url = `${API_BASE}/api${path}`;
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch(url, { method: 'POST', headers: authHeaders(), body: fd });
  if (!res.ok) { const t = await res.text().catch(() => ''); throw new Error(`Upload ${res.status}: ${t}`); }
  return res.json();
}

export function fullImageUrl(u) {
  if (!u) return undefined;
  if (u.startsWith('http')) return u;
  return `${API_BASE}${u}`;
}

export const api = {
  health: () => request('/health'),
  verticals: () => request('/verticals'),
  services: (verticalId) =>
    request(verticalId ? `/services?vertical=${encodeURIComponent(verticalId)}` : '/services'),
  service: (id) => request(`/services/${id}`),
  therapists: () => request('/therapists'),
  therapist: (id) => request(`/therapists/${id}`),

  dailyContent: (params) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined) qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/daily-content${suffix}`);
  },

  saveMoodLog: (body) => postJson('/mood-logs', body),
  moodWeekly: (device_id) => {
    const qs = new URLSearchParams({
      device_id,
      tz_offset_minutes: String(new Date().getTimezoneOffset()),
    });
    return request(`/mood-logs/weekly?${qs.toString()}`);
  },

  saveReaction: (body) => postJson('/daily-content/reactions', body),
  saveGratitude: (body) => postJson('/gratitude', body),
  listGratitude: (device_id, limit = 60) =>
    request(`/gratitude?device_id=${encodeURIComponent(device_id)}&limit=${limit}`),

  kindnessToday: (params) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined) qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    return request(`/self-care/kindness${qs.toString() ? '?' + qs.toString() : ''}`);
  },
  kindnessRandom: () => request('/self-care/kindness/random'),
  kindnessComplete: (body) => postJson('/self-care/kindness/complete', body),

  learningToday: (params) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined) qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    return request(`/self-care/learning${qs.toString() ? '?' + qs.toString() : ''}`);
  },
  learningRandom: () => request('/self-care/learning/random'),

  connectionCardToday: (params) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.tz_offset_minutes !== undefined) qs.set('tz_offset_minutes', String(params.tz_offset_minutes));
    return request(`/parents-corner/daily-card${qs.toString() ? '?' + qs.toString() : ''}`);
  },
  connectionCardRandom: () => request('/parents-corner/daily-card/random'),

  // Auth
  emailSignup: (body) => postJson('/auth/email/signup', body),
  emailLogin: (body) => postJson('/auth/email/login', body),
  phoneSendOtp: (body) => postJson('/auth/phone/send-otp', body),
  phoneVerifyOtp: (body) => postJson('/auth/phone/verify-otp', body),
  devGoogle: (body) => postJson('/auth/dev/google', body),
  me: () => request('/auth/me'),
  patchMe: (body) => patchJson('/auth/me', body),
  logout: () => postJson('/auth/logout', {}),
  linkDevice: (body) => postJson('/auth/link-device', body),

  // Bookings
  availability: (therapistId, dateYMD, durationMin) =>
    request(`/therapists/${therapistId}/availability?date=${encodeURIComponent(dateYMD)}&duration_min=${durationMin}`),
  createBooking: (body) => postJson('/bookings', body),
  verifyPayment: (bookingId, body) => postJson(`/bookings/${bookingId}/verify-payment`, body),
  listBookings: (params) => {
    const qs = new URLSearchParams();
    if (params?.role_view) qs.set('role_view', params.role_view);
    if (params?.tab) qs.set('tab', params.tab);
    return request(`/bookings${qs.toString() ? '?' + qs.toString() : ''}`);
  },
  getBooking: (id) => request(`/bookings/${id}`),
  nextUpcoming: () => request('/bookings/upcoming/next'),
  cancelBooking: (id, reason) => postJson(`/bookings/${id}/cancel`, { reason: reason ?? null }),
  rescheduleBooking: (id, newIso) => postJson(`/bookings/${id}/reschedule`, { new_scheduled_at_iso: newIso }),

  // Subscription
  subscriptionMe: () => request('/subscription/me'),
  subscriptionCreateOrder: () => postJson('/subscription/create-order', {}),
  subscriptionVerify: (body) => postJson('/subscription/verify-payment', body),

  // Store
  storeProducts: (activeOnly = true, categoryId) => {
    const params = new URLSearchParams({ active_only: activeOnly ? 'true' : 'false' });
    if (categoryId) params.set('category_id', categoryId);
    return request(`/store/products?${params.toString()}`);
  },
  storeProduct: (id) => request(`/store/products/${id}`),
  storeCreateOrder: (productId) => postJson('/store/orders', { product_id: productId }),
  storeVerifyOrder: (orderId, body) => postJson(`/store/orders/${orderId}/verify-payment`, body),
  storeMyOrders: () => request('/store/orders/mine'),
  storeCategoriesList: (includeInactive = false) =>
    request(`/store/categories?include_inactive=${includeInactive ? 'true' : 'false'}`),

  // Forum
  forumList: (category, sort = 'recent') => {
    const params = new URLSearchParams({ sort });
    if (category) params.set('category', category);
    return request(`/forum/posts?${params.toString()}`);
  },
  forumGet: (postId) => request(`/forum/posts/${postId}`),
  forumCreatePost: (body) => postJson('/forum/posts', body),
  forumCreateReply: (postId, body) =>
    request(`/forum/posts/${postId}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  // Legal
  legalGet: (key) => request(`/legal/${key}`),

  // Plus content
  plusContentList: () => request('/plus/content'),

  // Forgot password
  forgotRequest: (body) => postJson('/auth/forgot-password/request', body),
  forgotVerify: (body) => postJson('/auth/forgot-password/verify', body),
  forgotReset: (body) => postJson('/auth/forgot-password/reset', body),

  // Admin: Products
  adminCreateProduct: (body) => postJson('/store/admin/products', body),
  adminPatchProduct: (id, body) => patchJson(`/store/admin/products/${id}`, body),
  adminDeleteProduct: (id) => deleteJson(`/store/admin/products/${id}`),
  adminUploadFile: (file) => uploadFile('/store/admin/upload-file', file),

  // Admin: Categories
  adminCreateCategory: (body) => postJson('/store/categories', body),
  adminPatchCategory: (id, body) => patchJson(`/store/categories/${id}`, body),
  adminDeleteCategory: (id) => deleteJson(`/store/categories/${id}`),

  // Admin: Plus Content
  plusContentCreate: (body) => postJson('/plus/content', body),
  plusContentPatch: (id, body) => patchJson(`/plus/content/${id}`, body),
  plusContentDelete: (id) => deleteJson(`/plus/content/${id}`),

  // Admin: Legal
  legalUpdate: (key, body) => putJson(`/legal/${key}`, body),

  // Reviews
  therapistReviews: (id, params) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.before) qs.set('before', params.before);
    return request(`/therapists/${id}/reviews${qs.toString() ? '?' + qs.toString() : ''}`);
  },
  therapistRatingSummary: (id) => request(`/therapists/${id}/rating-summary`),
};
