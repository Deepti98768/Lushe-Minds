/**
 * Booking helper — date + price + IST formatting utilities.
 * Client-side pricing is ONLY for display. Server owns the amount.
 */
import { BookingDuration, BookingMode, Service } from './api';

export const IST_TZ = 'Asia/Kolkata';
export const IST_OFFSET_MIN = 5 * 60 + 30;

const DUR_KEYS: Record<BookingDuration, string> = {
  15: '15min',
  30: '30min',
  45: '45min',
  60: '60min',
};

const MODE_LABEL: Record<BookingMode, string> = {
  chat: 'Chat',
  voice: 'Voice Call',
  video: 'Video Call',
};

const MODE_EMOJI: Record<BookingMode, string> = {
  chat: '💬',
  voice: '🔊',
  video: '📹',
};

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function lookupServicePrice(svc: Service, dur: BookingDuration, mode: BookingMode): number {
  const row = svc.pricing[DUR_KEYS[dur]];
  if (!row) return 0;
  return row[mode] ?? 0;
}

export function formatInr(rupees: number): string {
  return `₹${Number(rupees).toLocaleString('en-IN')}`;
}

export function formatInrFromPaise(paise: number): string {
  return formatInr(Math.round(paise / 100));
}

export function modeLabel(mode: BookingMode): string {
  return MODE_LABEL[mode];
}

export function modeEmoji(mode: BookingMode): string {
  return MODE_EMOJI[mode];
}

/** Format an ISO string as `Mon, 3 Feb 2026 · 4:30 PM IST` */
export function formatIstFull(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const ist = new Date(d.getTime() + IST_OFFSET_MIN * 60 * 1000 - d.getTimezoneOffset() * 60 * 1000);
  const wd = WEEKDAY_SHORT[ist.getUTCDay()];
  const day = ist.getUTCDate();
  const mo = MONTH_SHORT[ist.getUTCMonth()];
  const yr = ist.getUTCFullYear();
  let h = ist.getUTCHours();
  const m = ist.getUTCMinutes().toString().padStart(2, '0');
  const suffix = h < 12 ? 'AM' : 'PM';
  h = h % 12 || 12;
  return `${wd}, ${day} ${mo} ${yr} · ${h}:${m} ${suffix} IST`;
}

/** Format ISO → time only, e.g. `4:30 PM` (IST). */
export function formatIstTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const ist = new Date(d.getTime() + IST_OFFSET_MIN * 60 * 1000 - d.getTimezoneOffset() * 60 * 1000);
  let h = ist.getUTCHours();
  const m = ist.getUTCMinutes().toString().padStart(2, '0');
  const suffix = h < 12 ? 'AM' : 'PM';
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
}

/** Return YYYY-MM-DD in IST for an offset of `nDays` from today. */
export function istDateYmd(daysFromToday = 0): string {
  const now = new Date();
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60 * 1000 - now.getTimezoneOffset() * 60 * 1000);
  ist.setUTCDate(ist.getUTCDate() + daysFromToday);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateRowPills(count = 14): Array<{ ymd: string; weekday: string; day: number }> {
  const arr: Array<{ ymd: string; weekday: string; day: number }> = [];
  for (let i = 0; i < count; i++) {
    const ymd = istDateYmd(i);
    // parse as UTC to avoid TZ off-by-one on web
    const [y, mo, d] = ymd.split('-').map((s) => Number(s));
    const dt = new Date(Date.UTC(y, mo - 1, d));
    arr.push({ ymd, weekday: WEEKDAY_SHORT[dt.getUTCDay()], day: d });
  }
  return arr;
}
