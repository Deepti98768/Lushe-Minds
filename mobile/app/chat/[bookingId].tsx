/**
 * /chat/[bookingId] — real-time chat screen (Phase 3B).
 *
 * - Sky pastel tone (Phase 0 design system).
 * - Header shows peer name/emoji + live window status pill (ticks every second).
 * - Fetches thread + last 50 messages via REST, then upgrades to a WebSocket
 *   for live inbound messages, typing indicators and window transitions.
 * - Composer is only enabled while the session window is open. Camera + gallery
 *   image uploads are supported (5 MB / jpeg-png-webp guard).
 * - Optimistic send with retry chip on failure. Read receipts (✓, ✓✓, ✓✓ read).
 */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';

import {
  API_BASE,
  api,
  Booking,
  ChatMessage,
  ChatThreadResponse,
  ChatWindowStatus,
} from '@/src/api';
import { useAuth } from '@/src/auth';
import { computeWindow, formatCountdown } from '@/src/chatUtils';
import { formatIstTime } from '@/src/bookingUtils';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 30_000;
const TYPING_STOP_DELAY_MS = 3000;
const TYPING_DEBOUNCE_MS = 500;

type OutgoingMsg = ChatMessage & { _tempId?: string; _status?: 'sending' | 'sent' | 'failed' };

export default function ChatScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token, user, hydrated } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [threadRes, setThreadRes] = useState<ChatThreadResponse | null>(null);
  const [messages, setMessages] = useState<OutgoingMsg[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [showPickerSheet, setShowPickerSheet] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [newBelowPill, setNewBelowPill] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const wsAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closedByUserRef = useRef(false);
  const listRef = useRef<FlatList<OutgoingMsg>>(null);
  const nearBottomRef = useRef(true);
  const typingSentRef = useRef(false);
  const typingIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingDebounceRef = useRef<number>(0);
  const peerTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const markReadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const callerRole: 'client' | 'therapist' = user?.role === 'therapist' ? 'therapist' : 'client';
  const userIdRef = useRef<string | null>(null);
  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user?.id]);

  // ---- Peer display (name / emoji) ----
  const peer = useMemo(() => {
    if (!booking) return { name: '…', emoji: '💬' };
    if (callerRole === 'client') {
      return { name: booking.therapist_name, emoji: booking.therapist_emoji };
    }
    return { name: booking.client_display_name || 'Client', emoji: '👤' };
  }, [booking, callerRole]);

  // ---- Window snapshot (live, ticks every second) ----
  const windowSnap = useMemo(() => {
    if (!booking) return null;
    return computeWindow(booking.scheduled_at_iso, booking.duration_min, nowMs);
  }, [booking, nowMs]);

  // ---- Load booking + thread + first page of messages ----
  const initialLoad = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setError(null);
    try {
      const [bRes, tRes, mRes] = await Promise.all([
        api.getBooking(bookingId),
        api.chatThread(bookingId),
        api.chatMessages(bookingId, { limit: 50 }),
      ]);
      setBooking(bRes.booking);
      setThreadRes(tRes);
      setMessages(mRes.messages);
      setHasMoreOlder(mRes.messages.length >= 50);
      // Fire mark-read after settle
      scheduleMarkRead();
    } catch (e: any) {
      setError(e?.message ?? 'Could not load chat');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (!hydrated) return;
    initialLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, bookingId]);

  // ---- 1-second nowMs tick for countdowns ----
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // ---- WebSocket connection with exponential backoff ----
  const connectWs = useCallback(() => {
    if (!token || !bookingId || closedByUserRef.current) return;
    const wsBase = API_BASE.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
    const url = `${wsBase}/api/ws/chat/${encodeURIComponent(bookingId)}?token=${encodeURIComponent(token)}`;
    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;
      ws.onopen = () => {
        wsAttemptRef.current = 0;
        setWsConnected(true);
      };
      ws.onclose = () => {
        setWsConnected(false);
        if (closedByUserRef.current) return;
        // exponential backoff
        const attempt = wsAttemptRef.current + 1;
        wsAttemptRef.current = attempt;
        const delay = Math.min(RECONNECT_BASE_MS * 2 ** (attempt - 1), RECONNECT_MAX_MS);
        reconnectTimerRef.current = setTimeout(connectWs, delay);
      };
      ws.onerror = () => {
        // onclose will fire and drive reconnect
      };
      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(String(evt.data));
          if (data.type === 'message') {
            const m = data.message as ChatMessage;
            // Skip echo of our own message — optimistic bubble + POST response
            // already handle it. Otherwise we'd render it twice.
            if (m.sender_id === userIdRef.current) return;
            setMessages((prev) => {
              if (prev.some((x) => x.id === m.id)) return prev;
              return [...prev, m];
            });
            if (m.sender_role !== callerRole) {
              scheduleMarkRead();
            }
            requestScrollToBottomIfNear();
          } else if (data.type === 'read') {
            const upTo = data.up_to_iso as string;
            const readerRole = data.by as 'client' | 'therapist';
            if (readerRole !== callerRole) {
              // Our own messages have been read by peer
              setMessages((prev) =>
                prev.map((m) =>
                  m.sender_role === callerRole && m.read_at_iso == null
                    ? { ...m, read_at_iso: upTo, delivered_at_iso: m.delivered_at_iso ?? upTo }
                    : m,
                ),
              );
            }
          } else if (data.type === 'typing') {
            if (data.by !== callerRole) {
              setPeerTyping(!!data.is_typing);
              if (peerTypingTimerRef.current) clearTimeout(peerTypingTimerRef.current);
              if (data.is_typing) {
                peerTypingTimerRef.current = setTimeout(
                  () => setPeerTyping(false),
                  TYPING_STOP_DELAY_MS + 500,
                );
              }
            }
          } else if (data.type === 'window') {
            setThreadRes((prev) =>
              prev
                ? {
                    ...prev,
                    window_status: data.status as ChatWindowStatus,
                    seconds_until_open: data.seconds_until_open ?? 0,
                    seconds_until_close: data.seconds_until_close ?? null,
                    can_send: data.status === 'open',
                  }
                : prev,
            );
          }
        } catch {
          // ignore malformed
        }
      };
    } catch {
      // schedule reconnect
      const attempt = wsAttemptRef.current + 1;
      wsAttemptRef.current = attempt;
      const delay = Math.min(RECONNECT_BASE_MS * 2 ** (attempt - 1), RECONNECT_MAX_MS);
      reconnectTimerRef.current = setTimeout(connectWs, delay);
    }
  }, [bookingId, token, callerRole]);

  useEffect(() => {
    if (!token || !bookingId || !hydrated) return;
    closedByUserRef.current = false;
    connectWs();
    return () => {
      closedByUserRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
      if (peerTypingTimerRef.current) clearTimeout(peerTypingTimerRef.current);
      if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [token, bookingId, hydrated, connectWs]);

  // ---- Mark-read (debounced) ----
  const scheduleMarkRead = useCallback(() => {
    if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
    markReadTimerRef.current = setTimeout(async () => {
      try {
        await api.chatMarkRead(bookingId);
      } catch {
        // ignore
      }
    }, 500);
  }, [bookingId]);

  // ---- Load older messages when the user scrolls to the top ----
  const loadOlder = useCallback(async () => {
    if (loadingOlder || !hasMoreOlder || messages.length === 0) return;
    const oldest = messages[0];
    setLoadingOlder(true);
    try {
      const res = await api.chatMessages(bookingId, {
        limit: 50,
        before: oldest.created_at_iso,
      });
      if (res.messages.length === 0) {
        setHasMoreOlder(false);
      } else {
        setMessages((prev) => [...res.messages, ...prev]);
        if (res.messages.length < 50) setHasMoreOlder(false);
      }
    } catch {
      // ignore
    } finally {
      setLoadingOlder(false);
    }
  }, [bookingId, loadingOlder, hasMoreOlder, messages]);

  // ---- Typing events ----
  const sendTyping = useCallback(
    (isTyping: boolean) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      try {
        ws.send(JSON.stringify({ type: 'typing', is_typing: isTyping }));
        typingSentRef.current = isTyping;
      } catch {
        // ignore
      }
    },
    [],
  );

  const onInputChange = useCallback(
    (v: string) => {
      setInput(v);
      const canType = threadRes?.can_send ?? false;
      if (!canType) return;
      const now = Date.now();
      if (v.length > 0) {
        if (!typingSentRef.current && now - typingDebounceRef.current > TYPING_DEBOUNCE_MS) {
          sendTyping(true);
          typingDebounceRef.current = now;
        }
        if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
        typingIdleTimerRef.current = setTimeout(() => {
          sendTyping(false);
        }, TYPING_STOP_DELAY_MS);
      } else {
        if (typingSentRef.current) sendTyping(false);
        if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
      }
    },
    [sendTyping, threadRes?.can_send],
  );

  // ---- Send text ----
  const requestScrollToBottomIfNear = useCallback(() => {
    if (nearBottomRef.current) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 30);
      setNewBelowPill(false);
    } else {
      setNewBelowPill(true);
    }
  }, []);

  const sendText = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    if (!threadRes?.can_send) return;
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: OutgoingMsg = {
      id: tempId,
      _tempId: tempId,
      _status: 'sending',
      booking_id: bookingId,
      sender_id: user?.id ?? '',
      sender_role: callerRole,
      kind: 'text',
      text,
      image_url: null,
      created_at_iso: new Date().toISOString(),
      delivered_at_iso: null,
      read_at_iso: null,
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput('');
    if (typingSentRef.current) sendTyping(false);
    if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
    requestScrollToBottomIfNear();
    setSending(true);
    try {
      const real = await api.chatSendText(bookingId, text);
      setMessages((prev) => prev.map((m) => (m._tempId === tempId ? { ...real } : m)));
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m._tempId === tempId ? { ...m, _status: 'failed' } : m)),
      );
    } finally {
      setSending(false);
    }
  }, [
    bookingId,
    callerRole,
    input,
    requestScrollToBottomIfNear,
    sendTyping,
    sending,
    threadRes?.can_send,
    user?.id,
  ]);

  const retrySend = useCallback(
    async (msg: OutgoingMsg) => {
      if (!msg.text || msg._status !== 'failed') return;
      setMessages((prev) =>
        prev.map((m) => (m._tempId === msg._tempId ? { ...m, _status: 'sending' } : m)),
      );
      try {
        const real = await api.chatSendText(bookingId, msg.text);
        setMessages((prev) =>
          prev.map((m) => (m._tempId === msg._tempId ? { ...real } : m)),
        );
      } catch {
        setMessages((prev) =>
          prev.map((m) => (m._tempId === msg._tempId ? { ...m, _status: 'failed' } : m)),
        );
      }
    },
    [bookingId],
  );

  // ---- Image upload ----
  const uploadImage = useCallback(
    async (uri: string, mimeType?: string): Promise<string> => {
      const form = new FormData();
      const t = (mimeType || 'image/jpeg').toLowerCase();
      const ext = t.includes('png') ? 'png' : t.includes('webp') ? 'webp' : 'jpg';
      if (Platform.OS === 'web') {
        const resp = await fetch(uri);
        const blob = await resp.blob();
        if (blob.size > MAX_IMAGE_BYTES) throw new Error('Image too large (max 5 MB)');
        form.append('file', blob, `photo.${ext}`);
      } else {
        form.append('file', { uri, name: `photo.${ext}`, type: t } as any);
      }
      const res = await fetch(`${API_BASE}/api/chat/${bookingId}/upload-image`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form as any,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || `Upload failed (${res.status})`);
      }
      const j = await res.json();
      return j.image_url as string;
    },
    [bookingId, token],
  );

  const pickAndSend = useCallback(
    async (source: 'camera' | 'library') => {
      setShowPickerSheet(false);
      if (!threadRes?.can_send) return;
      try {
        let picked: ImagePicker.ImagePickerResult;
        if (source === 'camera') {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) return;
          picked = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.8,
          });
        } else {
          picked = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.8,
          });
        }
        if (picked.canceled || !picked.assets?.[0]) return;
        const asset = picked.assets[0];
        // Optimistic bubble
        const tempId = `temp_img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const optimistic: OutgoingMsg = {
          id: tempId,
          _tempId: tempId,
          _status: 'sending',
          booking_id: bookingId,
          sender_id: user?.id ?? '',
          sender_role: callerRole,
          kind: 'image',
          text: null,
          image_url: asset.uri, // local uri for preview
          created_at_iso: new Date().toISOString(),
          delivered_at_iso: null,
          read_at_iso: null,
        };
        setMessages((prev) => [...prev, optimistic]);
        requestScrollToBottomIfNear();
        setUploadingImage(true);
        try {
          const remote = await uploadImage(asset.uri, asset.mimeType ?? 'image/jpeg');
          const real = await api.chatSendImage(bookingId, remote);
          setMessages((prev) => prev.map((m) => (m._tempId === tempId ? { ...real } : m)));
        } catch {
          setMessages((prev) =>
            prev.map((m) => (m._tempId === tempId ? { ...m, _status: 'failed' } : m)),
          );
        } finally {
          setUploadingImage(false);
        }
      } catch {
        setUploadingImage(false);
      }
    },
    [bookingId, callerRole, requestScrollToBottomIfNear, threadRes?.can_send, uploadImage, user?.id],
  );

  // ---- Scroll bookkeeping ----
  const onListScroll = useCallback((e: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const distFromBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height);
    nearBottomRef.current = distFromBottom < 80;
    if (nearBottomRef.current && newBelowPill) setNewBelowPill(false);
    if (contentOffset.y < 40 && hasMoreOlder && !loadingOlder) {
      loadOlder();
    }
  }, [hasMoreOlder, loadOlder, loadingOlder, newBelowPill]);

  // ---- Renderers ----
  const renderStatusPill = () => {
    if (!windowSnap) return null;
    const st = threadRes?.window_status ?? windowSnap.status;
    if (st === 'not_yet') {
      const secs = Math.min(
        windowSnap.secondsUntilOpen,
        threadRes?.seconds_until_open ?? windowSnap.secondsUntilOpen,
      );
      return (
        <View style={[styles.statusPill, { backgroundColor: tones.butter.base, borderColor: tones.butter.deep }]}>
          <Text style={styles.statusPillText}>⏳ Opens in {formatCountdown(secs)}</Text>
        </View>
      );
    }
    if (st === 'open') {
      const secs = windowSnap.secondsUntilClose ?? 0;
      return (
        <View style={[styles.statusPill, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
          <Text style={styles.statusPillText}>🟢 Session in progress · Ends in {formatCountdown(secs)}</Text>
        </View>
      );
    }
    return (
      <View style={[styles.statusPill, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}>
        <Text style={styles.statusPillText}>Session ended · Read-only</Text>
      </View>
    );
  };

  const canSend = (threadRes?.can_send ?? false) && (windowSnap?.status === 'open');
  const windowStatus: ChatWindowStatus = threadRes?.window_status ?? windowSnap?.status ?? 'not_yet';

  // ---- Loading / error states ----
  if (!hydrated) return null;
  if (!token || !user) {
    return (
      <View style={[styles.full, { paddingTop: insets.top + spacing.lg }]}>
        <Text style={styles.err}>Please sign in to open this chat.</Text>
      </View>
    );
  }
  if (loading) {
    return (
      <View style={[styles.full, { paddingTop: insets.top + spacing.lg, alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={[styles.full, { paddingTop: insets.top + spacing.lg }]}>
        <Pressable
          testID="chat-back-err"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
          style={[styles.backBtn, { backgroundColor: tones.sky.base, borderColor: tones.sky.deep, marginHorizontal: spacing.lg }]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </Pressable>
        <Text style={styles.err}>{error}</Text>
        <Pressable onPress={initialLoad} style={[styles.retryBtn, { backgroundColor: tones.sky.base, borderColor: tones.sky.deep }]}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: tones.sky.wash }} testID="chat-screen">
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm, backgroundColor: tones.sky.base, borderBottomColor: tones.sky.deep }]}>
        <Pressable
          testID="chat-back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
          style={[styles.backBtn, { backgroundColor: '#FFFFFF', borderColor: tones.sky.deep }]}
        >
          <Ionicons name="arrow-back" size={18} color={colors.ink} />
        </Pressable>
        <View style={styles.headerBody}>
          <View style={styles.headerNameRow}>
            <Text style={styles.headerEmoji}>{peer.emoji}</Text>
            <Text style={styles.headerName} numberOfLines={1}>{peer.name}</Text>
          </View>
          {renderStatusPill()}
        </View>
      </View>

      {/* Reconnecting banner */}
      {!wsConnected ? (
        <View style={[styles.reconnectBanner, { backgroundColor: tones.cream.base, borderColor: tones.cream.deep }]} testID="chat-reconnecting">
          <ActivityIndicator size="small" color={colors.mist} />
          <Text style={styles.reconnectText}>Reconnecting…</Text>
        </View>
      ) : null}

      {/* Messages */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={listRef}
          testID="chat-messages"
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.md,
            gap: 6,
          }}
          data={messages}
          keyExtractor={(m) => m.id}
          onScroll={onListScroll}
          scrollEventThrottle={100}
          onContentSizeChange={() => {
            if (nearBottomRef.current) listRef.current?.scrollToEnd({ animated: false });
          }}
          ListHeaderComponent={
            loadingOlder ? (
              <View style={{ paddingVertical: 8 }}>
                <ActivityIndicator size="small" color={colors.mist} />
              </View>
            ) : hasMoreOlder ? null : (
              <Text style={styles.historyStart}>— beginning of chat —</Text>
            )
          }
          ListFooterComponent={
            peerTyping ? <TypingBubble emoji={peer.emoji} /> : <View style={{ height: 8 }} />
          }
          renderItem={({ item }) => (
            <MessageBubble
              msg={item}
              mine={item.sender_role === callerRole}
              token={token}
              onRetry={() => retrySend(item)}
            />
          )}
        />

        {/* Floating "new message" pill */}
        {newBelowPill ? (
          <Pressable
            testID="chat-new-pill"
            style={[styles.newPill, { backgroundColor: tones.sky.deep, borderColor: tones.sky.deep }]}
            onPress={() => {
              listRef.current?.scrollToEnd({ animated: true });
              setNewBelowPill(false);
            }}
          >
            <Ionicons name="arrow-down" size={12} color="#FFFFFF" />
            <Text style={styles.newPillText}>New message</Text>
          </Pressable>
        ) : null}

        {/* Composer */}
        {windowStatus === 'closed' ? (
          <View style={[styles.footerNote, { paddingBottom: insets.bottom + spacing.md }]} testID="chat-closed-note">
            <Text style={styles.footerNoteText}>Session ended. You can still read your history here.</Text>
            <Pressable
              testID="chat-rate"
              onPress={() => router.push(`/review/${encodeURIComponent(bookingId as string)}` as any)}
              style={[styles.chatRateBtn, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
            >
              <Text style={styles.chatRateText}>⭐ Rate this session</Text>
            </Pressable>
          </View>
        ) : (
          <View
            style={[
              styles.composer,
              {
                paddingBottom: insets.bottom + 8,
                borderTopColor: tones.sky.deep,
                backgroundColor: '#FFFFFF',
              },
            ]}
          >
            <Pressable
              testID="chat-attach"
              disabled={!canSend || uploadingImage}
              onPress={() => setShowPickerSheet(true)}
              style={[styles.iconBtn, { backgroundColor: tones.sky.base, borderColor: tones.sky.deep, opacity: !canSend ? 0.5 : 1 }]}
            >
              {uploadingImage ? (
                <ActivityIndicator size="small" color={colors.ink} />
              ) : (
                <Ionicons name="image-outline" size={18} color={colors.ink} />
              )}
            </Pressable>
            <TextInput
              testID="chat-input"
              style={[styles.input, { borderColor: tones.sky.border, opacity: canSend ? 1 : 0.6 }]}
              placeholder={
                windowStatus === 'not_yet'
                  ? 'Chat opens 5 min before your session'
                  : 'Type a message…'
              }
              placeholderTextColor={colors.mist}
              value={input}
              onChangeText={onInputChange}
              editable={canSend}
              multiline
              maxLength={2000}
              onSubmitEditing={sendText}
              blurOnSubmit={false}
            />
            <Pressable
              testID="chat-send"
              onPress={sendText}
              disabled={!canSend || !input.trim() || sending}
              style={[
                styles.sendBtn,
                {
                  backgroundColor: canSend && input.trim() ? tones.sky.deep : tones.sky.base,
                  borderColor: tones.sky.deep,
                  opacity: !canSend || !input.trim() ? 0.6 : 1,
                },
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color={colors.ink} />
              ) : (
                <Ionicons name="send" size={16} color={colors.ink} />
              )}
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>

      {/* Picker action sheet */}
      <Modal
        transparent
        visible={showPickerSheet}
        animationType="fade"
        onRequestClose={() => setShowPickerSheet(false)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setShowPickerSheet(false)}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
            <Text style={styles.sheetTitle}>Send a photo</Text>
            <Pressable
              testID="chat-pick-camera"
              onPress={() => pickAndSend('camera')}
              style={[styles.sheetBtn, { backgroundColor: tones.sky.base, borderColor: tones.sky.deep }]}
            >
              <Text style={styles.sheetBtnText}>📸  Take photo</Text>
            </Pressable>
            <Pressable
              testID="chat-pick-gallery"
              onPress={() => pickAndSend('library')}
              style={[styles.sheetBtn, { backgroundColor: tones.sky.base, borderColor: tones.sky.deep }]}
            >
              <Text style={styles.sheetBtnText}>🖼️  From gallery</Text>
            </Pressable>
            <Pressable
              testID="chat-pick-cancel"
              onPress={() => setShowPickerSheet(false)}
              style={[styles.sheetBtn, { backgroundColor: '#FFFFFF', borderColor: colors.mist }]}
            >
              <Text style={[styles.sheetBtnText, { color: colors.mist }]}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

// ---- Message Bubble ----
function MessageBubble({
  msg,
  mine,
  token,
  onRetry,
}: {
  msg: OutgoingMsg;
  mine: boolean;
  token: string | null;
  onRetry: () => void;
}) {
  const bg = mine ? tones.peach.base : '#FFFFFF';
  const border = mine ? tones.peach.deep : tones.sky.border;
  const align = mine ? 'flex-end' : 'flex-start';
  const status = msg._status; // 'sending' | 'failed' | 'sent' | undefined
  const time = formatIstTime(msg.created_at_iso);

  const tickIcon = (() => {
    if (!mine) return null;
    if (status === 'sending') return <Text style={styles.tickText}>⏳</Text>;
    if (status === 'failed') return null;
    if (msg.read_at_iso) {
      return <Text style={[styles.tickText, { color: tones.sky.deep, fontFamily: font.extrabold }]}>✓✓</Text>;
    }
    if (msg.delivered_at_iso) return <Text style={styles.tickText}>✓✓</Text>;
    return <Text style={styles.tickText}>✓</Text>;
  })();

  const isLocalUri =
    msg.kind === 'image' &&
    !!msg.image_url &&
    !msg.image_url.startsWith('/api/');
  const imageSource =
    msg.kind === 'image' && msg.image_url
      ? isLocalUri
        ? { uri: msg.image_url }
        : {
            uri: `${API_BASE}${msg.image_url}`,
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          }
      : null;

  return (
    <View style={{ alignItems: align, marginVertical: 2 }}>
      <View
        testID={`chat-bubble-${msg.id}`}
        style={[
          styles.bubble,
          {
            backgroundColor: bg,
            borderColor: border,
            borderTopRightRadius: mine ? 6 : radius.lg,
            borderTopLeftRadius: mine ? radius.lg : 6,
            maxWidth: '80%',
          },
        ]}
      >
        {msg.kind === 'text' ? (
          <Text style={styles.bubbleText}>{msg.text}</Text>
        ) : imageSource ? (
          <Image
            source={imageSource as any}
            style={styles.bubbleImage}
            contentFit="cover"
            transition={120}
          />
        ) : null}
        <View style={styles.metaRow}>
          <Text style={styles.timeText}>{time}</Text>
          {tickIcon}
        </View>
      </View>
      {status === 'failed' ? (
        <Pressable
          testID={`chat-retry-${msg._tempId}`}
          onPress={onRetry}
          style={[styles.retryChip, { backgroundColor: tones.rose.base, borderColor: tones.rose.deep }]}
        >
          <Ionicons name="refresh" size={12} color={colors.ink} />
          <Text style={styles.retryChipText}>Not sent — tap to retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ---- Typing bubble (3-dot bounce) ----
function TypingBubble({ emoji }: { emoji: string }) {
  const anims = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  useEffect(() => {
    const loops = anims.map((a, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 120),
          Animated.timing(a, { toValue: 1, duration: 300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(a, { toValue: 0, duration: 300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [anims]);
  return (
    <View style={{ alignItems: 'flex-start', marginTop: 4 }} testID="chat-typing">
      <View style={[styles.bubble, styles.typingBubble, { backgroundColor: '#FFFFFF', borderColor: tones.sky.border }]}>
        <Text style={styles.typingEmoji}>{emoji}</Text>
        {anims.map((a, i) => (
          <Animated.View
            key={i}
            style={[
              styles.typingDot,
              {
                backgroundColor: tones.sky.deep,
                transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
                opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1, backgroundColor: tones.sky.wash },
  err: { fontFamily: font.semibold, fontSize: 14, color: '#B04747', textAlign: 'center', marginTop: spacing.lg, paddingHorizontal: spacing.lg },
  retryBtn: {
    marginTop: spacing.md, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1,
  },
  retryText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },

  header: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  headerBody: { flex: 1 },
  headerNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerEmoji: { fontSize: 18 },
  headerName: { flex: 1, fontFamily: font.extrabold, fontSize: 16, color: colors.ink },
  statusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1,
    marginTop: 4,
  },
  statusPillText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },

  reconnectBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: spacing.md, paddingVertical: 6,
    borderBottomWidth: 1,
  },
  reconnectText: { fontFamily: font.semibold, fontSize: 12, color: colors.mist },

  bubble: {
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: radius.lg, borderWidth: 1,
    ...shadow.soft,
  },
  bubbleText: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.ink },
  bubbleImage: {
    width: 220, height: 220, borderRadius: radius.md, backgroundColor: '#F0F0F0',
  },
  metaRow: {
    flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3, alignSelf: 'flex-end',
  },
  timeText: { fontFamily: font.semibold, fontSize: 10, color: colors.mist },
  tickText: { fontFamily: font.bold, fontSize: 11, color: colors.mist },
  retryChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    marginTop: 4, paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 999, borderWidth: 1,
  },
  retryChipText: { fontFamily: font.bold, fontSize: 10, color: colors.ink },
  historyStart: {
    textAlign: 'center', fontFamily: font.semibold, fontSize: 11, color: colors.mist,
    paddingVertical: 8,
  },

  typingBubble: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  typingEmoji: { fontSize: 14, marginRight: 4 },
  typingDot: { width: 6, height: 6, borderRadius: 3 },

  newPill: {
    position: 'absolute',
    bottom: 82, alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 999, borderWidth: 1,
  },
  newPillText: { fontFamily: font.bold, fontSize: 11, color: '#FFFFFF' },

  composer: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
    paddingHorizontal: spacing.md, paddingTop: 8,
    borderTopWidth: 1,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: 40, maxHeight: 120,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 10,
    fontFamily: font.regular, fontSize: 14, color: colors.ink,
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },

  footerNote: {
    paddingHorizontal: spacing.md, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: tones.sky.border,
    alignItems: 'center', backgroundColor: '#FFFFFF',
  },
  footerNoteText: { fontFamily: font.semibold, fontSize: 12, color: colors.mist, paddingVertical: 4 },
  chatRateBtn: {
    marginTop: 6,
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 999, borderWidth: 1,
  },
  chatRateText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },

  sheetOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    padding: spacing.lg,
    borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
    gap: spacing.sm,
  },
  sheetTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, marginBottom: 4 },
  sheetBtn: {
    paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center',
  },
  sheetBtnText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
});
