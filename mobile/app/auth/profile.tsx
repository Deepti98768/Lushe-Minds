import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import AppBackground from '@/components/ui/AppBackground';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api, InterestArea } from '@/src/api';
import { useAuth } from '@/src/auth';

const INTEREST_LABEL: Record<InterestArea, { emoji: string; label: string }> = {
  parenting: { emoji: '🌸', label: 'Parenting' },
  relationships: { emoji: '💞', label: 'Relationships' },
  personal_wellness: { emoji: '🪷', label: 'Personal wellness' },
};

const INTEREST_ORDER: InterestArea[] = ['parenting', 'relationships', 'personal_wellness'];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, refresh, signOut, hydrated } = useAuth();

  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [interest, setInterest] = useState<InterestArea | null>(user?.interest_area ?? null);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCrisis, setShowCrisis] = useState(false);

  const openLegal = useCallback((key: 'privacy' | 'terms' | 'refund') => {
    router.push(`/legal/${key}` as any);
  }, [router]);

  const dirty = useMemo(() => {
    if (!user) return false;
    return (
      firstName.trim() !== (user.first_name ?? '') ||
      (lastName.trim() || null) !== (user.last_name ?? null) ||
      interest !== (user.interest_area ?? null)
    );
  }, [user, firstName, lastName, interest]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }, [router]);

  const save = useCallback(async () => {
    if (!user || !dirty) return;
    setSaving(true);
    setError(null);
    try {
      const patch: Record<string, unknown> = {};
      if (firstName.trim() !== (user.first_name ?? '')) patch.first_name = firstName.trim();
      if ((lastName.trim() || null) !== (user.last_name ?? null)) {
        patch.last_name = lastName.trim() || null;
      }
      if (interest !== (user.interest_area ?? null) && interest) patch.interest_area = interest;
      await api.patchMe(patch);
      await refresh();
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1600);
    } catch (e: any) {
      setError(String(e?.message ?? 'Could not save changes.'));
    } finally {
      setSaving(false);
    }
  }, [user, dirty, firstName, lastName, interest, refresh]);

  const confirmSignOut = useCallback(() => {
    const doSignOut = async () => {
      setSigningOut(true);
      try {
        await signOut();
      } finally {
        setSigningOut(false);
        router.replace('/(tabs)');
      }
    };

    const message =
      "You'll return to guest mode. Your saved journey stays safe and will come back when you sign in.";

    // On web, Alert.alert only renders the message + a single "OK", the
    // destructive callback never fires. Use window.confirm as a fallback.
    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' && window.confirm(`Sign out?\n\n${message}`);
      if (ok) void doSignOut();
      return;
    }

    Alert.alert('Sign out?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: doSignOut },
    ]);
  }, [signOut, router]);

  if (!hydrated) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!user) {
    // Guest, send them to welcome instead of stranding them here.
    return (
      <LinearGradient
        colors={[tones.cream.base, tones.blush.wash]}
        style={{ flex: 1 }}
      >
        <View style={[styles.emptyWrap, { paddingTop: insets.top + spacing.xl }]}>
          <Text style={styles.emptyTitle}>{"You're browsing as guest"}</Text>
          <Text style={styles.emptySub}>Sign in to save your journey across devices.</Text>
          <Pressable
            testID="profile-guest-signin"
            onPress={() => router.replace('/auth/welcome')}
            style={[styles.primaryBtn, { backgroundColor: tones.blush.deep, borderColor: tones.blush.deep }]}
          >
            <Text style={styles.primaryText}>Sign in</Text>
          </Pressable>
          <Pressable testID="profile-guest-close" onPress={close} style={styles.skipBtn}>
            <Text style={styles.skipText}>Back</Text>
          </Pressable>
        </View>
      </LinearGradient>
    );
  }

  const initial = (user.first_name?.[0] ?? '').toUpperCase() || '🌸';
  const isTherapist = user.role === 'therapist';
  const isOwnerAdmin = (user.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';

  return (
    <AppBackground style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            padding: spacing.lg,
            paddingTop: insets.top + spacing.md,
            paddingBottom: 120,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <Pressable
              testID="profile-back"
              onPress={close}
              style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
          <Text style={styles.title}>YOUR PROFILE</Text>
          </View>

          {/* Avatar + role pill */}
          <View style={styles.avatarWrap}>
            <View style={[styles.avatarBig, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}>
              <Text style={styles.avatarBigText}>{initial}</Text>
            </View>
            <Text style={styles.avatarName} testID="profile-name">
              {`${user.first_name}${user.last_name ? ' ' + user.last_name : ''}`.trim() || 'Friend'}
            </Text>
            <View
              style={[
                styles.rolePill,
                isTherapist
                  ? { backgroundColor: tones.lavender.base, borderColor: tones.lavender.deep }
                  : { backgroundColor: tones.sage.base, borderColor: tones.sage.deep },
              ]}
              testID="profile-role-pill"
            >
              <Text style={styles.rolePillText}>
                {isTherapist ? '👩‍⚕️ Therapist' : '🌱 Client'}
              </Text>
            </View>
          </View>

          {/* Editable card */}
          <View style={styles.card}>
            <Text style={styles.sectionEyebrow}>YOUR NAME</Text>
            <TextInput
              testID="profile-first-name"
              value={firstName}
              onChangeText={setFirstName}
              placeholder="First name"
              placeholderTextColor={colors.mist}
              autoCapitalize="words"
              style={styles.input}
              maxLength={80}
            />
            <TextInput
              testID="profile-last-name"
              value={lastName ?? ''}
              onChangeText={setLastName}
              placeholder="Last name (optional)"
              placeholderTextColor={colors.mist}
              autoCapitalize="words"
              style={styles.input}
              maxLength={80}
            />

          {/* Read-only identifiers */}
            <Text style={[styles.sectionEyebrow, { marginTop: spacing.md }]}>SIGN-IN DETAILS</Text>
            {user.email ? (
              <View style={styles.readRow} testID="profile-email">
                <Ionicons name="mail-outline" size={16} color={colors.mist} />
                <Text style={styles.readText}>{user.email}</Text>
              </View>
            ) : null}
            {user.phone ? (
              <View style={styles.readRow} testID="profile-phone">
                <Ionicons name="call-outline" size={16} color={colors.mist} />
                <Text style={styles.readText}>{user.phone}</Text>
              </View>
            ) : null}
            {!user.email && !user.phone ? (
              <Text style={styles.readTextMuted}>No sign-in identifier on file.</Text>
            ) : null}

            {/* Interest area, hide for therapist accounts */}
            {!isTherapist ? (
              <>
                <Text style={[styles.sectionEyebrow, { marginTop: spacing.md }]}>
                  WHAT BRINGS YOU HERE
                </Text>
                <View style={styles.chipsRow} testID="profile-interest-chips">
                  {INTEREST_ORDER.map((k) => {
                    const active = interest === k;
                    const meta = INTEREST_LABEL[k];
                    return (
                      <Pressable
                        key={k}
                        testID={`profile-interest-${k}`}
                        onPress={() => setInterest(k)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? tones.lavender.base : '#FFFFFF',
                            borderColor: active ? tones.lavender.deep : tones.lavender.border,
                          },
                        ]}
                      >
                        <Text style={styles.chipText}>
                          {meta.emoji}  {meta.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {savedFlash ? (
              <Text style={styles.savedText} testID="profile-saved">Saved ✓</Text>
            ) : null}

            <Pressable
              testID="profile-save"
              onPress={save}
              disabled={!dirty || saving}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: dirty ? tones.blush.deep : '#F1E6E8',
                  borderColor: tones.blush.deep,
                  opacity: !dirty || saving ? 0.6 : 1,
                  marginTop: spacing.md,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator color={colors.ink} />
              ) : (
                <Text style={styles.primaryText}>Save changes</Text>
              )}
            </Pressable>
          </View>

          {/* My Bookings removed for V1, Consult flow is disabled. */}

          {/* My Store Orders */}
          <Pressable
            testID="profile-my-orders"
            onPress={() => router.push('/store/orders' as any)}
            style={({ pressed }) => [
              styles.linkRow,
              {
                backgroundColor: tones.butter.base,
                borderColor: tones.butter.deep,
                transform: [{ scale: pressed ? 0.99 : 1 }],
              },
            ]}
          >
            <View style={[styles.linkRowIcon, { backgroundColor: tones.butter.wash, borderColor: tones.butter.deep }]}>
              <Text style={{ fontSize: 18 }}>📦</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkRowTitle}>My Orders</Text>
              <Text style={styles.linkRowSub}>Access your LM Store purchases</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink} />
          </Pressable>

          {/* LM PLUS Membership link */}
          <Pressable
            testID="profile-lm-plus"
            onPress={() => router.push('/subscription/plan' as any)}
            style={({ pressed }) => [
              styles.linkRow,
              {
                backgroundColor: tones.dustyLilac.base,
                borderColor: tones.dustyLilac.deep,
                transform: [{ scale: pressed ? 0.99 : 1 }],
              },
            ]}
          >
            <View style={[styles.linkRowIcon, { backgroundColor: tones.dustyLilac.wash, borderColor: tones.dustyLilac.deep }]}>
              <Text style={{ fontSize: 18 }}>⭐</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkRowTitle}>LM PLUS Subscription</Text>
              <Text style={styles.linkRowSub}>₹399/mo · 15% off store · Exclusive content library</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink} />
          </Pressable>

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-store-admin"
              onPress={() => router.push('/store/admin/manage-products' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.mint.base,
                  borderColor: tones.mint.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.mint.wash, borderColor: tones.mint.deep }]}>
                <Text style={{ fontSize: 18 }}>🛠️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Store Admin</Text>
                <Text style={styles.linkRowSub}>Manage LM Store products &amp; orders</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-category-admin"
              onPress={() => router.push('/store/admin/manage-categories' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.butter.base,
                  borderColor: tones.butter.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.butter.wash, borderColor: tones.butter.deep }]}>
                <Text style={{ fontSize: 18 }}>🏷️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Category Admin</Text>
                <Text style={styles.linkRowSub}>Organize Store into shoppable groups</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-lmplus-categories-admin"
              onPress={() => router.push('/plus/admin/manage-categories' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.lavender.base,
                  borderColor: tones.lavender.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.lavender.wash, borderColor: tones.lavender.deep }]}>
                <Text style={{ fontSize: 18 }}>🗂️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>LM Plus Categories</Text>
                <Text style={styles.linkRowSub}>Manage the library category tree</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-content-admin"
              onPress={() => router.push('/plus/admin/manage-content' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.dustyLilac.base,
                  borderColor: tones.dustyLilac.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.dustyLilac.wash, borderColor: tones.dustyLilac.deep }]}>
                <Text style={{ fontSize: 18 }}>📚</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>LM Plus Content</Text>
                <Text style={styles.linkRowSub}>Add & manage videos, audio, PDFs, articles</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {/* V1 launch: LM Consult + Availability admin hidden (Consult tab is off).
              Un-comment when Consult is re-enabled in V2.

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-consult-admin"
              onPress={() => router.push('/consult/admin/manage-specialists' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.blush.base,
                  borderColor: tones.blush.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.blush.wash, borderColor: tones.blush.deep }]}>
                <Text style={{ fontSize: 18 }}>👩‍⚕️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>LM Consult Admin</Text>
                <Text style={styles.linkRowSub}>Manage specialists &amp; profiles</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-availability-admin"
              onPress={() => router.push('/consult/admin/manage-availability' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.lavender.base,
                  borderColor: tones.lavender.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.lavender.wash, borderColor: tones.lavender.deep }]}>
                <Text style={{ fontSize: 18 }}>🗓️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Availability Admin</Text>
                <Text style={styles.linkRowSub}>Set weekly schedules &amp; blackout dates</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}
          */}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-sos-admin"
              onPress={() => router.push('/parents/admin/manage-sos' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.peach.base,
                  borderColor: tones.peach.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.peach.wash, borderColor: tones.peach.deep }]}>
                <Text style={{ fontSize: 18 }}>🚨</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>SOS Scripts Admin</Text>
                <Text style={styles.linkRowSub}>Manage 10-second calm scripts for parents</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-poll-admin"
              onPress={() => router.push('/parents/admin/manage-polls' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.dustyLilac.base,
                  borderColor: tones.dustyLilac.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.dustyLilac.wash, borderColor: tones.dustyLilac.deep }]}>
                <Text style={{ fontSize: 18 }}>📊</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Daily Poll Admin</Text>
                <Text style={styles.linkRowSub}>Manage the daily parent poll pool</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-reflection-admin"
              onPress={() => router.push('/parents/admin/manage-reflections' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.blush.base,
                  borderColor: tones.blush.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.blush.wash, borderColor: tones.blush.deep }]}>
                <Text style={{ fontSize: 18 }}>🌸</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Reflection Admin</Text>
                <Text style={styles.linkRowSub}>Manage the 1-minute reflection prompts</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-age-guides-admin"
              onPress={() => router.push('/parents/admin/manage-age-guides' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.sky.base,
                  borderColor: tones.sky.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.sky.wash, borderColor: tones.sky.deep }]}>
                <Text style={{ fontSize: 18 }}>🧠</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Age Guides Admin</Text>
                <Text style={styles.linkRowSub}>Manage age-based behaviour tips</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-stress-check-admin"
              onPress={() => router.push('/parents/admin/manage-stress-check' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.apricot.base,
                  borderColor: tones.apricot.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.apricot.wash, borderColor: tones.apricot.deep }]}>
                <Text style={{ fontSize: 18 }}>🌷</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Stress Check Admin</Text>
                <Text style={styles.linkRowSub}>Manage parenting stress check questions</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-milestones-admin"
              onPress={() => router.push('/parents/admin/manage-milestones' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.sage.base,
                  borderColor: tones.sage.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.sage.wash, borderColor: tones.sage.deep }]}>
                <Text style={{ fontSize: 18 }}>🌱</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Milestones Admin</Text>
                <Text style={styles.linkRowSub}>Manage child milestone checklist items</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {isOwnerAdmin ? (
            <Pressable
              testID="profile-legal-admin"
              onPress={() => router.push('/legal/admin/edit-legal' as any)}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  backgroundColor: tones.dustyLilac.base,
                  borderColor: tones.dustyLilac.deep,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
              ]}
            >
              <View style={[styles.linkRowIcon, { backgroundColor: tones.dustyLilac.wash, borderColor: tones.dustyLilac.deep }]}>
                <Text style={{ fontSize: 18 }}>📝</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkRowTitle}>Edit Legal Docs</Text>
                <Text style={styles.linkRowSub}>Privacy · T&amp;C · Refund policy</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          ) : null}

          {/* Legal & Support */}
          <Text style={styles.legalHeader}>LEGAL & SUPPORT</Text>
          <View style={styles.legalCard}>
            <LegalRow
              testID="profile-legal-privacy"
              icon="📄"
              label="Privacy Policy"
              tone={tones.sky}
              onPress={() => openLegal('privacy')}
            />
            <LegalRow
              testID="profile-legal-terms"
              icon="📜"
              label="Terms of Service"
              tone={tones.mint}
              onPress={() => openLegal('terms')}
            />
            <LegalRow
              testID="profile-legal-refund"
              icon="💸"
              label="Refund & Cancellation Policy"
              tone={tones.apricot}
              onPress={() => openLegal('refund')}
            />
            <LegalRow
              testID="profile-legal-crisis"
              icon="📞"
              label="Crisis Support"
              tone={tones.rose}
              onPress={() => setShowCrisis(true)}
              last
            />
          </View>

          {/* Sign out */}
          <Pressable
            testID="profile-signout"
            onPress={confirmSignOut}
            disabled={signingOut}
            style={[
              styles.signoutBtn,
              { backgroundColor: '#FFFFFF', borderColor: '#E5B4B4', opacity: signingOut ? 0.6 : 1 },
            ]}
          >
            {signingOut ? (
              <ActivityIndicator color="#B04747" />
            ) : (
              <>
                <Ionicons name="log-out-outline" size={18} color="#B04747" />
                <Text style={styles.signoutText}>Sign out</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.footer}>
            LUSHE MINDS · {user.role} account · Member since {user.created_at?.slice(0, 10)}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Crisis Support modal */}
      <Modal
        transparent
        visible={showCrisis}
        animationType="fade"
        onRequestClose={() => setShowCrisis(false)}
      >
        <Pressable style={styles.crisisOverlay} onPress={() => setShowCrisis(false)}>
          <Pressable style={[styles.crisisSheet, { paddingBottom: insets.bottom + spacing.md }]}>
            <Text style={styles.crisisTitle}>Crisis Support · India</Text>
            <Text style={styles.crisisSub}>You&apos;re not alone. Reach out, help is a call away.</Text>
            {CRISIS_LINES.map((line) => (
              <Pressable
                key={line.name}
                testID={`crisis-${line.name.toLowerCase().replace(/[^a-z]/g, '')}`}
                onPress={() => Linking.openURL(`tel:${line.tel}`)}
                style={[styles.crisisRow, { backgroundColor: tones.rose.base, borderColor: tones.rose.deep }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.crisisName}>{line.name}</Text>
                  <Text style={styles.crisisNumber}>{line.display}</Text>
                </View>
                <Ionicons name="call" size={18} color={colors.ink} />
              </Pressable>
            ))}
            <Pressable
              testID="crisis-close"
              onPress={() => setShowCrisis(false)}
              style={[styles.crisisRow, { backgroundColor: '#FFFFFF', borderColor: colors.mist, justifyContent: 'center' }]}
            >
              <Text style={[styles.crisisName, { color: colors.mist }]}>Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </AppBackground>
  );
}

const CRISIS_LINES: { name: string; tel: string; display: string }[] = [
  { name: 'iCall',      tel: '9152987821',   display: '+91 9152 987 821' },
  { name: 'Vandrevala', tel: '18602662345',  display: '1860-2662-345' },
  { name: 'AASRA',      tel: '9820466726',   display: '+91 9820 466 726' },
  { name: 'Emergency',  tel: '112',          display: '112' },
];

function LegalRow({
  icon, label, tone, onPress, testID, last,
}: { icon: string; label: string; tone: any; onPress: () => void; testID: string; last?: boolean }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        legalRowStyles.row,
        { borderBottomColor: last ? 'transparent' : 'rgba(0,0,0,0.05)', opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[legalRowStyles.iconWrap, { backgroundColor: tone.base, borderColor: tone.deep }]}>
        <Text style={legalRowStyles.iconEmoji}>{icon}</Text>
      </View>
      <Text style={legalRowStyles.label}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.mist} />
    </Pressable>
  );
}

const legalRowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingVertical: 12, paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  iconWrap: {
    width: 34, height: 34, borderRadius: 17, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  iconEmoji: { fontSize: 16 },
  label: { flex: 1, fontFamily: font.semibold, fontSize: 14, color: colors.ink },
});

const styles = StyleSheet.create({
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyWrap: { flex: 1, paddingHorizontal: spacing.lg, alignItems: 'center' },
  emptyTitle: {
    fontFamily: font.extrabold,
    fontSize: 22,
    color: colors.ink,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
  emptySub: {
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.ink,
    opacity: 0.75,
    textAlign: 'center',
    marginTop: spacing.sm,
  },

  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink },

  avatarWrap: { alignItems: 'center', marginBottom: spacing.lg },
  avatarBig: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.soft,
  },
  avatarBigText: { fontFamily: font.extrabold, fontSize: 30, color: colors.ink },
  avatarName: {
    fontFamily: font.extrabold,
    fontSize: 18,
    color: colors.ink,
    marginTop: spacing.sm,
  },
  rolePill: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  rolePillText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.blush.border,
    padding: spacing.lg,
    ...shadow.soft,
  },
  sectionEyebrow: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.6,
    color: colors.mist,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: tones.cream.wash,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F0DFB7',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: font.semibold,
    fontSize: 15,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  readRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  readText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  readTextMuted: {
    fontFamily: font.regular,
    fontSize: 13,
    color: colors.mist,
    fontStyle: 'italic',
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },

  errorText: {
    marginTop: spacing.sm,
    fontFamily: font.semibold,
    fontSize: 13,
    color: '#B04747',
  },
  savedText: {
    marginTop: spacing.sm,
    fontFamily: font.bold,
    fontSize: 13,
    color: '#2E7D5B',
    textAlign: 'center',
  },
  primaryBtn: {
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  signoutBtn: {
    marginTop: spacing.md,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  signoutText: { fontFamily: font.bold, fontSize: 14, color: '#B04747' },
  linkRow: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    ...shadow.soft,
  },
  linkRowIcon: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  linkRowTitle: { fontFamily: font.extrabold, fontSize: 15, color: colors.ink },
  linkRowSub: { fontFamily: font.semibold, fontSize: 12, color: colors.ink, opacity: 0.7, marginTop: 2 },
  skipBtn: { marginTop: spacing.md, paddingVertical: 12, alignItems: 'center' },
  skipText: {
    fontFamily: font.semibold,
    fontSize: 13,
    color: colors.mist,
    textDecorationLine: 'underline',
  },
  footer: {
    marginTop: spacing.xl,
    fontFamily: font.regular,
    fontSize: 11,
    color: colors.mist,
    textAlign: 'center',
  },
  legalHeader: {
    marginTop: spacing.xl,
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.6,
    color: colors.mist,
    marginBottom: spacing.sm,
    paddingHorizontal: 4,
  },
  legalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.blush.border,
    overflow: 'hidden',
    ...shadow.soft,
  },
  crisisOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  crisisSheet: {
    backgroundColor: '#FFFFFF',
    padding: spacing.lg,
    borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
    gap: spacing.sm,
  },
  crisisTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink },
  crisisSub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginBottom: 4 },
  crisisRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingHorizontal: spacing.md, paddingVertical: 12,
    borderRadius: radius.lg, borderWidth: 1,
  },
  crisisName: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink },
  crisisNumber: { fontFamily: font.semibold, fontSize: 12, color: colors.ink, opacity: 0.75, marginTop: 2 },
});
