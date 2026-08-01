/**
 * Deterministic daily picker — mirrors backend `days_since_epoch` pattern
 * so the same "today" always yields the same slice from a client-side pool.
 */

const EPOCH_UTC_MS = Date.UTC(1970, 0, 1);

export function daysSinceEpoch(d: Date = new Date()): number {
  const localMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const offsetMin = new Date().getTimezoneOffset();
  const utcMidnight = localMidnight - offsetMin * 60 * 1000;
  return Math.floor((utcMidnight - EPOCH_UTC_MS) / (1000 * 60 * 60 * 24));
}

/** Pick N sequential items from a pool starting at (daysSinceEpoch + offset) % pool.length. */
export function pickDailySlice<T>(pool: T[], count: number, offset = 0, date: Date = new Date()): T[] {
  if (pool.length === 0) return [];
  const start = ((daysSinceEpoch(date) + offset) % pool.length + pool.length) % pool.length;
  const out: T[] = [];
  for (let i = 0; i < Math.min(count, pool.length); i++) {
    out.push(pool[(start + i) % pool.length]);
  }
  return out;
}

/** Local YYYY-MM-DD string. */
export function todayLocalYMD(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
