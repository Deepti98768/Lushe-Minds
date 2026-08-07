import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, fullImageUrl } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { useAdminGuard } from './useAdminGuard';
import { ArrowLeft, Upload, X, FileAudio, FileVideo, FileText } from 'lucide-react';

const CONTENT_ACCEPT = {
  audio: 'audio/mpeg,audio/mp3,audio/m4a,audio/aac,audio/wav',
  video: 'video/mp4,video/quicktime,video/x-m4v',
  pdf: 'application/pdf,application/epub+zip',
  image: 'image/jpeg,image/png,image/webp',
  mixed: '*/*',
};

export default function AdminProductFormPage() {
  useAdminGuard();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;

  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInr, setPriceInr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [imageUrls, setImageUrls] = useState([]);
  const [contentUrl, setContentUrl] = useState('');
  const [contentType, setContentType] = useState('');
  const [earlyAccess, setEarlyAccess] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.storeCategoriesList(true).then((r) => setCategories(r.categories || [])).catch(() => {});
    if (isEdit) {
      api.storeProduct(id).then((r) => {
        const p = r.product;
        setTitle(p.title || '');
        setDescription(p.description || '');
        setPriceInr(p.price_inr != null ? String(p.price_inr) : '');
        setCategoryId(p.category_id || '');
        setImageUrls(p.image_urls || []);
        setContentUrl(p.content_url || '');
        setContentType(p.content_type || '');
        setEarlyAccess(p.available_from_iso || '');
        setIsActive(p.is_active !== false);
      }).catch(() => {});
    }
  }, [id, isEdit]);

  const selectedCat = categories.find((c) => c.id === categoryId);
  const catContentType = selectedCat?.content_type || 'mixed';

  const uploadImages = useCallback(async (files) => {
    setUploading(true);
    const urls = [...imageUrls];
    for (const f of Array.from(files).slice(0, 5 - urls.length)) {
      try { const r = await api.adminUploadFile(f); urls.push(r.url); } catch {}
    }
    setImageUrls(urls);
    setUploading(false);
  }, [imageUrls]);

  const uploadContent = useCallback(async (file) => {
    setUploading(true);
    try {
      const r = await api.adminUploadFile(file);
      setContentUrl(r.url);
      setContentType(r.file_type || catContentType);
    } catch {}
    setUploading(false);
  }, [catContentType]);

  const removeImage = (idx) => setImageUrls((prev) => prev.filter((_, i) => i !== idx));

  const save = useCallback(async () => {
    setSaving(true); setError(null);
    const body = {
      title: title.trim(),
      description: description.trim(),
      price_inr: parseFloat(priceInr) || 0,
      category_id: categoryId || null,
      image_urls: imageUrls,
      content_url: contentUrl || null,
      content_type: contentType || null,
      is_active: isActive,
      available_from_iso: earlyAccess || null,
    };
    try {
      if (isEdit) await api.adminPatchProduct(id, body);
      else await api.adminCreateProduct(body);
      navigate('/admin/store/products');
    } catch (e) { setError(e?.message ?? 'Could not save.'); }
    setSaving(false);
  }, [title, description, priceInr, categoryId, imageUrls, contentUrl, contentType, isActive, earlyAccess, isEdit, id, navigate]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.cream.wash }} data-testid="admin-product-form">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/admin/store/products')} className="w-10 h-10 rounded-full border flex items-center justify-center"
            style={{ backgroundColor: tones.butter.base, borderColor: tones.butter.deep }} data-testid="product-form-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>{isEdit ? 'Edit Product' : 'New Product'}</h1>
        </div>

        <div className="rounded-3xl border p-6 shadow-sm bg-white space-y-4" style={{ borderColor: tones.cream.border }}>
          <Field label="Title" testId="field-title">
            <input data-testid="input-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Product title"
              className="w-full px-4 py-3 rounded-2xl border text-sm font-sans focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
          </Field>

          <Field label="Description" testId="field-desc">
            <textarea data-testid="input-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description"
              className="w-full px-4 py-3 rounded-2xl border text-sm font-sans resize-none min-h-[80px] focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
          </Field>

          <div className="flex gap-3">
            <Field label="Price (INR)" testId="field-price" className="flex-1">
              <input data-testid="input-price" value={priceInr} onChange={(e) => setPriceInr(e.target.value)} placeholder="e.g. 299" type="number"
                className="w-full px-4 py-3 rounded-2xl border text-sm font-sans focus:outline-none focus:ring-2"
                style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
            </Field>
            <Field label="Category" testId="field-category" className="flex-1">
              <select data-testid="input-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl border text-sm font-sans focus:outline-none focus:ring-2 bg-white"
                style={{ borderColor: '#F0DFB7', color: colors.ink }}>
                <option value="">— None —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.icon_emoji} {c.name}</option>)}
              </select>
            </Field>
          </div>

          {/* Gallery images */}
          <Field label={`Gallery Images (${imageUrls.length}/5)`} testId="field-images">
            <div className="flex flex-wrap gap-2 mb-2">
              {imageUrls.map((url, i) => (
                <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border" style={{ borderColor: tones.cream.border }}>
                  <img src={fullImageUrl(url)} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => removeImage(i)} data-testid={`remove-img-${i}`}
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-white/80 flex items-center justify-center">
                    <X size={12} style={{ color: '#B04747' }} />
                  </button>
                </div>
              ))}
            </div>
            {imageUrls.length < 5 && (
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-sans font-bold cursor-pointer hover:shadow-sm"
                style={{ borderColor: tones.butter.deep, color: colors.ink }} data-testid="upload-images-btn">
                <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload Images'}
                <input type="file" accept="image/jpeg,image/jpg,image/png,image/webp" multiple className="hidden"
                  onChange={(e) => e.target.files?.length && uploadImages(e.target.files)} />
              </label>
            )}
          </Field>

          {/* Content upload */}
          <Field label="Product Content" testId="field-content">
            {contentUrl ? (
              <div className="flex items-center gap-3 p-3 rounded-2xl border" style={{ borderColor: tones.cream.border }}>
                {contentType === 'audio' && <FileAudio size={24} style={{ color: tones.lavender.deep }} />}
                {contentType === 'video' && <FileVideo size={24} style={{ color: tones.sky.deep }} />}
                {(contentType === 'pdf' || contentType === 'ebook') && <FileText size={24} style={{ color: tones.sage.deep }} />}
                {!['audio','video','pdf','ebook'].includes(contentType) && <FileText size={24} style={{ color: colors.mist }} />}
                <span className="flex-1 text-xs font-sans font-semibold truncate" style={{ color: colors.ink }}>{contentUrl.split('/').pop()}</span>
                <button onClick={() => { setContentUrl(''); setContentType(''); }} data-testid="remove-content"
                  className="p-1 rounded hover:bg-red-50"><X size={14} style={{ color: '#B04747' }} /></button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-sans font-bold cursor-pointer hover:shadow-sm"
                style={{ borderColor: tones.butter.deep, color: colors.ink }} data-testid="upload-content-btn">
                <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload Content'}
                <input type="file" accept={CONTENT_ACCEPT[catContentType] || '*/*'} className="hidden"
                  onChange={(e) => e.target.files?.[0] && uploadContent(e.target.files[0])} />
              </label>
            )}
            <p className="text-[10px] font-sans mt-1" style={{ color: colors.mist }}>
              Category content type: <strong>{catContentType}</strong>
            </p>
          </Field>

          <Field label="Early Access Date (optional)" testId="field-early-access">
            <input data-testid="input-early-access" value={earlyAccess} onChange={(e) => setEarlyAccess(e.target.value)} type="datetime-local"
              className="w-full px-4 py-3 rounded-2xl border text-sm font-sans focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
          </Field>

          <label className="flex items-center gap-2 cursor-pointer" data-testid="field-active">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4 rounded" data-testid="input-active" />
            <span className="text-sm font-sans font-semibold" style={{ color: colors.ink }}>Active (visible in store)</span>
          </label>

          <button data-testid="save-product" onClick={save} disabled={saving || !title.trim()}
            className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-50 transition-all"
            style={{ backgroundColor: tones.butter.deep, borderColor: tones.butter.deep, color: colors.ink }}>
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Product'}
          </button>
          {error && <p className="text-sm font-sans font-semibold text-center" style={{ color: '#B04747' }} data-testid="product-form-error">{error}</p>}
        </div>
      </div>
    </div>
  );
}

function Field({ label, testId, children, className = '' }) {
  return (
    <div className={className} data-testid={testId}>
      <label className="block mb-1 text-xs font-sans font-bold tracking-widest" style={{ color: colors.mist }}>{label.toUpperCase()}</label>
      {children}
    </div>
  );
}
