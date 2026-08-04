import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import PastelButton from '@/components/PastelButton';
import { api, API_BASE, StoreProduct } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function fullImageUrl(u?: string | null) {
  if (!u) return undefined;
  return u.startsWith('http') ? u : `${API_BASE}${u}`;
}

export default function EditProductScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const params = useLocalSearchParams<{ id?: string; mode?: string }>();
  const isNew = params.mode === 'new' || !params.id;
  const productId = typeof params.id === 'string' ? params.id : null;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInr, setPriceInr] = useState('');
  const [emoji, setEmoji] = useState('');
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [digitalUrl, setDigitalUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(!isNew);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isNew) return;
    if (!productId) return;
    (async () => {
      try {
        const r = await api.storeProduct(productId);
        const p = r.product;
        setTitle(p.title);
        setDescription(p.description || '');
        setPriceInr(String(Math.round(p.price_paise / 100)));
        setEmoji(p.emoji || '');
        setThumbnail(p.thumbnail_image_url || null);
        setDigitalUrl(p.digital_file_url);
        setIsActive(p.is_active);
      } catch (e: any) {
        setError(e?.message ?? 'Could not load product.');
      } finally {
        setLoading(false);
      }
    })();
  }, [isNew, productId]);

  const pickImage = useCallback(async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Please allow photo access to upload a thumbnail.');
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (picked.canceled || !picked.assets?.length) return;
      const asset = picked.assets[0];
      setUploading(true);
      const formData = new FormData();
      // @ts-ignore - React Native FormData shape
      formData.append('file', {
        uri: asset.uri,
        name: asset.fileName ?? `thumb-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      });
      const res = await api.storeAdminUploadImage(formData);
      setThumbnail(res.image_url);
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message ?? 'Try again');
    } finally {
      setUploading(false);
    }
  }, []);

  const onSave = useCallback(async () => {
    const priceNumber = parseInt(priceInr, 10);
    if (!title.trim()) return Alert.alert('Title required');
    if (!Number.isFinite(priceNumber) || priceNumber < 1) return Alert.alert('Enter a valid ₹ price');
    if (!digitalUrl.trim()) return Alert.alert('Digital delivery URL required');

    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        price_paise: priceNumber * 100,
        emoji: emoji.trim() || null,
        thumbnail_image_url: thumbnail || null,
        digital_file_url: digitalUrl.trim(),
        is_active: isActive,
      };
      if (isNew) {
        await api.storeAdminCreate(payload as any);
      } else if (productId) {
        await api.storeAdminUpdate(productId, payload as Partial<StoreProduct>);
      }
      router.replace('/store/admin/manage-products' as any);
    } catch (e: any) {
      setError(e?.message ?? 'Save failed.');
    } finally {
      setSaving(false);
    }
  }, [description, digitalUrl, emoji, isActive, isNew, priceInr, productId, router, thumbnail, title]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <Stack.Screen options={{ title: 'Store Admin' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Admin access only.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]} testID="admin-edit-product">
      <Stack.Screen options={{ title: isNew ? 'Add product' : 'Edit product' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Text style={styles.h1}>{isNew ? 'ADD PRODUCT' : 'EDIT PRODUCT'}</Text>

          {loading ? (
            <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
          ) : (
            <>
              <Text style={styles.label}>Title</Text>
              <TextInput
                testID="edit-title"
                value={title}
                onChangeText={setTitle}
                placeholder="The Warm Parent Handbook"
                placeholderTextColor={colors.mist}
                style={styles.input}
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                testID="edit-description"
                value={description}
                onChangeText={setDescription}
                placeholder="Short warm description shown on the product page"
                placeholderTextColor={colors.mist}
                multiline
                style={[styles.input, styles.inputMulti]}
              />

              <Text style={styles.label}>Price (₹)</Text>
              <TextInput
                testID="edit-price"
                value={priceInr}
                onChangeText={setPriceInr}
                keyboardType="numeric"
                placeholder="299"
                placeholderTextColor={colors.mist}
                style={styles.input}
              />

              <Text style={styles.label}>Fallback emoji (used if no thumbnail)</Text>
              <TextInput
                testID="edit-emoji"
                value={emoji}
                onChangeText={setEmoji}
                placeholder="📗"
                placeholderTextColor={colors.mist}
                style={[styles.input, { maxWidth: 100 }]}
              />

              <Text style={styles.label}>Thumbnail image</Text>
              <View style={styles.thumbRow}>
                <View style={styles.thumbBox}>
                  {thumbnail ? (
                    <Image source={{ uri: fullImageUrl(thumbnail) }} style={styles.thumbImg} />
                  ) : (
                    <Text style={{ fontSize: 32 }}>{emoji || '📦'}</Text>
                  )}
                </View>
                <Pressable
                  testID="edit-pick-image"
                  onPress={pickImage}
                  disabled={uploading}
                  style={[styles.uploadBtn, uploading && { opacity: 0.6 }]}
                >
                  <Ionicons name="cloud-upload-outline" size={14} color={colors.ink} />
                  <Text style={styles.uploadText}>{uploading ? 'Uploading…' : thumbnail ? 'Replace' : 'Upload'}</Text>
                </Pressable>
                {thumbnail ? (
                  <Pressable
                    testID="edit-clear-image"
                    onPress={() => setThumbnail(null)}
                    style={[styles.uploadBtn, { backgroundColor: '#FDECEC', borderColor: '#F0BFBF' }]}
                  >
                    <Ionicons name="close" size={14} color="#B04747" />
                    <Text style={[styles.uploadText, { color: '#B04747' }]}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>

              <Text style={styles.label}>Digital delivery URL</Text>
              <TextInput
                testID="edit-digital-url"
                value={digitalUrl}
                onChangeText={setDigitalUrl}
                placeholder="https://drive.google.com/…"
                placeholderTextColor={colors.mist}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Active</Text>
                  <Text style={styles.switchSub}>Visible in the store when on.</Text>
                </View>
                <Switch
                  testID="edit-is-active"
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ false: '#D6C6E1', true: tones.butter.deep }}
                />
              </View>

              {error ? <Text style={styles.err}>{error}</Text> : null}

              <PastelButton
                tone="butter"
                label={saving ? 'Saving…' : isNew ? 'Create product' : 'Save changes'}
                onPress={onSave}
                disabled={saving}
                testID="edit-save-btn"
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
  h1: { fontFamily: font.extrabold, fontSize: 24, letterSpacing: 1, color: colors.ink },
  label: {
    marginTop: spacing.md,
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.mist,
    textTransform: 'uppercase',
  },
  input: {
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.butter.border,
    padding: spacing.md,
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.ink,
    ...shadow.soft,
  },
  inputMulti: { minHeight: 88, textAlignVertical: 'top' },
  thumbRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  thumbBox: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: tones.butter.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: { width: '100%', height: '100%' },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.butter.deep,
    backgroundColor: '#FFFFFF',
  },
  uploadText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.butter.border,
  },
  switchLabel: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  switchSub: { fontFamily: font.regular, fontSize: 12, color: colors.mist, marginTop: 2 },
  err: {
    marginTop: spacing.md,
    fontFamily: font.semibold,
    fontSize: 13,
    color: '#B04747',
  },
});
