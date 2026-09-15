import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Dimensions, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useAudioPlayer } from 'expo-audio';
import * as FileSystem from 'expo-file-system';

import { API_BASE } from '@/src/api';
import { useAuth } from '@/src/auth';
import PastelButton from '@/components/PastelButton';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import {
  LmPlusContent,
  ensureDownloadDir,
  extForContent,
  forgetDownload,
  localPathFor,
  markDownloaded,
  readLocalMap,
  resolveContentUrl,
} from '@/src/lmPlus';

const { width: SCREEN_W } = Dimensions.get('window');

async function fetchItem(token: string | null, id: string): Promise<{ item?: LmPlusContent; locked?: boolean; subscribeUrl?: string; status: number }> {
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const r = await fetch(`${API_BASE}/api/lm-plus/content/${id}`, { headers });
  const status = r.status;
  const d = await r.json().catch(() => ({}));
  if (status === 402) {
    return { locked: true, item: d.item, subscribeUrl: d.subscribe_url, status };
  }
  return { item: d.item, locked: !!d.item?.locked, status };
}

export default function PlayScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, signedIn } = useAuth();

  const [item, setItem] = useState<LmPlusContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [localPath, setLocalPath] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadPct, setDownloadPct] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const r = await fetchItem(token, id);
      if (r.locked) {
        setLocked(true);
        setItem(r.item || null);
      } else {
        setLocked(false);
        setItem(r.item || null);
      }
      // Check local downloads.
      if (r.item) {
        const map = await readLocalMap();
        const path = map[r.item.id];
        if (path) {
          try {
            const info = await FileSystem.getInfoAsync(path);
            if (info.exists) setLocalPath(path);
          } catch { /* ignore */ }
        }
      }
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => { load(); }, [load]);

  const startDownload = useCallback(async () => {
    if (!item || !token) return;
    const src = resolveContentUrl(item);
    if (!src) return Alert.alert('Nothing to download');
    if (item.content_type === 'text') {
      // Trivial download: just mark and cache body_text via AsyncStorage — not applicable here.
      return Alert.alert('Articles are always available offline once viewed.');
    }
    setDownloading(true);
    setDownloadPct(0);
    try {
      await ensureDownloadDir();
      const dest = localPathFor(item.id, extForContent(item));
      // For premium uploaded content, we need the auth header.
      const headers: Record<string, string> = item.file_url
        ? { Authorization: `Bearer ${token}` }
        : {};
      const resumable = FileSystem.createDownloadResumable(
        src,
        dest,
        { headers },
        (p) => {
          const pct = p.totalBytesExpectedToWrite > 0
            ? p.totalBytesWrittenSoFar / p.totalBytesExpectedToWrite
            : 0;
          setDownloadPct(Math.round(pct * 100));
        },
      );
      const result = await resumable.downloadAsync();
      if (!result) throw new Error('Download failed');
      await markDownloaded(item.id, result.uri);
      setLocalPath(result.uri);
      // Sync with server registry (best-effort).
      try {
        await fetch(`${API_BASE}/api/lm-plus/downloads`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content_id: item.id,
            file_size_bytes: item.file_size_bytes,
            local_path: result.uri,
          }),
        });
      } catch { /* offline is fine */ }
      Alert.alert('Downloaded', 'Available inside LUSHE MINDS even offline.');
    } catch (e: any) {
      Alert.alert('Download failed', String(e?.message ?? e));
    } finally {
      setDownloading(false);
    }
  }, [item, token]);

  const removeDownload = useCallback(async () => {
    if (!item || !token) return;
    await forgetDownload(item.id);
    setLocalPath(null);
    try {
      await fetch(`${API_BASE}/api/lm-plus/downloads/${item.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch { /* ignore */ }
    Alert.alert('Removed from downloads');
  }, [item, token]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash }]} testID="lmplus-play">
      <Stack.Screen options={{ title: item?.title || 'Content' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable testID="lmplus-play-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : !item ? (
          <Text style={styles.err}>Item not found.</Text>
        ) : locked ? (
          <LockedCard
            item={item}
            onSubscribe={() => router.push('/subscription/plan' as any)}
            onSignIn={() => router.push('/auth/signin' as any)}
            signedIn={signedIn}
          />
        ) : (
          <>
            <Text style={styles.h1}>{item.title}</Text>
            {item.description ? <Text style={styles.sub}>{item.description}</Text> : null}

            <View style={{ marginTop: spacing.md }}>
              {item.content_type === 'video' ? (
                <VideoPlayerBlock item={item} localPath={localPath} token={token} />
              ) : item.content_type === 'audio' ? (
                <AudioPlayerBlock item={item} localPath={localPath} token={token} />
              ) : item.content_type === 'pdf' ? (
                <PdfBlock item={item} localPath={localPath} token={token} />
              ) : (
                <TextBlock item={item} token={token} />
              )}
            </View>

            {item.content_type !== 'text' ? (
              <View style={{ marginTop: spacing.lg }}>
                {localPath ? (
                  <PastelButton
                    tone="sage"
                    label="✓ Downloaded · Tap to remove"
                    onPress={removeDownload}
                    testID="lmplus-remove-download"
                  />
                ) : downloading ? (
                  <View style={styles.dlBar}>
                    <Text style={styles.dlText}>Downloading… {downloadPct}%</Text>
                  </View>
                ) : (
                  <PastelButton
                    tone="dustyLilac"
                    label="⬇️ Download for offline"
                    onPress={startDownload}
                    testID="lmplus-download"
                  />
                )}
                <Text style={styles.dlHint}>
                  Downloads live inside LUSHE MINDS only. They are not visible in your phone's Files app.
                </Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

// -------- Locked card --------
function LockedCard({ item, onSubscribe, onSignIn, signedIn }: { item: LmPlusContent | null; onSubscribe: () => void; onSignIn: () => void; signedIn: boolean }) {
  return (
    <View style={styles.lockedCard} testID="lmplus-play-locked">
      <Text style={styles.lockedEmoji}>🔒</Text>
      <Text style={styles.lockedTitle}>{item?.title || 'LM Plus content'}</Text>
      <Text style={styles.lockedSub}>Subscribe to LM Plus to unlock this and the full premium library.</Text>
      {signedIn ? (
        <PastelButton tone="dustyLilac" label="Subscribe to LM Plus" onPress={onSubscribe} testID="lmplus-play-subscribe" style={{ marginTop: spacing.md }} />
      ) : (
        <PastelButton tone="dustyLilac" label="Sign in" onPress={onSignIn} testID="lmplus-play-signin" style={{ marginTop: spacing.md }} />
      )}
    </View>
  );
}

// -------- Progress reporter --------
function useProgressReporter(item: LmPlusContent, token: string | null, getPos: () => { pos: number; total: number } | null) {
  useEffect(() => {
    if (!token) return;
    const iv = setInterval(async () => {
      const p = getPos();
      if (!p || (!p.pos && !p.total)) return;
      try {
        await fetch(`${API_BASE}/api/lm-plus/progress`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content_id: item.id,
            progress_value: p.pos,
            progress_total: p.total,
            completed: p.total > 0 && p.pos / p.total > 0.95,
          }),
        });
      } catch { /* silent */ }
    }, 8000);
    return () => clearInterval(iv);
  }, [item.id, token, getPos]);
}

// -------- Video --------
function VideoPlayerBlock({ item, localPath, token }: { item: LmPlusContent; localPath: string | null; token: string | null }) {
  const remote = resolveContentUrl(item);
  const source = localPath
    ? { uri: localPath }
    : token && item.file_url
      ? { uri: remote as string, headers: { Authorization: `Bearer ${token}` } }
      : { uri: remote as string };

  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
    p.play();
  });

  const posRef = useRef<{ pos: number; total: number } | null>(null);
  useEffect(() => {
    const iv = setInterval(() => {
      try {
        posRef.current = { pos: player.currentTime || 0, total: player.duration || 0 };
      } catch { /* ignore */ }
    }, 1000);
    return () => clearInterval(iv);
  }, [player]);
  useProgressReporter(item, token, () => posRef.current);

  return (
    <View style={styles.playerBox} testID="video-player">
      <VideoView
        player={player}
        style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg }}
        allowsFullscreen
        allowsPictureInPicture
        nativeControls
      />
    </View>
  );
}

// -------- Audio --------
function AudioPlayerBlock({ item, localPath, token }: { item: LmPlusContent; localPath: string | null; token: string | null }) {
  const remote = resolveContentUrl(item);
  const source = localPath
    ? { uri: localPath }
    : token && item.file_url
      ? { uri: remote as string, headers: { Authorization: `Bearer ${token}` } }
      : { uri: remote as string };
  const player = useAudioPlayer(source);
  const [isPlaying, setIsPlaying] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const iv = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(iv);
  }, []);

  const toggle = () => {
    try {
      if (player.playing) {
        player.pause();
        setIsPlaying(false);
      } else {
        player.play();
        setIsPlaying(true);
      }
    } catch { /* ignore */ }
  };

  const posRef = useRef<{ pos: number; total: number } | null>(null);
  posRef.current = {
    pos: (player as any).currentTime || 0,
    total: (player as any).duration || 0,
  };
  useProgressReporter(item, token, () => posRef.current);
  void tick; // keep re-render tied to timer

  const pct = posRef.current.total > 0 ? Math.round((posRef.current.pos / posRef.current.total) * 100) : 0;
  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  return (
    <View style={styles.audioBox} testID="audio-player">
      <Text style={{ fontSize: 48, textAlign: 'center', marginBottom: spacing.md }}>🎧</Text>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${pct}%` }]} />
      </View>
      <View style={styles.audioTimes}>
        <Text style={styles.audioTime}>{fmt(posRef.current.pos)}</Text>
        <Text style={styles.audioTime}>{fmt(posRef.current.total)}</Text>
      </View>
      <Pressable testID="audio-play-btn" onPress={toggle} style={styles.audioBtn}>
        <Ionicons name={player.playing || isPlaying ? 'pause' : 'play'} size={32} color={colors.ink} />
      </Pressable>
    </View>
  );
}

// -------- PDF --------
function PdfBlock({ item, localPath, token }: { item: LmPlusContent; localPath: string | null; token: string | null }) {
  const remote = resolveContentUrl(item);
  if (!remote && !localPath) return <Text style={styles.err}>No file to render.</Text>;

  // Use Google Docs viewer for external URLs (reliable rendering on both platforms).
  // For local (downloaded) files, load directly.
  // For premium uploaded (auth-required), embed with header via source.headers.
  let src: any;
  if (localPath) {
    src = { uri: localPath };
  } else if (item.file_url && token) {
    src = { uri: remote as string, headers: { Authorization: `Bearer ${token}` } };
  } else if (item.external_url) {
    src = { uri: `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(item.external_url)}` };
  } else {
    src = { uri: remote as string };
  }

  return (
    <View style={{ width: '100%', height: 500, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' }} testID="pdf-viewer">
      <WebView source={src} style={{ flex: 1 }} startInLoadingState originWhitelist={['*']} />
    </View>
  );
}

// -------- Text article --------
function TextBlock({ item, token }: { item: LmPlusContent; token: string | null }) {
  const [scrollPos, setScrollPos] = useState(0);
  const [totalH, setTotalH] = useState(0);
  const posRef = useRef<{ pos: number; total: number } | null>(null);
  posRef.current = { pos: scrollPos, total: totalH };
  useProgressReporter(item, token, () => posRef.current);

  const paragraphs = (item.body_text || '').split(/\n\s*\n/);

  return (
    <ScrollView
      style={{ maxHeight: 600 }}
      onScroll={(e) => setScrollPos(e.nativeEvent.contentOffset.y)}
      onContentSizeChange={(_, h) => setTotalH(h)}
      scrollEventThrottle={100}
      testID="text-reader"
    >
      <View style={styles.textCard}>
        {paragraphs.map((p, i) => (
          <Text key={i} style={styles.textPara}>{p}</Text>
        ))}
      </View>
    </ScrollView>
  );
}

// -------- Styles --------
const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.mist, marginTop: 4, lineHeight: 19 },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: spacing.md },
  playerBox: {
    borderRadius: radius.lg, backgroundColor: '#000', overflow: 'hidden',
  },
  audioBox: {
    padding: spacing.lg, backgroundColor: '#FFFFFF', borderRadius: radius.xl,
    borderWidth: 1, borderColor: tones.dustyLilac.border, ...shadow.card,
    alignItems: 'stretch',
  },
  progressTrack: {
    height: 6, backgroundColor: tones.dustyLilac.wash, borderRadius: 3, overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: tones.dustyLilac.deep },
  audioTimes: {
    flexDirection: 'row', justifyContent: 'space-between', marginTop: 4,
  },
  audioTime: { fontFamily: font.semibold, fontSize: 11, color: colors.mist },
  audioBtn: {
    marginTop: spacing.md, alignSelf: 'center',
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: tones.dustyLilac.base, borderWidth: 1, borderColor: tones.dustyLilac.deep,
    alignItems: 'center', justifyContent: 'center',
  },
  textCard: {
    padding: spacing.md, backgroundColor: '#FFFFFF', borderRadius: radius.lg,
    borderWidth: 1, borderColor: tones.dustyLilac.border,
  },
  textPara: {
    fontFamily: font.regular, fontSize: 15, lineHeight: 24, color: colors.ink, marginBottom: 12,
  },
  dlBar: {
    padding: spacing.md, backgroundColor: '#FFFFFF', borderRadius: radius.pill,
    borderWidth: 1, borderColor: tones.dustyLilac.deep, alignItems: 'center',
  },
  dlText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  dlHint: {
    fontFamily: font.regular, fontSize: 11, color: colors.mist, marginTop: 6,
    textAlign: 'center', fontStyle: 'italic',
  },
  lockedCard: {
    marginTop: spacing.lg, padding: spacing.lg,
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.deep, alignItems: 'center', ...shadow.card,
  },
  lockedEmoji: { fontSize: 46 },
  lockedTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink, marginTop: 8, textAlign: 'center' },
  lockedSub: { fontFamily: font.regular, fontSize: 13, color: colors.mist, textAlign: 'center', marginTop: 4, lineHeight: 19 },
});

// Guard: silence unused import warnings.
void SCREEN_W;
