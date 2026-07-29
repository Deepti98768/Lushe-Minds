import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api, GratitudeEntry } from '@/src/api';

const DEVICE_ID_KEY = 'lm_device_id';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatDateHeading = (dateStr: string): string => {
  const t = todayLocal();
  if (dateStr === t) return 'Today';
  const y = new Date(Date.now() - 86400000);
  const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  if (dateStr === yesterday) return 'Yesterday';
  const [yy, mm, dd] = dateStr.split('-').map(Number);
  const d = new Date(yy, mm - 1, dd);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function GratitudeJournalScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const dateKey = useMemo(() => todayLocal(), []);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [savedText, setSavedText] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<GratitudeEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
      if (!id) {
        id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        await AsyncStorage.setItem(DEVICE_ID_KEY, id);
      }
      setDeviceId(id);

      // Load from AsyncStorage first
      try {
        const raw = await AsyncStorage.getItem('gratitude_entries');
        if (raw) {
          const cached: GratitudeEntry[] = JSON.parse(raw);
          setHistory(cached);
          const todayEntry = cached.find((e) => e.client_local_date === dateKey);
          if (todayEntry) {
            setSavedText(todayEntry.text);
            setText(todayEntry.text);
          }
        }
      } catch {
        // ignore
      }

      // Then refresh from backend
      try {
        const remote = await api.listGratitude(id);
        setHistory(remote);
        await AsyncStorage.setItem('gratitude_entries', JSON.stringify(remote));
        const todayEntry = remote.find((e) => e.client_local_date === dateKey);
        if (todayEntry) {
          setSavedText(todayEntry.text);
          setText(todayEntry.text);
        }
      } catch {
        // offline is fine
      } finally {
        setLoading(false);
      }
    })();
  }, [dateKey]);

  const onSave = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || !deviceId) return;
    setSaving(true);
    try {
      await api.saveGratitude({ device_id: deviceId, text: trimmed, client_local_date: dateKey });
      const remote = await api.listGratitude(deviceId);
      setHistory(remote);
      await AsyncStorage.setItem('gratitude_entries', JSON.stringify(remote));
      setSavedText(trimmed);
      setEditing(false);
    } catch {
      // best-effort
    } finally {
      setSaving(false);
    }
  }, [text, deviceId, dateKey]);

  const grouped = useMemo(() => {
    const map = new Map<string, GratitudeEntry[]>();
    for (const e of history) {
      const arr = map.get(e.client_local_date) ?? [];
      arr.push(e);
      map.set(e.client_local_date, arr);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [history]);

  const t = tones.butter;
  const showEditor = editing || savedText === null;

  return (
    <View style={[styles.container, { backgroundColor: t.wash, paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.headerRow}>
        <Pressable
          testID="journal-back"
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: t.base, borderColor: t.deep }]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>GRATITUDE JOURNAL</Text>
          <Text style={styles.title}>Small things, noted 💛</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Today's editor / view */}
          <View style={[styles.todayCard, { backgroundColor: t.base, borderColor: t.border }]}>
            <View style={styles.todayHeader}>
              <Text style={styles.todayLabel}>TODAY</Text>
              {savedText !== null && !editing ? (
                <Pressable
                  testID="journal-edit"
                  onPress={() => setEditing(true)}
                  hitSlop={8}
                  style={styles.editIconBtn}
                >
                  <Ionicons name="pencil" size={14} color={colors.ink} />
                  <Text style={styles.editIconText}>Edit</Text>
                </Pressable>
              ) : null}
            </View>

            {showEditor ? (
              <>
                <TextInput
                  testID="journal-input"
                  value={text}
                  onChangeText={setText}
                  placeholder="Today, I'm grateful for…"
                  placeholderTextColor={colors.mist}
                  multiline
                  style={styles.input}
                  autoFocus={editing}
                />
                <View style={styles.row}>
                  <View style={{ flex: 1 }} />
                  {editing && savedText !== null ? (
                    <Pressable
                      testID="journal-cancel"
                      onPress={() => {
                        setEditing(false);
                        setText(savedText);
                      }}
                      style={styles.cancelBtn}
                    >
                      <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    testID="journal-save"
                    onPress={onSave}
                    disabled={!text.trim() || saving}
                    style={[
                      styles.saveBtn,
                      { backgroundColor: t.deep, borderColor: t.deep, opacity: !text.trim() ? 0.5 : 1 },
                    ]}
                  >
                    {saving ? (
                      <ActivityIndicator color={colors.ink} />
                    ) : (
                      <Text style={styles.saveText}>Save</Text>
                    )}
                  </Pressable>
                </View>
              </>
            ) : (
              <Text style={styles.savedText} testID="journal-saved-today">
                🤍  {savedText}
              </Text>
            )}
          </View>

          {/* History */}
          <View style={{ marginTop: spacing.xl }}>
            <Text style={styles.historyLabel}>YOUR NOTES</Text>
            {loading ? (
              <ActivityIndicator style={{ marginTop: spacing.md }} color={colors.mist} />
            ) : grouped.length === 0 ? (
              <Text style={styles.emptyText}>
                No entries yet. Start with one small thing today.
              </Text>
            ) : (
              grouped.map(([date, entries]) => (
                <View key={date} style={{ marginTop: spacing.md }}>
                  <Text style={styles.dateHeading}>{formatDateHeading(date)}</Text>
                  {entries.map((e) => (
                    <View
                      key={e.id}
                      testID={`journal-entry-${e.id}`}
                      style={[styles.entry, { backgroundColor: '#FFFFFF', borderColor: t.border }]}
                    >
                      <Text style={styles.entryText}>🤍  {e.text}</Text>
                    </View>
                  ))}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: 2 },

  todayCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    ...shadow.soft,
  },
  todayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  todayLabel: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.mist,
  },
  editIconBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  editIconText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  input: {
    minHeight: 96,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F0DFB7',
    padding: spacing.md,
    fontFamily: font.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  saveBtn: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    minWidth: 100,
    alignItems: 'center',
  },
  saveText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  cancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#E4E1DA',
    backgroundColor: '#FFFFFF',
  },
  cancelText: { fontFamily: font.semibold, fontSize: 14, color: colors.mist },
  savedText: { fontFamily: font.semibold, fontStyle: 'italic', fontSize: 16, lineHeight: 24, color: colors.ink },

  historyLabel: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.mist,
  },
  emptyText: {
    marginTop: spacing.md,
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.mist,
  },
  dateHeading: {
    fontFamily: font.bold,
    fontSize: 13,
    color: colors.ink,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  entry: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  entryText: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.ink },
});
