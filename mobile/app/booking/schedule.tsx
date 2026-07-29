/**
 * /booking/schedule — date row + slot grid.
 * Also used as a reusable component through <ScheduleView /> when we need
 * to embed it inside the reschedule modal (Phase 2B-ii).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, Slot } from '@/src/api';
import { saveSelection } from '@/src/bookingStore';
import { dateRowPills, istDateYmd } from '@/src/bookingUtils';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function ScheduleScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { serviceId, therapistId, duration, mode } = useLocalSearchParams<{
    serviceId: string;
    therapistId: string;
    duration: string;
    mode: string;
  }>();

  const durationMin = Number(duration || '30');
  const [selectedDate, setSelectedDate] = useState<string>(istDateYmd(0));
  const [loading, setLoading] = useState(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [pickedIso, setPickedIso] = useState<string | null>(null);

  const dates = useMemo(() => dateRowPills(14), []);

  const loadSlots = useCallback(async () => {
    if (!therapistId) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await api.availability(therapistId, selectedDate, durationMin);
      setSlots(res.slots);
      // If today has no slots left, auto-advance to tomorrow (only once, on mount).
      if (res.slots.length === 0 && selectedDate === istDateYmd(0)) {
        setSelectedDate(istDateYmd(1));
      }
    } catch (e: any) {
      setErr(e?.message ?? 'Could not load slots');
    } finally {
      setLoading(false);
    }
  }, [therapistId, selectedDate, durationMin]);

  useEffect(() => {
    setPickedIso(null);
    loadSlots();
  }, [loadSlots]);

  const cont = useCallback(async () => {
    if (!pickedIso) return;
    await saveSelection({ scheduledAtIso: pickedIso });
    router.push(
      `/booking/review?serviceId=${encodeURIComponent(serviceId as string)}&therapistId=${encodeURIComponent(therapistId as string)}&duration=${duration}&mode=${mode}&scheduledAt=${encodeURIComponent(pickedIso)}` as any,
    );
  }, [pickedIso, router, serviceId, therapistId, duration, mode]);

  return (
    <View style={{ flex: 1, backgroundColor: tones.peach.wash }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.md,
          paddingBottom: 140,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <Pressable
            testID="booking-back"
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: tones.peach.base, borderColor: tones.peach.deep }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <Text style={styles.stepText}>Step 3 of 4</Text>
        </View>

        <Text style={styles.title}>Pick a date & time</Text>
        <Text style={styles.tzNote}>All times shown in IST (Asia/Kolkata)</Text>

        {/* Date row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateRow}
        >
          {dates.map((d) => {
            const active = d.ymd === selectedDate;
            return (
              <Pressable
                key={d.ymd}
                testID={`date-pill-${d.ymd}`}
                onPress={() => setSelectedDate(d.ymd)}
                style={[
                  styles.datePill,
                  {
                    backgroundColor: active ? tones.peach.base : '#FFFFFF',
                    borderColor: active ? tones.peach.deep : tones.peach.border,
                  },
                ]}
              >
                <Text style={[styles.datePillWk, active && { fontFamily: font.extrabold }]}>{d.weekday}</Text>
                <Text style={[styles.datePillNum, active && { fontFamily: font.extrabold }]}>{d.day}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Slots */}
        <View style={{ marginTop: spacing.lg }}>
          {loading ? (
            <ActivityIndicator color={colors.ink} />
          ) : err ? (
            <Text style={styles.err}>{err}</Text>
          ) : slots.length === 0 ? (
            <View style={[styles.empty, { borderColor: tones.peach.border, backgroundColor: '#FFFFFF' }]}>
              <Text style={styles.emptyEmoji}>🌸</Text>
              <Text style={styles.emptyText}>No slots for this day — try another.</Text>
            </View>
          ) : (
            <View style={styles.slotGrid} testID="slot-grid">
              {slots.map((s) => {
                const active = pickedIso === s.start_iso;
                return (
                  <Pressable
                    key={s.start_iso}
                    testID={`slot-${s.start_iso}`}
                    onPress={() => setPickedIso(s.start_iso)}
                    style={[
                      styles.slotChip,
                      {
                        backgroundColor: active ? tones.peach.deep : '#FFFFFF',
                        borderColor: active ? tones.peach.deep : tones.peach.border,
                      },
                    ]}
                  >
                    <Text style={[styles.slotText, active && { color: '#FFFFFF', fontFamily: font.extrabold }]}>
                      {s.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          testID="schedule-continue"
          onPress={cont}
          disabled={!pickedIso}
          style={[
            styles.cta,
            {
              backgroundColor: pickedIso ? tones.peach.deep : '#EED9C4',
              borderColor: tones.peach.deep,
              opacity: pickedIso ? 1 : 0.7,
            },
          ]}
        >
          <Text style={styles.ctaText}>Continue</Text>
          <Ionicons name="arrow-forward" size={16} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  stepText: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.8, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, marginTop: spacing.lg },
  tzNote: { fontFamily: font.semibold, fontSize: 12, color: colors.mist, marginTop: 4 },
  dateRow: { gap: spacing.sm, paddingVertical: spacing.md, paddingRight: spacing.lg },
  datePill: {
    width: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', paddingVertical: 10,
  },
  datePillWk: { fontFamily: font.semibold, fontSize: 11, color: colors.ink, letterSpacing: 0.5 },
  datePillNum: { fontFamily: font.bold, fontSize: 16, color: colors.ink, marginTop: 2 },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1,
    minWidth: 82, alignItems: 'center',
  },
  slotText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  empty: {
    borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg,
    alignItems: 'center', ...shadow.soft,
  },
  emptyEmoji: { fontSize: 32, lineHeight: 36 },
  emptyText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, opacity: 0.75, marginTop: 6 },
  err: { fontFamily: font.semibold, color: '#B04747' },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: tones.peach.border,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  cta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: radius.pill, borderWidth: 1,
  },
  ctaText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
});
