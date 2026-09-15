/**
 * LM Plus V2 client — small helpers for API access and offline sandbox paths.
 * Sandbox uses expo-file-system.documentDirectory, which is NOT exposed to
 * the OS file manager on Android/iOS — files are private to LUSHE MINDS.
 */
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { API_BASE } from '@/src/api';

export const DOWNLOAD_DIR = `${FileSystem.documentDirectory}lm_plus_downloads/`;
const LOCAL_MAP_KEY = 'lm_plus_local_files';

export type ContentType = 'text' | 'video' | 'audio' | 'pdf';
export type SourceType = 'upload' | 'external';

export type LmPlusCategory = {
  id: string;
  name: string;
  description: string;
  icon_emoji: string;
  parent_id: string | null;
  order: number;
  is_active: boolean;
  item_count?: number;
};

export type LmPlusContent = {
  id: string;
  title: string;
  description: string;
  category_id: string;
  content_type: ContentType;
  source_type?: SourceType;
  file_url?: string | null;
  external_url?: string | null;
  body_text?: string | null;
  duration_seconds?: number | null;
  file_size_bytes?: number | null;
  thumbnail_url?: string | null;
  is_premium: boolean;
  order: number;
  is_active: boolean;
  locked?: boolean;
};

export async function ensureDownloadDir(): Promise<void> {
  try {
    const info = await FileSystem.getInfoAsync(DOWNLOAD_DIR);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(DOWNLOAD_DIR, { intermediates: true });
    }
  } catch {
    // ignore
  }
}

export function localPathFor(contentId: string, ext: string): string {
  const clean = ext.startsWith('.') ? ext : `.${ext}`;
  return `${DOWNLOAD_DIR}${contentId}${clean}`;
}

/** Return absolute URL for a backend file_url path like `/api/lm-plus/files/xxx.mp4`. */
export function resolveContentUrl(item: LmPlusContent): string | null {
  if (item.file_url) {
    if (item.file_url.startsWith('http')) return item.file_url;
    return `${API_BASE}${item.file_url}`;
  }
  if (item.external_url) return item.external_url;
  return null;
}

/** Read local map of downloaded content -> local path (parallel to server registry). */
export async function readLocalMap(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function writeLocalMap(map: Record<string, string>): Promise<void> {
  try {
    await AsyncStorage.setItem(LOCAL_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function markDownloaded(contentId: string, localPath: string): Promise<void> {
  const map = await readLocalMap();
  map[contentId] = localPath;
  await writeLocalMap(map);
}

export async function forgetDownload(contentId: string): Promise<void> {
  const map = await readLocalMap();
  const path = map[contentId];
  delete map[contentId];
  await writeLocalMap(map);
  if (path) {
    try { await FileSystem.deleteAsync(path, { idempotent: true }); } catch { /* noop */ }
  }
}

export function extForContent(item: LmPlusContent): string {
  if (item.content_type === 'video') return '.mp4';
  if (item.content_type === 'audio') return '.mp3';
  if (item.content_type === 'pdf') return '.pdf';
  return '.txt';
}
