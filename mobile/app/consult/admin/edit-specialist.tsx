import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, SpecialistInput } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function parseCsv(v: string): string[] {
  return v.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

function parseExperienceYears(s?: string): number {
  if (!s) return 0;
  const m = /(\d+)/.exec(s);
  return m ? parseInt(m[1], 10) : 0;
}

export default function EditSpecialistScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const params = useLocalSearchParams<{ id?: string; mode?: string }>();
  const isNew = params.mode === 'new' || !params.id;
  const specialistId = typeof params.id === 'string' ? params.id : null;

  const [fullName, setFullName] = useState('');
  const [titleRole, setTitleRole] = useState('');
  const [yearsExperience, setYearsExperience] = useState('0');
  const [languages, setLanguages] = useState('');
  const [specialities, setSpecialities] = useState('');
  const [shortBio, setShortBio] = useState('');
  const [emoji, setEmoji] = useState('🌸');
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isNew || !specialistId) return;
    (async () => {
      try {
        const r: any = await api.therapist(specialistId);
        const t: any = r;
        setFullName(t.name || '');
        setTitleRole(t.title || '');
        setYearsExperience(String(parseExperienceYears(t.experience)));
        setLanguages((t.languages || []).join(', '));
        setSpecialities((t.specialities || []).join(', '));
        setShortBio(t.bio || '');
        setEmoji(t.emoji_avatar || '🌸');
        setIsActive(t.is_active !== false);
      } catch (e: any) {
        setError(e?.message ?? 'Could not load specialist.');
      } finally {
        setLoading(false);
      }
    })();
  }, [isNew, specialistId]);

  const onSave = useCallback(async () => {
    const yrs = parseInt(yearsExperience || '0', 10);
    if (!fullName.trim()) return Alert.alert('Full name required');
    if (!Number.isFinite(yrs) || yrs < 0) return Alert.alert('Enter valid years of experience');

    setSaving(true);
    setError(null);
    try {
      const payload: SpecialistInput = {
        full_name: fullName.trim(),
        title_role: titleRole.trim(),
        years_experience: yrs,
        languages_spoken: parseCsv(languages),
        specialities: parseCsv(specialities),
        short_bio: shortBio.trim(),
        emoji: emoji.trim() || '🌸',
        is_active: isActive,
      };
      if (isNew) {
        await api.specialistCreate(payload);
      } else if (specialistId) {
        await api.specialistUpdate(specialistId, payload);
      }
      router.replace('/consult/admin/manage-specialists' as any);
    } catch (e: any) {
      setError(e?.message ?? 'Save failed.');
    } finally {
      setSaving(false);
    }
  }, [emoji, fullName, isActive, isNew, languages, router, shortBio, specialistId, specialities, titleRole, yearsExperience]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <Stack.Screen options={{ title: 'LM Consult Admin' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Owner admin only.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.blush.wash }]} testID="admin-edit-specialist">
      <Stack.Screen options={{ title: isNew ? 'Add specialist' : 'Edit specialist' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Text style={styles.h1}>{isNew ? 'ADD SPECIALIST' : 'EDIT SPECIALIST'}</Text>

          {loading ? (
            <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
          ) : (
            <>
              <Text style={styles.label}>Full name</Text>
              <TextInput testID="edit-full-name" value={fullName} onChangeText={setFullName} placeholder="Deepthi Santosh" placeholderTextColor={colors.mist} style={styles.input} />

              <Text style={styles.label}>Title / Role</Text>
              <TextInput testID="edit-title-role" value={titleRole} onChangeText={setTitleRole} placeholder="Child Psychologist, Parenting Coach…" placeholderTextColor={colors.mist} style={styles.input} />

              <Text style={styles.label}>Years of experience</Text>
              <TextInput testID="edit-years" value={yearsExperience} onChangeText={setYearsExperience} keyboardType="numeric" placeholder="6" placeholderTextColor={colors.mist} style={[styles.input, { maxWidth: 120 }]} />

              <Text style={styles.label}>Languages spoken (comma separated)</Text>
              <TextInput testID="edit-languages" value={languages} onChangeText={setLanguages} placeholder="English, Hindi, Telugu, Tamil" placeholderTextColor={colors.mist} style={styles.input} />

              <Text style={styles.label}>Specialities (comma separated)</Text>
              <TextInput testID="edit-specialities" value={specialities} onChangeText={setSpecialities} placeholder="Child Development, Parenting…" placeholderTextColor={colors.mist} style={styles.input} />

              <Text style={styles.label}>Short bio</Text>
              <TextInput testID="edit-bio" value={shortBio} onChangeText={setShortBio} placeholder="A warm, evidence-based counselor…" placeholderTextColor={colors.mist} multiline style={[styles.input, styles.inputMulti]} />

              <Text style={styles.label}>Emoji avatar</Text>
              <TextInput testID="edit-emoji" value={emoji} onChangeText={setEmoji} placeholder="🌸" placeholderTextColor={colors.mist} style={[styles.input, { maxWidth: 100 }]} />

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Active</Text>
                  <Text style={styles.switchSub}>Visible in LM Consult when on.</Text>
                </View>
                <Switch testID="edit-is-active" value={isActive} onValueChange={setIsActive} trackColor={{ false: '#D6C6E1', true: tones.blush.deep }} />
              </View>

              {error ? <Text style={styles.err}>{error}</Text> : null}

              <PastelButton
                tone="blush"
                label={saving ? 'Saving…' : isNew ? 'Create specialist' : 'Save changes'}
                onPress={onSave}
                disabled={saving}
                testID="edit-specialist-save"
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
  h1: { fontFamily: font.extrabold, fontSize: 22, letterSpacing: 1, color: colors.ink },
  label: {
    marginTop: spacing.md, fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2,
    color: colors.mist, textTransform: 'uppercase',
  },
  input: {
    marginTop: 4, backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.blush.border, padding: spacing.md, fontFamily: font.regular,
    fontSize: 14, color: colors.ink, ...shadow.soft,
  },
  inputMulti: { minHeight: 88, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.lg,
    padding: spacing.md, backgroundColor: '#FFFFFF', borderRadius: radius.lg,
    borderWidth: 1, borderColor: tones.blush.border,
  },
  switchLabel: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  switchSub: { fontFamily: font.regular, fontSize: 12, color: colors.mist, marginTop: 2 },
  err: { marginTop: spacing.md, fontFamily: font.semibold, fontSize: 13, color: '#B04747' },
});
