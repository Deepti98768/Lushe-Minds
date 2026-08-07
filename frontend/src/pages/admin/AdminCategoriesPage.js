import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { useAdminGuard } from './useAdminGuard';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

const CONTENT_TYPES = ['audio', 'video', 'pdf', 'image', 'mixed'];

export default function AdminCategoriesPage() {
  useAdminGuard();
  const navigate = useNavigate();
  const [cats, setCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ name: '', slug: '', icon_emoji: '', content_type: 'mixed', sort_order: 0, is_active: true });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try { const r = await api.storeCategoriesList(true); setCats(r.categories || []); } catch {}
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const startNew = () => { setEditId('new'); setForm({ name: '', slug: '', icon_emoji: '', content_type: 'mixed', sort_order: cats.length, is_active: true }); };
  const startEdit = (c) => { setEditId(c.id); setForm({ name: c.name, slug: c.slug, icon_emoji: c.icon_emoji || '', content_type: c.content_type || 'mixed', sort_order: c.sort_order ?? 0, is_active: c.is_active !== false }); };
  const cancel = () => setEditId(null);

  const save = async () => {
    setSaving(true);
    try {
      if (editId === 'new') await api.adminCreateCategory(form);
      else await api.adminPatchCategory(editId, form);
      setEditId(null); load();
    } catch {}
    setSaving(false);
  };

  const deleteCat = async (c) => {
    if (!window.confirm(`Delete "${c.name}"?`)) return;
    try { await api.adminDeleteCategory(c.id); load(); } catch {}
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.cream.wash }} data-testid="admin-categories-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-serif font-bold text-2xl" style={{ color: colors.ink }}>Store Categories</h1>
          <button onClick={startNew} data-testid="admin-add-category"
            className="flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-sans font-bold"
            style={{ backgroundColor: tones.butter.deep, borderColor: tones.butter.deep, color: colors.ink }}>
            <Plus size={16} /> New Category
          </button>
        </div>

        {/* Inline form */}
        {editId && (
          <div className="rounded-2xl border p-4 mb-4 bg-white space-y-3" style={{ borderColor: tones.cream.border }} data-testid="category-form">
            <div className="flex gap-2">
              <input data-testid="cat-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name"
                className="flex-1 px-3 py-2 rounded-xl border text-sm font-sans focus:outline-none focus:ring-2"
                style={{ borderColor: '#F0DFB7', color: colors.ink }} />
              <input data-testid="cat-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="slug"
                className="flex-1 px-3 py-2 rounded-xl border text-sm font-sans focus:outline-none focus:ring-2"
                style={{ borderColor: '#F0DFB7', color: colors.ink }} />
            </div>
            <div className="flex gap-2">
              <input data-testid="cat-emoji" value={form.icon_emoji} onChange={(e) => setForm({ ...form, icon_emoji: e.target.value })} placeholder="Emoji 📚"
                className="w-20 px-3 py-2 rounded-xl border text-sm font-sans text-center focus:outline-none focus:ring-2"
                style={{ borderColor: '#F0DFB7', color: colors.ink }} />
              <select data-testid="cat-content-type" value={form.content_type} onChange={(e) => setForm({ ...form, content_type: e.target.value })}
                className="flex-1 px-3 py-2 rounded-xl border text-sm font-sans focus:outline-none focus:ring-2 bg-white"
                style={{ borderColor: '#F0DFB7', color: colors.ink }}>
                {CONTENT_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
              <input data-testid="cat-sort" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: parseInt(e.target.value) || 0 })} type="number" placeholder="Order"
                className="w-20 px-3 py-2 rounded-xl border text-sm font-sans text-center focus:outline-none focus:ring-2"
                style={{ borderColor: '#F0DFB7', color: colors.ink }} />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="w-4 h-4 rounded" />
              <span className="text-sm font-sans font-semibold" style={{ color: colors.ink }}>Active</span>
            </label>
            <div className="flex gap-2">
              <button onClick={save} disabled={saving || !form.name.trim()} data-testid="cat-save"
                className="px-4 py-2 rounded-full border text-sm font-sans font-bold disabled:opacity-50"
                style={{ backgroundColor: tones.butter.deep, borderColor: tones.butter.deep, color: colors.ink }}>
                {saving ? 'Saving...' : editId === 'new' ? 'Create' : 'Save'}
              </button>
              <button onClick={cancel} className="px-4 py-2 rounded-full border text-sm font-sans font-semibold"
                style={{ borderColor: tones.cream.border, color: colors.mist }}>Cancel</button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-10"><div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} /></div>
        ) : (
          <div className="flex flex-col gap-2">
            {cats.map((c) => (
              <div key={c.id} className="flex items-center gap-3 p-3 rounded-2xl border bg-white" style={{ borderColor: tones.cream.border }} data-testid={`admin-cat-${c.id}`}>
                <span className="text-xl">{c.icon_emoji || '📂'}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-serif font-bold text-sm" style={{ color: colors.ink }}>{c.name}</p>
                  <p className="text-xs font-sans" style={{ color: colors.mist }}>{c.slug} · {c.content_type} · order: {c.sort_order}</p>
                </div>
                <span className="text-xs font-sans font-semibold" style={{ color: c.is_active ? '#3A7D44' : colors.mist }}>{c.is_active ? 'Active' : 'Inactive'}</span>
                <button onClick={() => startEdit(c)} className="p-2 rounded-lg hover:bg-gray-50" data-testid={`edit-cat-${c.id}`}><Pencil size={14} style={{ color: colors.ink }} /></button>
                <button onClick={() => deleteCat(c)} className="p-2 rounded-lg hover:bg-red-50" data-testid={`del-cat-${c.id}`}><Trash2 size={14} style={{ color: '#B04747' }} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
