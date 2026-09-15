import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { listOffline, removeOffline } from '../lib/offlineStore';

const TYPE_META = { text: { emoji: '📄', label: 'Article' }, video: { emoji: '🎥', label: 'Video' }, audio: { emoji: '🎧', label: 'Audio' }, pdf: { emoji: '📑', label: 'PDF' } };

export default function PlusHome() {
  const navigate = useNavigate();
  const { signedIn, hydrated, isAdmin, token } = useAuth();
  const [categories, setCategories] = useState([]);
  const [hasSub, setHasSub] = useState(false);
  const [continueItems, setContinueItems] = useState([]);
  const [downloads, setDownloads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hydrated) return;
    Promise.all([
      api.lmPlusCategories().then(r => setCategories((r.categories || []).filter(c => !c.parent_id && c.is_active))),
      signedIn ? api.lmPlusContent().then(r => setHasSub(!!r.has_active_lm_plus)).catch(() => {}) : Promise.resolve(),
      signedIn ? api.lmPlusProgressMine().then(r => setContinueItems(r.items || [])).catch(() => {}) : Promise.resolve(),
      listOffline().then(setDownloads).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [hydrated, signedIn, token]);

  const handleRemoveDownload = useCallback(async (contentId) => {
    await removeOffline(contentId);
    setDownloads(prev => prev.filter(d => d.id !== contentId));
  }, []);

  return (
    <div className="anim-fade-up" data-testid="lm-plus-home">
      <div className="flex items-start justify-between mb-4">
        <div><h1 className="font-display text-2xl font-bold tracking-wider">🌸 LM PLUS</h1><p className="text-xs text-mist mt-1">Exclusive library of guides, meditations, videos & tools.</p></div>
        {isAdmin && <Link to="/admin" data-testid="lmplus-admin-shortcut" className="px-3 py-1.5 rounded-full bg-lilac-base border border-lilac-deep text-xs font-bold hover:bg-lilac-wash">⚙ Manage</Link>}
      </div>

      {signedIn && (
        <div className={`inline-block px-3 py-1 rounded-full border text-xs font-bold mb-4 ${hasSub ? 'bg-sage-base border-sage-deep' : 'bg-apricot-base border-apricot-deep'}`} data-testid="lmplus-status">
          {hasSub ? '✨ LM Plus active' : '🔒 Not subscribed'}
        </div>
      )}

      {!signedIn && (
        <div className="bg-white border border-lilac-deep rounded-card p-6 text-center shadow-sm mb-6">
          <p className="font-extrabold">Sign in to access LM Plus</p>
          <Link to="/auth/signin" data-testid="lmplus-signin" className="inline-block mt-3 px-5 py-2 rounded-full bg-lilac-deep font-bold text-xs hover:bg-lilac-base">Sign in</Link>
        </div>
      )}

      {signedIn && continueItems.length > 0 && (
        <>
          <h2 className="text-xs font-bold text-mist tracking-wider mt-4 mb-3">▶️ CONTINUE WATCHING</h2>
          <div className="flex gap-3 overflow-x-auto pb-2 mb-4">
            {continueItems.slice(0, 5).map(p => {
              const meta = TYPE_META[p.content?.content_type] || TYPE_META.text;
              return (
                <Link key={p.content?.id} to={`/plus/play/${p.content?.id}`} data-testid={`lmplus-mini-${p.content?.id}`}
                  className="w-36 flex-shrink-0 bg-white border border-lilac-border rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow">
                  <div className="h-14 rounded-lg bg-lilac-wash flex items-center justify-center mb-2"><span className="text-xl">{meta.emoji}</span></div>
                  <p className="text-xs font-bold truncate">{p.content?.title}</p>
                  <p className="text-[10px] text-mist mt-0.5">{meta.label}</p>
                </Link>
              );
            })}
          </div>
        </>
      )}

      {/* Downloaded section */}
      {downloads.length > 0 && (
        <>
          <h2 className="text-xs font-bold text-mist tracking-wider mt-4 mb-3" data-testid="lmplus-downloaded-heading">
            <Download className="w-3.5 h-3.5 inline mr-1" /> DOWNLOADED ({downloads.length})
          </h2>
          <div className="flex gap-3 overflow-x-auto pb-2 mb-4">
            {downloads.map(d => {
              const meta = TYPE_META[d.content_type] || TYPE_META.text;
              return (
                <div key={d.id} className="w-40 flex-shrink-0 bg-white border border-sage-deep/30 rounded-xl p-3 shadow-sm" data-testid={`lmplus-dl-${d.id}`}>
                  <Link to={`/plus/play/${d.id}`} className="block">
                    <div className="h-14 rounded-lg bg-sage-wash flex items-center justify-center mb-2">
                      <span className="text-xl">{meta.emoji}</span>
                    </div>
                    <p className="text-xs font-bold truncate">{d.title}</p>
                    <p className="text-[10px] text-mist mt-0.5">{meta.label} · {(d.size / (1024 * 1024)).toFixed(1)}MB</p>
                  </Link>
                  <button onClick={() => handleRemoveDownload(d.id)} data-testid={`lmplus-dl-remove-${d.id}`}
                    className="flex items-center gap-1 text-[10px] text-mist mt-1.5 hover:text-red-500 transition-colors">
                    <Trash2 className="w-3 h-3" /> Remove
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      <h2 className="text-xs font-bold text-mist tracking-wider mb-3">📚 CATEGORIES</h2>
      {loading ? <p className="text-mist text-sm">Loading…</p> : categories.length === 0 ? <p className="text-mist text-sm italic text-center">Library is being curated. Check back soon ✨</p> : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {categories.map(cat => (
            <Link key={cat.id} to={`/plus/category/${cat.id}`} data-testid={`lmplus-cat-${cat.id}`}
              className="bg-white border border-lilac-border rounded-card p-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all min-h-[120px]">
              <span className="text-3xl">{cat.icon_emoji}</span>
              <p className="font-extrabold text-sm mt-2">{cat.name}</p>
              <p className="text-xs text-mist mt-1">{cat.item_count ?? 0} items</p>
            </Link>
          ))}
        </div>
      )}

      {signedIn && !hasSub && (
        <div className="bg-white border border-lilac-deep rounded-card p-6 text-center shadow-md mt-8">
          <span className="text-4xl">🔒</span>
          <p className="font-extrabold text-lg mt-2">Unlock the full library</p>
          <p className="text-xs text-mist mt-1">Subscribe to LM Plus for full access to premium content.</p>
          <Link to="/subscription" data-testid="lmplus-subscribe-cta" className="inline-block mt-4 px-6 py-2.5 rounded-full bg-lilac-deep font-bold text-sm hover:bg-lilac-base transition-colors">Get LM Plus</Link>
        </div>
      )}
    </div>
  );
}
