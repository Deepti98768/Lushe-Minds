import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { useAdminGuard } from './useAdminGuard';
import { Save } from 'lucide-react';

const TABS = [
  { key: 'privacy', label: 'Privacy Policy' },
  { key: 'terms', label: 'Terms of Service' },
  { key: 'refund', label: 'Refund Policy' },
];

export default function AdminLegalPage() {
  useAdminGuard();
  const [tab, setTab] = useState('privacy');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async (key) => {
    setLoading(true); setSaved(false);
    try {
      const r = await api.legalGet(key);
      setTitle(r.title || '');
      setContent(r.content || '');
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { load(tab); }, [tab, load]);

  const save = async () => {
    setSaving(true);
    try {
      await api.legalUpdate(tab, { title: title.trim(), content: content.trim() });
      setSaved(true);
    } catch {}
    setSaving(false);
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.cream.wash }} data-testid="admin-legal-screen">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="font-serif font-bold text-2xl mb-6" style={{ color: colors.ink }}>Edit Legal Documents</h1>

        <div className="flex gap-2 mb-4" data-testid="legal-tabs">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} data-testid={`legal-tab-${t.key}`}
              className="px-4 py-2 rounded-full border text-sm font-sans font-bold transition-all"
              style={{
                backgroundColor: tab === t.key ? tones.dustyLilac.deep : '#FFFFFF',
                borderColor: tab === t.key ? tones.dustyLilac.deep : tones.cream.border,
                color: colors.ink,
              }}>
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} /></div>
        ) : (
          <div className="rounded-3xl border p-6 shadow-sm bg-white space-y-4" style={{ borderColor: tones.cream.border }}>
            <div>
              <label className="block mb-1 text-xs font-sans font-bold tracking-widest" style={{ color: colors.mist }}>TITLE</label>
              <input data-testid="legal-title-input" value={title} onChange={(e) => { setTitle(e.target.value); setSaved(false); }}
                className="w-full px-4 py-3 rounded-2xl border text-sm font-sans focus:outline-none focus:ring-2"
                style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
            </div>
            <div>
              <label className="block mb-1 text-xs font-sans font-bold tracking-widest" style={{ color: colors.mist }}>CONTENT</label>
              <textarea data-testid="legal-content-input" value={content} onChange={(e) => { setContent(e.target.value); setSaved(false); }}
                className="w-full px-4 py-3 rounded-2xl border text-sm font-sans font-mono resize-y min-h-[300px] focus:outline-none focus:ring-2"
                style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
            </div>
            <button data-testid="legal-save" onClick={save} disabled={saving}
              className="flex items-center justify-center gap-2 w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-50 transition-all"
              style={{ backgroundColor: saved ? tones.sage.base : tones.dustyLilac.deep, borderColor: saved ? tones.sage.deep : tones.dustyLilac.deep, color: colors.ink }}>
              <Save size={16} /> {saving ? 'Saving...' : saved ? 'Saved ✨' : 'Save'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
