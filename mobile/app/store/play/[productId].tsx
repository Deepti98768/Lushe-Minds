import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { VideoView, useVideoPlayer } from 'expo-video';

import PastelButton from '@/components/PastelButton';
import { api, API_BASE } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type StreamMeta = {
  url: string;
  expires_at: number;
  file_kind: 'audio' | 'video' | 'pdf' | 'other';
  thumbnail_url?: string | null;
};

function fullStreamUrl(u: string): string {
  if (u.startsWith('http')) return u;
  return `${API_BASE}${u}`;
}

function fmtTime(ms: number): string {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${m}:${rest.toString().padStart(2, '0')}`;
}

export default function PlayerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ productId?: string; title?: string }>();
  const productId = typeof params.productId === 'string' ? params.productId : '';
  const title = typeof params.title === 'string' ? params.title : 'Now Playing';

  const [meta, setMeta] = useState<StreamMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.storeStreamToken(productId);
        setMeta({
          url: fullStreamUrl(r.url),
          expires_at: r.expires_at,
          file_kind: r.file_kind,
          thumbnail_url: r.thumbnail_url ?? null,
        });
      } catch (e: any) {
        setError(e?.message ?? 'Could not open this item.');
      } finally {
        setLoading(false);
      }
    })();
  }, [productId]);

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: tones.dustyLilac.wash }]} testID="player-screen">
      <Stack.Screen options={{ title }} />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} testID="player-back">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
      ) : error ? (
        <View style={styles.errBox} testID="player-error">
          <Text style={styles.errEmoji}>🔒</Text>
          <Text style={styles.errTitle}>Purchase required</Text>
          <Text style={styles.errText}>{error}</Text>
          <PastelButton
            tone="dustyLilac"
            label="Back to product"
            onPress={() => router.replace(`/store/product/${productId}` as any)}
            testID="player-back-to-product"
            style={{ marginTop: spacing.md }}
          />
        </View>
      ) : meta ? (
        <PlayerBody meta={meta} />
      ) : null}
    </View>
  );
}

function PlayerBody({ meta }: { meta: StreamMeta }) {
  if (meta.file_kind === 'audio') return <AudioPlayer url={meta.url} />;
  if (meta.file_kind === 'video') return <VideoPlayer url={meta.url} />;
  return <FallbackOpen url={meta.url} kind={meta.file_kind} />;
}

function AudioPlayer({ url }: { url: string }) {
  const player = useAudioPlayer({ uri: url });
  const status = useAudioPlayerStatus(player);
  const [playing, setPlaying] = useState(false);

  useEffect(() => { setPlaying(!!status?.playing); }, [status?.playing]);

  const togglePlay = useCallback(() => {
    if (playing) player.pause(); else player.play();
  }, [playing, player]);

  const seek = useCallback((deltaSec: number) => {
    const cur = (status?.currentTime || 0);
    const target = Math.max(0, Math.min(status?.duration || 0, cur + deltaSec));
    player.seekTo(target);
  }, [player, status?.currentTime, status?.duration]);

  const durMs = ((status?.duration || 0) * 1000);
  const curMs = ((status?.currentTime || 0) * 1000);
  const progress = durMs > 0 ? curMs / durMs : 0;

  return (
    <View style={styles.audioWrap} testID="audio-player">
      <View style={styles.audioArt}>
        <Text style={{ fontSize: 68 }}>🎧</Text>
      </View>

      {/* Progress bar */}
      <View style={styles.progressRow}>
        <Text style={styles.timeText}>{fmtTime(curMs)}</Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.max(2, progress * 100)}%` }]} />
        </View>
        <Text style={styles.timeText}>{fmtTime(durMs)}</Text>
      </View>

      {/* Transport controls */}
      <View style={styles.transportRow}>
        <Pressable testID="audio-back-15" onPress={() => seek(-15)} style={styles.iconRound}>
          <Ionicons name="play-back" size={20} color={colors.ink} />
          <Text style={styles.iconLabel}>-15</Text>
        </Pressable>
        <Pressable testID="audio-play" onPress={togglePlay} style={[styles.playBtn, playing && styles.playBtnActive]}>
          <Ionicons name={playing ? 'pause' : 'play'} size={30} color={colors.ink} />
        </Pressable>
        <Pressable testID="audio-fwd-15" onPress={() => seek(15)} style={styles.iconRound}>
          <Ionicons name="play-forward" size={20} color={colors.ink} />
          <Text style={styles.iconLabel}>+15</Text>
        </Pressable>
      </View>
    </View>
  );
}

function VideoPlayer({ url }: { url: string }) {
  const player = useVideoPlayer({ uri: url }, (p) => { p.loop = false; });
  return (
    <View style={styles.videoWrap} testID="video-player">
      <VideoView
        player={player}
        style={styles.videoView}
        allowsFullscreen
        allowsPictureInPicture
        contentFit="contain"
        nativeControls
      />
      <Text style={styles.videoHint}>Tap the video for native controls · pinch to zoom · tap ⇱ to enter fullscreen</Text>
    </View>
  );
}

function FallbackOpen({ url, kind }: { url: string; kind: string }) {
  const [opening, setOpening] = useState(false);
  const label = useMemo(() => (kind === 'pdf' ? 'Open PDF in reader' : 'Open in browser'), [kind]);
  const open = useCallback(async () => {
    setOpening(true);
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      // ignore
    } finally {
      setOpening(false);
    }
  }, [url]);
  return (
    <View style={styles.fallbackWrap} testID="fallback-open">
      <Text style={{ fontSize: 56 }}>{kind === 'pdf' ? '📄' : '📎'}</Text>
      <Text style={styles.fallbackText}>
        {kind === 'pdf'
          ? 'Your ebook / printable is ready to read.'
          : 'This item opens in an in-app browser.'}
      </Text>
      <PastelButton
        tone="dustyLilac"
        label={opening ? 'Opening…' : label}
        onPress={open}
        disabled={opening}
        testID="fallback-open-btn"
      />
      <Text style={styles.fallbackHint}>Your access link is signed and expires in 60 minutes.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  headerTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, flex: 1, textAlign: 'center' },
  errBox: {
    margin: spacing.lg, padding: spacing.lg,
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.deep, alignItems: 'center', ...shadow.card,
  },
  errEmoji: { fontSize: 46 },
  errTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink, marginTop: 8 },
  errText: { fontFamily: font.regular, fontSize: 13, color: colors.ink, opacity: 0.75, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  audioWrap: { alignItems: 'center', paddingTop: spacing.xl, paddingHorizontal: spacing.xl },
  audioArt: {
    width: 220, height: 220, borderRadius: 999,
    backgroundColor: tones.dustyLilac.base, borderWidth: 2, borderColor: tones.dustyLilac.deep,
    alignItems: 'center', justifyContent: 'center', ...shadow.card,
  },
  progressRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch',
    marginTop: spacing.xl,
  },
  timeText: { fontFamily: font.sansBold, fontSize: 11, color: colors.ink, opacity: 0.7, minWidth: 34 },
  progressTrack: {
    flex: 1, height: 6, borderRadius: 999,
    backgroundColor: tones.dustyLilac.wash, borderWidth: 1, borderColor: tones.dustyLilac.border,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: tones.dustyLilac.deep, borderRadius: 999 },
  transportRow: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: spacing.xl },
  iconRound: {
    width: 62, height: 62, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.dustyLilac.border, backgroundColor: '#FFFFFF',
  },
  iconLabel: { fontFamily: font.sansBold, fontSize: 9, color: colors.mist, marginTop: -2 },
  playBtn: {
    width: 84, height: 84, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: tones.dustyLilac.deep, backgroundColor: tones.dustyLilac.base,
    ...shadow.card,
  },
  playBtnActive: { backgroundColor: tones.dustyLilac.deep },
  videoWrap: { flex: 1, padding: spacing.md, alignItems: 'stretch' },
  videoView: { flex: 1, borderRadius: radius.xl, backgroundColor: '#000000', minHeight: 300 },
  videoHint: {
    marginTop: spacing.md, fontFamily: font.sansRegular, fontSize: 11,
    color: colors.mist, textAlign: 'center',
  },
  fallbackWrap: {
    margin: spacing.lg, padding: spacing.xl,
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.border, alignItems: 'center', gap: spacing.md,
    ...shadow.card,
  },
  fallbackText: { fontFamily: font.regular, fontSize: 14, color: colors.ink, textAlign: 'center' },
  fallbackHint: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, fontStyle: 'italic', textAlign: 'center' },
});
