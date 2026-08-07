import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import * as DocumentPicker from 'expo-document-picker';

type ContentType = 'audio' | 'video' | 'pdf' | 'image';
type CategoryContentType = ContentType | 'mixed';

const EXT_BY_TYPE: Record<CategoryContentType, string[]> = {
  audio: ['mp3', 'm4a', 'aac', 'wav'],
  video: ['mp4', 'mov', 'm4v'],
  pdf: ['pdf', 'epub'],
  image: ['jpg', 'jpeg', 'png', 'webp'],
  mixed: ['mp3', 'm4a', 'aac', 'wav', 'mp4', 'mov', 'm4v', 'pdf', 'epub', 'jpg', 'jpeg', 'png', 'webp'],
};

function bytesFmt(n?: number | null): string {
  if (!n || n < 1024) return `${n ?? 0} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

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
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [digitalUrl, setDigitalUrl] = useState('');
  const [contentType, setContentType] = useState<ContentType | null>(null);
  const [contentMeta, setContentMeta] = useState<{ filename?: string; size?: number } | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [availableFrom, setAvailableFrom] = useState('');
  const [categories, setCategories] = useState<{ id: string; name: string; icon_emoji?: string | null; content_type?: string | null }[]>([]);

  const [loading, setLoading] = useState(!isNew);
  const [uploading, setUploading] = useState(false);
  const [uploadingContent, setUploadingContent] = useState(false);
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
        setImageUrls(p.image_urls || (p.thumbnail_image_url ? [p.thumbnail_image_url] : []));
        setDigitalUrl((p as any).content_url || p.digital_file_url || '');
        setContentType(((p as any).content_type as any) || null);
        setIsActive(p.is_active);
        setCategoryId(p.category_id || null);
        setAvailableFrom(p.available_from_iso || '');
      } catch (e: any) {
        setError(e?.message ?? 'Could not load product.');
      } finally {
        setLoading(false);
      }
    })();
  }, [isNew, productId]);

  useEffect(() => {
    // Load categories once for the dropdown.
    (async () => {
      try {
        const r = await api.storeCategoriesList();
        setCategories(r.categories);
      } catch {
        /* no-op */
      }
    })();
  }, []);

  const pickImage = useCallback(async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permission needed',
          perm.canAskAgain
            ? 'Please allow photo access to upload gallery images.'
            : 'Photo access is blocked. Enable it in Settings → Apps → Expo Go → Permissions.',
        );
        return;
      }
      const remaining = Math.max(1, 5 - imageUrls.length);
      // expo-image-picker v17: `allowsEditing` is INCOMPATIBLE with `allowsMultipleSelection`.
      // Setting both makes the picker refuse to open silently. Multi-select wins for gallery uploads.
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: (['images'] as unknown as ImagePicker.MediaTypeOptions),
        quality: 0.85,
        allowsMultipleSelection: true,
        selectionLimit: remaining,
      });
      if (picked.canceled || !picked.assets?.length) return;
      setUploading(true);
      let added = 0;
      for (const asset of picked.assets) {
        if (imageUrls.length + added >= 5) break;
        const guessedName = asset.fileName
          ?? (asset.uri ? asset.uri.split('/').pop() : null)
          ?? `thumb-${Date.now()}-${added}.jpg`;
        const guessedType =
          asset.mimeType
          || (guessedName.toLowerCase().endsWith('.png') ? 'image/png'
            : guessedName.toLowerCase().endsWith('.webp') ? 'image/webp'
            : 'image/jpeg');
        const formData = new FormData();
        if (Platform.OS === 'web') {
          // Browsers cannot serialise `{uri, name, type}` — fetch the blob first.
          const resp = await fetch(asset.uri);
          const blob = await resp.blob();
          formData.append('file', blob, guessedName);
        } else {
          // @ts-ignore - React Native FormData shape ({ uri, name, type })
          formData.append('file', { uri: asset.uri, name: guessedName, type: guessedType });
        }
        try {
          const res = await api.storeAdminUploadFile(formData);
          setImageUrls((prev) => (prev.length >= 5 ? prev : [...prev, res.url]));
          setThumbnail((cur) => cur || res.url);
          added += 1;
        } catch (e: any) {
          Alert.alert('Upload failed', String(e?.message ?? 'Try again'));
          break;
        }
      }
      if (added === 0 && !picked.canceled) {
        Alert.alert('No images uploaded', 'Please try again or pick a smaller image.');
      }
    } catch (e: any) {
      Alert.alert('Image picker failed', String(e?.message ?? 'Try again'));
    } finally {
      setUploading(false);
    }
  }, [imageUrls.length]);

  // Category's declared content_type — informs the file picker filter.
  const categoryContentType: CategoryContentType = useMemo(() => {
    const cat = categories.find((c) => c.id === categoryId);
    const t = (cat?.content_type as CategoryContentType | undefined) || 'mixed';
    return (['audio', 'video', 'pdf', 'image', 'mixed'] as const).includes(t as any) ? t : 'mixed';
  }, [categories, categoryId]);

  const pickContent = useCallback(async () => {
    setError(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        multiple: false,
        copyToCacheDirectory: true,
        type: '*/*',
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const nameLower = (asset.name || '').toLowerCase();
      const dot = nameLower.lastIndexOf('.');
      const ext = dot >= 0 ? nameLower.slice(dot + 1) : '';
      const allowed = EXT_BY_TYPE[categoryContentType];
      if (!allowed.includes(ext)) {
        Alert.alert(
          'Wrong file type',
          `This category expects ${categoryContentType.toUpperCase()} files. Allowed: ${allowed.join(', ')}`,
        );
        return;
      }
      setUploadingContent(true);
      const formData = new FormData();
      if (Platform.OS === 'web') {
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        formData.append('file', blob, asset.name);
      } else {
        // @ts-ignore - React Native FormData shape
        formData.append('file', {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType || 'application/octet-stream',
        });
      }
      const uploaded = await api.storeAdminUploadFile(formData);
      setDigitalUrl(uploaded.url);
      setContentType(uploaded.file_type);
      setContentMeta({ filename: uploaded.filename, size: uploaded.size });
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message ?? 'Try again');
    } finally {
      setUploadingContent(false);
    }
  }, [categoryContentType]);

  const removeImage = useCallback((url: string) => {
    setImageUrls((prev) => prev.filter((u) => u !== url));
    setThumbnail((cur) => (cur === url ? (imageUrls.filter((u) => u !== url)[0] || null) : cur));
  }, [imageUrls]);

  const onSave = useCallback(async () => {
    const priceNumber = parseInt(priceInr, 10);
    if (!title.trim()) return Alert.alert('Title required');
    if (!Number.isFinite(priceNumber) || priceNumber < 1) return Alert.alert('Enter a valid ₹ price');
    if (!digitalUrl.trim()) return Alert.alert('Upload the product content file first.');

    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        price_paise: priceNumber * 100,
        emoji: emoji.trim() || null,
        thumbnail_image_url: thumbnail || (imageUrls[0] ?? null),
        image_urls: imageUrls,
        digital_file_url: digitalUrl.trim(),
        content_url: digitalUrl.trim(),
        content_type: contentType,
        is_active: isActive,
        category_id: categoryId,
        available_from_iso: availableFrom.trim() || null,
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
  }, [availableFrom, categoryId, contentType, description, digitalUrl, emoji, imageUrls, isActive, isNew, priceInr, productId, router, thumbnail, title]);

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

              <Text style={styles.label}>Category</Text>
              <View style={styles.catRow} testID="edit-product-cat-row">
                <Pressable
                  testID="edit-cat-none"
                  onPress={() => setCategoryId(null)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: !categoryId ? tones.butter.deep : '#FFFFFF',
                      borderColor: !categoryId ? tones.butter.deep : tones.butter.border,
                    },
                  ]}
                >
                  <Text style={[styles.catChipText, !categoryId && { fontFamily: font.extrabold }]}>Uncategorized</Text>
                </Pressable>
                {categories.map((c) => {
                  const active = categoryId === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      testID={`edit-cat-${c.id}`}
                      onPress={() => setCategoryId(c.id)}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: active ? tones.butter.deep : '#FFFFFF',
                          borderColor: active ? tones.butter.deep : tones.butter.border,
                        },
                      ]}
                    >
                      <Text style={[styles.catChipText, active && { fontFamily: font.extrabold }]}>
                        {c.icon_emoji ? `${c.icon_emoji} ` : ''}{c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Early access (optional) — ISO date</Text>
              <TextInput
                testID="edit-available-from"
                value={availableFrom}
                onChangeText={setAvailableFrom}
                placeholder="2026-09-01T00:00:00+00:00"
                placeholderTextColor={colors.mist}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
              <Text style={styles.hint}>
                If set to a future ISO date, only LM Plus members see the product until this date.
              </Text>

              <Text style={styles.label}>Gallery images (up to 5) — first is the thumbnail</Text>
              <View style={styles.galleryWrap}>
                {imageUrls.map((u) => (
                  <View key={u} style={styles.galleryItem} testID={`gallery-item-${u}`}>
                    <Image source={{ uri: fullImageUrl(u) }} style={styles.galleryImg} />
                    <Pressable
                      testID={`gallery-remove-${u}`}
                      onPress={() => removeImage(u)}
                      style={styles.galleryRemove}
                    >
                      <Ionicons name="close" size={12} color="#B04747" />
                    </Pressable>
                    {u === (thumbnail || imageUrls[0]) ? (
                      <View style={styles.galleryBadge}>
                        <Text style={styles.galleryBadgeText}>Cover</Text>
                      </View>
                    ) : null}
                  </View>
                ))}
                {imageUrls.length < 5 ? (
                  <Pressable
                    testID="edit-pick-image"
                    onPress={pickImage}
                    disabled={uploading}
                    style={[styles.galleryAdd, uploading && { opacity: 0.6 }]}
                  >
                    <Ionicons name="add" size={20} color={colors.ink} />
                    <Text style={styles.galleryAddText}>{uploading ? '…' : 'Add'}</Text>
                  </Pressable>
                ) : null}
                {imageUrls.length === 0 && !uploading ? (
                  <View style={styles.thumbBox}>
                    <Text style={{ fontSize: 32 }}>{emoji || '📦'}</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.label}>Product content file</Text>
              <Text style={styles.hint}>
                {categoryContentType === 'mixed'
                  ? 'This category accepts any content — audio, video, PDF, or images.'
                  : `This category accepts ${categoryContentType.toUpperCase()} files only (${EXT_BY_TYPE[categoryContentType].join(', ')}).`}
              </Text>
              {digitalUrl ? (
                <View style={styles.uploadPreview} testID="content-preview">
                  <View style={styles.uploadIcon}>
                    <Text style={{ fontSize: 24 }}>
                      {contentType === 'audio' ? '🎧'
                        : contentType === 'video' ? '🎥'
                        : contentType === 'pdf' ? '📄'
                        : contentType === 'image' ? '🖼️'
                        : '📎'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.uploadName} numberOfLines={1}>
                      {contentMeta?.filename || digitalUrl.split('/').pop() || 'Uploaded file'}
                    </Text>
                    <Text style={styles.uploadMeta}>
                      {(contentType || 'file').toUpperCase()}{contentMeta?.size ? ` · ${bytesFmt(contentMeta.size)}` : ''}
                    </Text>
                  </View>
                </View>
              ) : null}
              <Pressable
                testID="edit-upload-content"
                onPress={pickContent}
                disabled={uploadingContent}
                style={[styles.uploadBtnBig, uploadingContent && { opacity: 0.6 }]}
              >
                {uploadingContent ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={18} color={colors.ink} />
                    <Text style={styles.uploadBtnBigText}>
                      {digitalUrl ? 'Replace product content' : 'Upload Product Content'}
                    </Text>
                  </>
                )}
              </Pressable>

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
  galleryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  galleryItem: {
    width: 72, height: 72, borderRadius: 12, overflow: 'hidden',
    borderWidth: 1, borderColor: tones.butter.border, backgroundColor: '#FFFFFF',
    position: 'relative',
  },
  galleryImg: { width: '100%', height: '100%' },
  galleryRemove: {
    position: 'absolute', top: 2, right: 2, width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#F0BFBF',
  },
  galleryBadge: {
    position: 'absolute', bottom: 2, left: 2,
    backgroundColor: 'rgba(61,59,75,0.85)',
    paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4,
  },
  galleryBadgeText: { fontFamily: font.sansBold, fontSize: 8, color: '#FFFFFF', letterSpacing: 0.5 },
  galleryAdd: {
    width: 72, height: 72, borderRadius: 12,
    borderWidth: 1, borderStyle: 'dashed', borderColor: tones.butter.deep,
    backgroundColor: tones.butter.wash,
    alignItems: 'center', justifyContent: 'center',
  },
  galleryAddText: { fontFamily: font.bold, fontSize: 10, color: colors.ink, marginTop: 2 },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  catChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  catChipText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  hint: { marginTop: 4, fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, fontStyle: 'italic' },
  uploadPreview: {
    marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.butter.border, padding: spacing.sm, ...shadow.soft,
  },
  uploadIcon: {
    width: 46, height: 46, borderRadius: 12,
    backgroundColor: tones.butter.wash, borderWidth: 1, borderColor: tones.butter.deep,
    alignItems: 'center', justifyContent: 'center',
  },
  uploadName: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  uploadMeta: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, marginTop: 2 },
  uploadBtnBig: {
    marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, borderRadius: radius.pill,
    borderWidth: 1, borderStyle: 'dashed', borderColor: tones.butter.deep,
    backgroundColor: '#FFFFFF',
  },
  uploadBtnBigText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
});
