const BASE = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/+$/, '');
let _token = null;
export const setToken = (t) => { _token = t; };
export const getToken = () => _token;

async function req(path, init) {
  const h = { ...(init?.headers || {}) };
  if (_token) h['Authorization'] = `Bearer ${_token}`;
  const r = await fetch(`${BASE}/api${path}`, { ...init, headers: h });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(`API ${r.status}: ${t}`); }
  return r.json();
}
const post = (p, body, extra) => req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...extra });
const patch = (p, body) => req(p, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const del = (p) => req(p, { method: 'DELETE' });
const postForm = (p, fd) => req(p, { method: 'POST', body: fd });

export const api = {
  health: () => req('/health'),
  // Auth
  emailSignup: (b) => post('/auth/email/signup', b),
  emailLogin: (b) => post('/auth/email/login', b),
  me: () => req('/auth/me'),
  patchMe: (b) => patch('/auth/me', b),
  logout: () => post('/auth/logout', {}),
  linkDevice: (b) => post('/auth/link-device', b),
  googleSessionExchange: (sid, did) => post('/auth/google/session', { session_id: sid, ...(did ? { device_id: did } : {}) }),
  forgotPasswordRequest: (email) => post('/auth/forgot-password/request', { email }),
  forgotPasswordVerify: (email, otp) => post('/auth/forgot-password/verify', { email, otp }),
  forgotPasswordReset: (token, pw) => post('/auth/forgot-password/reset', { reset_token: token, new_password: pw }),
  // Daily
  dailyContent: (p) => { const q = new URLSearchParams(); if (p?.date) q.set('date', p.date); if (p?.tz_offset_minutes !== undefined) q.set('tz_offset_minutes', String(p.tz_offset_minutes)); return req(`/daily-content?${q}`); },
  saveMoodLog: (b) => post('/mood-logs', b),
  moodWeekly: (did) => req(`/mood-logs/weekly?device_id=${did}&tz_offset_minutes=${new Date().getTimezoneOffset()}`),
  saveReaction: (b) => post('/daily-content/reactions', b),
  // Polls
  pollsToday: () => req('/polls/today'),
  pollsVote: (id, key) => post(`/polls/${id}/vote`, { option_key: key }),
  // Reflections
  reflectionsToday: () => req('/reflections/today'),
  reflectionsLog: (pid, text) => post('/reflections/log', { prompt_id: pid, text }),
  reflectionsLogToday: () => req('/reflections/log/today'),
  // Forum
  forumList: (cat, sort = 'recent') => { const q = new URLSearchParams({ sort }); if (cat) q.set('category', cat); return req(`/forum/posts?${q}`); },
  forumGet: (id) => req(`/forum/posts/${id}`),
  forumTrending: (n = 3) => req(`/forum/trending?limit=${n}`),
  forumCreatePost: (b) => post('/forum/posts', b),
  forumCreateReply: (pid, b) => post(`/forum/posts/${pid}/replies`, b),
  forumEditPost: (pid, b) => patch(`/forum/posts/${pid}`, b),
  forumEditReply: (rid, b) => patch(`/forum/replies/${rid}`, b),
  forumDeletePost: (pid) => del(`/forum/posts/${pid}`),
  forumDeleteReply: (rid) => del(`/forum/replies/${rid}`),
  // Store
  storeProducts: (active = true, catId) => { const q = new URLSearchParams({ active_only: active ? 'true' : 'false' }); if (catId) q.set('category_id', catId); return req(`/store/products?${q}`); },
  storeProduct: (id) => req(`/store/products/${id}`),
  storeCreateOrder: (pid) => post('/store/orders', { product_id: pid }),
  storeVerifyOrder: (oid, b) => post(`/store/orders/${oid}/verify-payment`, b),
  storeMyOrders: () => req('/store/orders/mine'),
  storeCategories: (inactive = false) => req(`/store/categories?include_inactive=${inactive}`),
  storeStreamToken: (pid) => req(`/store/products/${pid}/stream-token`),
  // Store admin
  storeAdminCreate: (b) => post('/store/admin/products', b),
  storeAdminUpdate: (id, b) => patch(`/store/admin/products/${id}`, b),
  storeAdminDelete: (id) => del(`/store/admin/products/${id}`),
  storeAdminUpload: (fd) => postForm('/store/admin/upload', fd),
  storeAdminUploadFile: (fd) => postForm('/store/admin/upload-file', fd),
  storeAdminOrders: () => req('/store/admin/orders'),
  storeCatCreate: (b) => post('/store/categories', b),
  storeCatUpdate: (id, b) => patch(`/store/categories/${id}`, b),
  storeCatDelete: (id) => del(`/store/categories/${id}`),
  // Subscription
  subscriptionMe: () => req('/subscription/me'),
  subscriptionCreateOrder: () => post('/subscription/create-order', {}),
  subscriptionVerify: (b) => post('/subscription/verify-payment', b),
  // SOS
  sosScripts: () => req('/sos-scripts'),
  sosAdminList: () => req('/sos-scripts/admin'),
  sosCreate: (b) => post('/sos-scripts', b),
  sosUpdate: (id, b) => req(`/sos-scripts/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }),
  sosDelete: (id) => req(`/sos-scripts/${id}`, { method: 'DELETE' }),
  // Parents
  connectionCardToday: (p) => { const q = new URLSearchParams(); if (p?.date) q.set('date', p.date); return req(`/parents-corner/daily-card?${q}`); },
  connectionCardRandom: () => req('/parents-corner/daily-card/random'),
  kindnessToday: (p) => { const q = new URLSearchParams(); if (p?.date) q.set('date', p.date); if (p?.tz_offset_minutes !== undefined) q.set('tz_offset_minutes', String(p.tz_offset_minutes)); return req(`/self-care/kindness?${q}`); },
  kindnessRandom: () => req('/self-care/kindness/random'),
  kindnessComplete: (b) => post('/self-care/kindness/complete', b),
  learningToday: (p) => { const q = new URLSearchParams(); if (p?.date) q.set('date', p.date); if (p?.tz_offset_minutes !== undefined) q.set('tz_offset_minutes', String(p.tz_offset_minutes)); return req(`/self-care/learning?${q}`); },
  learningRandom: () => req('/self-care/learning/random'),
  // Gratitude journal
  listGratitude: (deviceId, limit = 60) => req(`/gratitude?device_id=${encodeURIComponent(deviceId)}&limit=${limit}`),
  saveGratitude: (b) => post('/gratitude', b),
  // LM Plus
  lmPlusCategories: () => req('/lm-plus/categories'),
  lmPlusCategory: (id) => req(`/lm-plus/categories/${id}`),
  lmPlusContent: () => req('/lm-plus/content'),
  lmPlusCategoryContent: (catId) => req(`/lm-plus/categories/${catId}/content`),
  lmPlusContentItem: (id) => req(`/lm-plus/content/${id}`),
  lmPlusStreamToken: (id) => req(`/lm-plus/content/${id}/stream-token`),
  lmPlusProgressMine: () => req('/lm-plus/progress/mine'),
  lmPlusProgressSave: (id, b) => post(`/lm-plus/content/${id}/progress`, b),
  lmPlusDownloadsMine: () => req('/lm-plus/downloads/mine'),
  lmPlusDownloadSave: (id) => post(`/lm-plus/content/${id}/download`, {}),
  // LM Plus admin
  lmPlusAdminCategories: () => req('/lm-plus/admin/categories'),
  lmPlusAdminCatCreate: (b) => post('/lm-plus/admin/categories', b),
  lmPlusAdminCatUpdate: (id, b) => patch(`/lm-plus/admin/categories/${id}`, b),
  lmPlusAdminCatDelete: (id) => del(`/lm-plus/admin/categories/${id}`),
  lmPlusCatCreate: (b) => post('/lm-plus/categories', b),
  lmPlusCatUpdate: (id, b) => patch(`/lm-plus/categories/${id}`, b),
  lmPlusCatDelete: (id) => del(`/lm-plus/categories/${id}`),
  lmPlusAdminContentList: (catId) => { const q = catId ? `?category_id=${encodeURIComponent(catId)}` : ''; return req(`/lm-plus/content${q}`); },
  lmPlusAdminContentCreate: (b) => post('/lm-plus/admin/content', b),
  lmPlusAdminContentUpdate: (id, b) => patch(`/lm-plus/admin/content/${id}`, b),
  lmPlusAdminContentDelete: (id) => del(`/lm-plus/admin/content/${id}`),
  lmPlusAdminUpload: (fd) => postForm('/lm-plus/admin/upload', fd),
  lmPlusContentCreate: (b) => post('/lm-plus/content', b),
  lmPlusContentUpdate: (id, b) => patch(`/lm-plus/content/${id}`, b),
  lmPlusContentDelete: (id) => del(`/lm-plus/content/${id}`),
  // Legal
  legalGet: (k) => req(`/legal/${k}`),
  legalPut: (k, b) => req(`/legal/${k}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }),
  // Age guides, stress check, milestones, scripts
  ageGuideBrackets: () => req('/parents-corner/age-guide-brackets'),
  ageGuides: (bracket) => req(`/parents-corner/age-guides?bracket=${encodeURIComponent(bracket)}`),
  stressCheckQuestions: () => req('/parents-corner/stress-check/questions'),
  milestonesBrackets: () => req('/parents-corner/milestones/brackets'),
  milestones: (bracket) => req(`/parents-corner/milestones?bracket=${encodeURIComponent(bracket)}`),
  milestonesToggle: (id) => post(`/parents-corner/milestones/${id}/toggle`, {}),
  scriptCategories: () => req('/parents-corner/scripts/categories'),
  scripts: (cat) => req(`/parents-corner/scripts?category=${encodeURIComponent(cat)}`),
  // Admin: polls, reflections, age guides, stress check, milestones
  pollsList: () => req('/polls'),
  pollCreate: (b) => post('/polls', b),
  pollUpdate: (id, b) => patch(`/polls/${id}`, b),
  pollDelete: (id) => del(`/polls/${id}`),
  reflectionsList: () => req('/reflections'),
  reflectionCreate: (b) => post('/reflections', b),
  reflectionUpdate: (id, b) => patch(`/reflections/${id}`, b),
  reflectionDelete: (id) => del(`/reflections/${id}`),
  ageGuideAdminList: () => req('/parents-corner/age-guides/admin'),
  ageGuideCreate: (b) => post('/parents-corner/age-guides', b),
  ageGuideUpdate: (id, b) => patch(`/parents-corner/age-guides/${id}`, b),
  ageGuideDelete: (id) => del(`/parents-corner/age-guides/${id}`),
  stressCheckAdminList: () => req('/parents-corner/stress-check/admin'),
  stressCheckCreate: (b) => post('/parents-corner/stress-check/questions', b),
  stressCheckUpdate: (id, b) => patch(`/parents-corner/stress-check/questions/${id}`, b),
  stressCheckDelete: (id) => del(`/parents-corner/stress-check/questions/${id}`),
  milestonesAdminList: () => req('/parents-corner/milestones/admin'),
  milestoneCreate: (b) => post('/parents-corner/milestones', b),
  milestoneUpdate: (id, b) => patch(`/parents-corner/milestones/${id}`, b),
  milestoneDelete: (id) => del(`/parents-corner/milestones/${id}`),
};

export const FORUM_CATEGORIES = [
  { key: 'parenting', label: 'Parenting' },
  { key: 'self_care', label: 'Self-Care' },
  { key: 'relationships', label: 'Relationships' },
  { key: 'kids_behavior', label: 'Kids Behavior' },
  { key: 'general', label: 'General' },
];

export const fullUrl = (u) => {
  if (!u) return '';
  if (u.startsWith('http')) return u;
  return `${BASE}${u}`;
};
