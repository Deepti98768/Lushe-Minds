import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { useAdminGuard } from './useAdminGuard';
import { Plus, Pencil, Trash2, Star } from 'lucide-react';

export default function AdminPlusContentPage() {
  useAdminGuard();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', type: 'guide', url: '', thumbnail_url: '', is_featured: false });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try { const r = await api.plusContentList(); setItems(r.items || []); } catch {}
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const startNew = () => { setEditId('new'); setForm({ title: '', description: '', type: 'guide', url: '', thumbnail_url: '', is_featured: false }); };
  const startEdit = (it) => { setEditId(it.id); setForm({ title: it.title, description: it.description || '', type: it.type || 'guide', url: it.url, thumbnail_url: it.thumbnail_url || '', is_featured: it.is_featured || false }); };
  const cancel = () => setEditId(null);

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...form, thumbnail_url: form.thumbnail_url || null };
      if (editId === 'new') await api.plusContentCreate(body);
      else await api.plusContentPatch(editId, body);
      setEditId(null); load();
    } catch {}
    setSaving(false);
  };

  const deleteItem = async (it) => {
    if (!window.confirm(`Delete "${it.title}"?`)) return;
    try { await api.plusContentDelete(it.id); load(); } catch {}
  };

  const TYPES = ['guide', 'meditation', 'worksheet', 'video', 'audio', 'article'];

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.cream.wash }} data-testid="admin-plus-content-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-serif font-bold text-2xl" style={{ color: colors.ink }}>LM Plus Content</h1>
          <button onClick={startNew} data-testid="admin-add-content"
            className="flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-sans font-bold"
            style={{ backgroundColor: tones.dustyLilac.deep, borderColor: tones.dustyLilac.deep, color: colors.ink }}>
            <Plus size={16} /> New Content
          </button>
        </div>

        {editId && (
          <div className="rounded-2xl border p-4 mb-4 bg-white space-y-3" style={{ borderColor: tones.cream.border }} data-testid="plus-content-form">
            <input data-testid="plus-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title"
              className="w-full px-3 py-2 rounded-xl border text-sm font-sans focus:outline-none focus:ring-2"
              style={{ borderColor: '#F0DFB7', color: colors.ink }} />
            <textarea data-testid="plus-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description"
              className="w-full px-3 py-2 rounded-xl border text-sm font-sans resize-none min-h-[60px] focus:outline-none focus:ring-2"
              style={{ borderColor: '#F0DFB7', color: colors.ink }} />
            <div className="flex gap-2">
              <select data-testid="plus-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="flex-1 px-3 py-2 rounded-xl border text-sm font-sans bg-white focus:outline-none focus:ring-2"
                style={{ borderColor: '#F0DFB7', color: colors.ink }}>
                {TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
              <label className="flex items-center gap-2 cursor-pointer px-2">
                <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} className="w-4 h-4 rounded" />
                <Star size={14} style={{ color: form.is_featured ? '#E6C879' : colors.mist }} />
                <span className="text-xs font-sans font-semibold" style={{ color: colors.ink }}>Featured</span>
              </label>
            </div>
            <input data-testid="plus-url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="Content URL"
              className="w-full px-3 py-2 rounded-xl border text-sm font-sans focus:outline-none focus:ring-2"
              style={{ borderColor: '#F0DFB7', color: colors.ink }} />
            <input data-testid="plus-thumb" value={form.thumbnail_url} onChange={(e) => setForm({ ...form, thumbnail_url: e.target.value })} placeholder="Thumbnail URL (optional)"
              className="w-full px-3 py-2 rounded-xl border text-sm font-sans focus:outline-none focus:ring-2"
              style={{ borderColor: '#F0DFB7', color: colors.ink }} />
            <div className="flex gap-2">
              <button onClick={save} disabled={saving || !form.title.trim() || !form.url.trim()} data-testid="plus-save"
                className="px-4 py-2 rounded-full border text-sm font-sans font-bold disabled:opacity-50"
                style={{ backgroundColor: tones.dustyLilac.deep, borderColor: tones.dustyLilac.deep, color: colors.ink }}>
                {saving ? 'Saving...' : editId === 'new' ? 'Create' : 'Save'}
              </button>
              <button onClick={cancel} className="px-4 py-2 rounded-full border text-sm font-sans font-semibold"
                style={{ borderColor: tones.cream.border, color: colors.mist }}>Cancel</button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-10"><div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} /></div>
        ) : items.length === 0 ? (
          <p className="text-sm font-serif" style={{ color: colors.mist }}>No content yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {items.map((it) => (
              <div key={it.id} className="flex items-center gap-3 p-3 rounded-2xl border bg-white" style={{ borderColor: tones.cream.border }} data-testid={`admin-plus-${it.id}`}>
                {it.is_featured && <Star size={14} style={{ color: '#E6C879' }} />}
                <div className="flex-1 min-w-0">
                  <p className="font-serif font-bold text-sm truncate" style={{ color: colors.ink }}>{it.title}</p>
                  <p className="text-xs font-sans" style={{ color: colors.mist }}>{it.type}</p>
                </div>
                <button onClick={() => startEdit(it)} className="p-2 rounded-lg hover:bg-gray-50"><Pencil size={14} style={{ color: colors.ink }} /></button>
                <button onClick={() => deleteItem(it)} className="p-2 rounded-lg hover:bg-red-50"><Trash2 size={14} style={{ color: '#B04747' }} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
