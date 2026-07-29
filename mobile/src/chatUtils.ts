/**
 * Chat window helpers — compute session-window status from a booking's
 * scheduled time + duration. Mirrors backend `compute_window`:
 * opens = scheduled - 5min, closes = scheduled + duration + 15min.
 */
import { ChatWindowStatus } from './api';

export const CHAT_WINDOW_PRE_MIN = 5;
export const CHAT_WINDOW_POST_MIN = 15;

export type WindowSnapshot = {
  status: ChatWindowStatus;
  secondsUntilOpen: number;
  secondsUntilClose: number | null;
  opensAtIso: string;
  closesAtIso: string;
};

export function computeWindow(
  scheduledAtIso: string,
  durationMin: number,
  nowMs: number = Date.now(),
): WindowSnapshot {
  const startMs = new Date(scheduledAtIso).getTime();
  const opensMs = startMs - CHAT_WINDOW_PRE_MIN * 60_000;
  const closesMs = startMs + durationMin * 60_000 + CHAT_WINDOW_POST_MIN * 60_000;
  const opensAtIso = new Date(opensMs).toISOString();
  const closesAtIso = new Date(closesMs).toISOString();
  if (nowMs < opensMs) {
    return {
      status: 'not_yet',
      secondsUntilOpen: Math.max(0, Math.floor((opensMs - nowMs) / 1000)),
      secondsUntilClose: Math.floor((closesMs - nowMs) / 1000),
      opensAtIso,
      closesAtIso,
    };
  }
  if (nowMs <= closesMs) {
    return {
      status: 'open',
      secondsUntilOpen: 0,
      secondsUntilClose: Math.floor((closesMs - nowMs) / 1000),
      opensAtIso,
      closesAtIso,
    };
  }
  return {
    status: 'closed',
    secondsUntilOpen: 0,
    secondsUntilClose: null,
    opensAtIso,
    closesAtIso,
  };
}

/** Format seconds as `Xm Ys` / `Xh Ym` for compact countdowns. */
export function formatCountdown(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0s';
  const s = Math.floor(totalSeconds);
  const days = Math.floor(s / 86400);
  const hrs = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

/** Compact form for card subtitles — no seconds. */
export function formatCountdownCompact(totalSeconds: number): string {
  if (totalSeconds <= 0) return 'now';
  const s = Math.floor(totalSeconds);
  const days = Math.floor(s / 86400);
  const hrs = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return '<1m';
}
