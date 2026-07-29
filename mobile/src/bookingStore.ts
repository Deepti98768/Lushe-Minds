import AsyncStorage from '@react-native-async-storage/async-storage';

import { BookingDuration, BookingMode } from './api';

const STORAGE_KEY = 'inflight_booking_selection';

export type InflightSelection = {
  serviceId?: string;
  therapistId?: string;
  duration?: BookingDuration;
  mode?: BookingMode;
  scheduledAtIso?: string;
  notes?: string;
  updatedAt: number;
};

export async function saveSelection(patch: Partial<InflightSelection>): Promise<InflightSelection> {
  const prev = (await getSelection()) ?? { updatedAt: 0 };
  const next: InflightSelection = { ...prev, ...patch, updatedAt: Date.now() };
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // best-effort
  }
  return next;
}

export async function getSelection(): Promise<InflightSelection | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as InflightSelection;
  } catch {
    return null;
  }
}

export async function clearSelection(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // best-effort
  }
}
