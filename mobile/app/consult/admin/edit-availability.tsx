import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, AvailabilityConfig, WeeklyRange } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
const DAYS: { key: DayKey; label: string }[] = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];
const BUFFER_OPTIONS = [0, 5, 10, 15, 30];

function isValidHHMM(s: string): boolean {
  return /^\d{2}:\d{2}$/.test(s) && parseInt(s.slice(0, 2), 10) < 24 && parseInt(s.slice(3, 5), 10) < 60;
}
function isValidYMD(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export default function EditAvailabilityScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const params = useLocalSearchParams<{ id?: string }>();
  const therapistId = typeof params.id === 'string' ? params.id : '';

  const [config, setConfig] = useState<AvailabilityConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blackoutInput, setBlackoutInput] = useState('');

  const load = useCallback(async () => {
    if (!therapistId) return;
    setLoading(true);
    try {
      const c = await api.availabilityConfig(therapistId);
      // Ensure all days exist.
      const ws: any = c.weekly_schedule || {};
      DAYS.forEach((d) => { if (!ws[d.key]) ws[d.key] = []; });
      setConfig({ ...c, weekly_schedule: ws });
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load availability.');
    } finally {
      setLoading(false);
    }
  }, [therapistId]);

  useEffect(() => { if (hydrated) load(); }, [load, hydrated]);

  const updateRange = (day: DayKey, idx: number, field: 'start' | 'end', val: string) => {
    if (!config) return;
    const ranges = [...(config.weekly_schedule[day] || [])];
    ranges[idx] = { ...ranges[idx], [field]: val };
    setConfig({ ...config, weekly_schedule: { ...config.weekly_schedule, [day]: ranges } });
  };

  const addRange = (day: DayKey) => {
    if (!config) return;
    const ranges: WeeklyRange[] = [...(config.weekly_schedule[day] || []), { start: '09:00', end: '12:00' }];
    setConfig({ ...config, weekly_schedule: { ...config.weekly_schedule, [day]: ranges } });
  };

  const removeRange = (day: DayKey, idx: number) => {
    if (!config) return;
    const ranges = [...(config.weekly_schedule[day] || [])];
    ranges.splice(idx, 1);
    setConfig({ ...config, weekly_schedule: { ...config.weekly_schedule, [day]: ranges } });
  };

  const addBlackout = () => {
    if (!config) return;
    const d = blackoutInput.trim();
    if (!isValidYMD(d)) { Alert.alert('Use YYYY-MM-DD format'); return; }
    if (config.blackout_dates.includes(d)) { setBlackoutInput(''); return; }
    setConfig({ ...config, blackout_dates: [...config.blackout_dates, d].sort() });
    setBlackoutInput('');
  };

  const removeBlackout = (d: string) => {
    if (!config) return;
    setConfig({ ...config, blackout_dates: config.blackout_dates.filter((x) => x !== d) });
  };

  const onSave = useCallback(async () => {
    if (!config) return;
    // Validate all HH:MM
    for (const d of DAYS) {
      for (const r of config.weekly_schedule[d.key] || []) {
        if (!isValidHHMM(r.start) || !isValidHHMM(r.end)) {
          Alert.alert('Invalid time', `${d.label} has an invalid HH:MM time. Please fix.`);
          return;
        }
      }
    }
    setSaving(true);
    setError(null);
    try {
      await api.availabilityPut(therapistId, {
        timezone: config.timezone || 'Asia/Kolkata',
        weekly_schedule: config.weekly_schedule,
        slot_granularity_min: config.slot_granularity_min || 30,
        buffer_between_sessions_min: config.buffer_between_sessions_min || 0,
        blackout_dates: config.blackout_dates,
        is_active: config.is_active !== false,
      });
      Alert.alert('Saved', 'Availability updated.');
    } catch (e: any) {
      setError(e?.message ?? 'Save failed.');
    } finally {
      setSaving(false);
    }
  }, [config, therapistId]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Owner admin only.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.lavender.wash }]} testID="admin-edit-availability">
      <Stack.Screen options={{ title: 'Edit Availability' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Text style={styles.h1}>EDIT AVAILABILITY</Text>
          <Text style={styles.sub}>Times in Asia/Kolkata (IST). Format: 24-hour HH:MM.</Text>

          {loading || !config ? (
            <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
          ) : (
            <>
              {/* Weekly schedule */}
              {DAYS.map((d) => (
                <View key={d.key} style={styles.dayCard} testID={`day-${d.key}`}>
                  <View style={styles.dayHeader}>
                    <Text style={styles.dayTitle}>{d.label}</Text>
                    <Pressable
                      testID={`add-range-${d.key}`}
                      onPress={() => addRange(d.key)}
                      style={styles.addRangeBtn}
                    >
                      <Ionicons name="add" size={12} color={colors.ink} />
                      <Text style={styles.addRangeText}>Add range</Text>
                    </Pressable>
                  </View>
                  {(config.weekly_schedule[d.key] || []).length === 0 ? (
                    <Text style={styles.dayEmpty}>Off (no time ranges)</Text>
                  ) : (
                    (config.weekly_schedule[d.key] || []).map((r, i) => (
                      <View key={i} style={styles.rangeRow} testID={`range-${d.key}-${i}`}>
                        <TextInput
                          value={r.start}
                          onChangeText={(v) => updateRange(d.key, i, 'start', v)}
                          placeholder="09:00"
                          style={styles.timeInput}
                          testID={`range-${d.key}-${i}-start`}
                        />
                        <Text style={styles.dash}>—</Text>
                        <TextInput
                          value={r.end}
                          onChangeText={(v) => updateRange(d.key, i, 'end', v)}
                          placeholder="17:00"
                          style={styles.timeInput}
                          testID={`range-${d.key}-${i}-end`}
                        />
                        <Pressable
                          testID={`remove-range-${d.key}-${i}`}
                          onPress={() => removeRange(d.key, i)}
                          style={styles.removeBtn}
                        >
                          <Ionicons name="trash-outline" size={12} color="#B04747" />
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>
              ))}

              {/* Buffer */}
              <Text style={styles.sectionH}>BUFFER BETWEEN SESSIONS</Text>
              <View style={styles.chipsRow} testID="buffer-chips">
                {BUFFER_OPTIONS.map((b) => {
                  const active = (config.buffer_between_sessions_min || 0) === b;
                  return (
                    <Pressable
                      key={b}
                      testID={`buffer-${b}`}
                      onPress={() => setConfig({ ...config, buffer_between_sessions_min: b })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? tones.lavender.deep : '#FFFFFF',
                          borderColor: active ? tones.lavender.deep : tones.lavender.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, active && { fontFamily: font.extrabold }]}>
                        {b === 0 ? 'None' : `${b} min`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Blackout dates */}
              <Text style={styles.sectionH}>BLACKOUT DATES</Text>
              <Text style={styles.helpText}>Days this specialist is off — no bookings allowed.</Text>
              <View style={styles.blackoutInputRow}>
                <TextInput
                  testID="blackout-input"
                  value={blackoutInput}
                  onChangeText={setBlackoutInput}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.mist}
                  style={[styles.timeInput, { flex: 1 }]}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable testID="blackout-add" onPress={addBlackout} style={styles.addBlackoutBtn}>
                  <Ionicons name="add" size={14} color={colors.ink} />
                  <Text style={styles.addBlackoutText}>Add</Text>
                </Pressable>
              </View>
              {config.blackout_dates.length === 0 ? (
                <Text style={styles.dayEmpty}>No blackout dates set.</Text>
              ) : (
                <View style={styles.blackoutList}>
                  {config.blackout_dates.map((d) => (
                    <View key={d} style={styles.blackoutPill} testID={`blackout-${d}`}>
                      <Text style={styles.blackoutPillText}>{d}</Text>
                      <Pressable onPress={() => removeBlackout(d)} testID={`blackout-remove-${d}`}>
                        <Ionicons name="close" size={12} color="#B04747" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}

              {error ? <Text style={styles.err}>{error}</Text> : null}

              <PastelButton
                tone="lavender"
                label={saving ? 'Saving…' : 'Save availability'}
                onPress={onSave}
                disabled={saving}
                testID="avail-save-btn"
                style={{ marginTop: spacing.lg }}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 12 },
  h1: { fontFamily: font.extrabold, fontSize: 22, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4, marginBottom: spacing.md },
  dayCard: {
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.lavender.border, padding: spacing.sm, marginBottom: spacing.sm,
    ...shadow.soft,
  },
  dayHeader: { flexDirection: 'row', alignItems: 'center' },
  dayTitle: { flex: 1, fontFamily: font.extrabold, fontSize: 14, color: colors.ink },
  addRangeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, borderWidth: 1,
    borderColor: tones.lavender.deep, backgroundColor: tones.lavender.wash,
  },
  addRangeText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  dayEmpty: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, marginTop: 4, fontStyle: 'italic' },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  timeInput: {
    backgroundColor: tones.cream.wash, borderRadius: radius.md, borderWidth: 1,
    borderColor: tones.lavender.border, paddingHorizontal: 10, paddingVertical: 6,
    fontFamily: font.sans, fontSize: 13, color: colors.ink, minWidth: 74, textAlign: 'center',
  },
  dash: { fontFamily: font.bold, fontSize: 14, color: colors.mist },
  removeBtn: {
    width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FDECEC', borderWidth: 1, borderColor: '#F0BFBF',
  },
  sectionH: {
    marginTop: spacing.lg, fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2,
    color: colors.mist, textTransform: 'uppercase', marginBottom: spacing.sm,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  chipText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  helpText: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, marginBottom: 6 },
  blackoutInputRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  addBlackoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
    borderColor: tones.lavender.deep, backgroundColor: tones.lavender.base,
  },
  addBlackoutText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  blackoutList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  blackoutPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
    borderColor: tones.lavender.border, backgroundColor: '#FFFFFF',
  },
  blackoutPillText: { fontFamily: font.sans, fontSize: 12, color: colors.ink },
});
