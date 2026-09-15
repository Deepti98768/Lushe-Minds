import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';

const TYPE_META = { text: { emoji: '📄', label: 'Article' }, video: { emoji: '🎥', label: 'Video' }, audio: { emoji: '🎧', label: 'Audio' }, pdf: { emoji: '📑', label: 'PDF' } };

export default function PlusCategory() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [cat, setCat] = useState(null);
  const [items, setItems] = useState([]);
  const [children, setChildren] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.lmPlusCategory(id).then(r => { setCat(r.category); setChildren(r.children || []); }),
      api.lmPlusCategoryContent(id).then(r => setItems(r.items || [])),
    ]).catch(() => {}).finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="max-w-2xl mx-auto anim-fade-up" data-testid="plus-category-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-1">{cat?.icon_emoji} {cat?.name || 'Category'}</h1>
      {cat?.description && <p className="text-xs text-mist mb-5">{cat.description}</p>}

      {children.length > 0 && (
        <>
          <h2 className="text-xs font-bold text-mist tracking-wider mb-3">SUBCATEGORIES</h2>
          <div className="grid grid-cols-2 gap-3 mb-6">
            {children.map(c => (
              <Link key={c.id} to={`/plus/category/${c.id}`} className="bg-white border border-lilac-border rounded-xl p-4 hover:shadow-md transition-shadow">
                <span className="text-2xl">{c.icon_emoji}</span>
                <p className="font-bold text-xs mt-1">{c.name}</p>
              </Link>
            ))}
          </div>
        </>
      )}

      {loading ? <p className="text-mist text-sm">Loading…</p> : items.length === 0 ? <p className="text-mist text-sm italic text-center">No content here yet ✨</p> : (
        <div className="space-y-3">
          {items.map(it => {
            const meta = TYPE_META[it.content_type] || TYPE_META.text;
            return (
              <Link key={it.id} to={`/plus/play/${it.id}`} data-testid={`plus-item-${it.id}`}
                className="flex items-center gap-4 bg-white border border-lilac-border/40 rounded-xl p-4 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 rounded-xl bg-lilac-wash flex items-center justify-center flex-shrink-0"><span className="text-xl">{meta.emoji}</span></div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">{it.title}</p>
                  <p className="text-[10px] text-mist mt-0.5">{meta.label}{it.is_premium ? ' · 🔒 Premium' : ''}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
