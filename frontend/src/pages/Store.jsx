import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, fullUrl } from '../api';

export default function Store() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.storeProducts(true, selectedCat || undefined), api.storeCategories()])
      .then(([p, c]) => { setProducts(p.products); setCategories(c.categories || []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedCat]);

  const catMap = useMemo(() => Object.fromEntries((categories || []).map(c => [c.id, c])), [categories]);

  return (
    <div className="anim-fade-up" data-testid="store-screen">
      <h1 className="font-display text-2xl font-bold tracking-wider mb-1">LM STORE</h1>
      <p className="text-xs text-mist mb-5">Nurture your family's emotional growth with expert-guided resources.</p>

      {categories.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-5" data-testid="store-cat-row">
          <button onClick={() => setSelectedCat(null)} data-testid="store-cat-all"
            className={`px-3 py-1.5 rounded-full border text-xs font-bold transition-colors ${!selectedCat ? 'bg-butter-deep border-butter-deep' : 'bg-white border-butter-border hover:bg-butter-wash'}`}>All</button>
          {categories.map(c => (
            <button key={c.id} onClick={() => setSelectedCat(selectedCat === c.id ? null : c.id)} data-testid={`store-cat-${c.slug}`}
              className={`px-3 py-1.5 rounded-full border text-xs font-bold transition-colors ${selectedCat === c.id ? 'bg-butter-deep border-butter-deep' : 'bg-white border-butter-border hover:bg-butter-wash'}`}>
              {c.icon_emoji && `${c.icon_emoji} `}{c.name}
            </button>
          ))}
        </div>
      )}

      {loading ? <p className="text-mist text-sm mt-8 text-center">Loading…</p> : products.length === 0 ? (
        <p className="text-mist text-sm mt-8 text-center italic">No products in this category yet ✨</p>
      ) : (
        <div className="space-y-4">
          {products.map(p => {
            const cat = p.category_id ? catMap[p.category_id] : null;
            return (
              <Link key={p.id} to={`/store/product/${p.id}`} data-testid={`store-product-${p.id}`}
                className="flex gap-4 p-4 bg-butter-base border border-butter-deep rounded-card shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
                <div className="w-[72px] h-[72px] rounded-xl bg-white flex items-center justify-center overflow-hidden flex-shrink-0">
                  {p.thumbnail_image_url ? <img src={fullUrl(p.thumbnail_image_url)} alt="" className="w-full h-full object-cover" /> : <span className="text-4xl">{p.emoji || '📦'}</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex gap-1 flex-wrap mb-1">
                    {cat && <span className="px-2 py-0.5 rounded-full border border-butter-deep bg-white text-[9px] font-bold">{cat.icon_emoji && `${cat.icon_emoji} `}{cat.name}</span>}
                    {p.is_lm_plus_early_access && <span className="px-2 py-0.5 rounded-full border border-lilac-deep bg-lilac-wash text-[9px] font-extrabold text-purple-700">🎁 LM Plus early access</span>}
                  </div>
                  <p className="font-extrabold text-base truncate">{p.title}</p>
                  <p className="text-xs text-ink/70 truncate mt-0.5">{p.description}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="font-extrabold text-lg">{p.price_display}</span>
                    <span className="px-3 py-1 rounded-full border border-butter-deep bg-white text-xs font-bold">Buy →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Link to="/store/orders" data-testid="store-my-orders" className="inline-flex items-center gap-2 mt-6 px-4 py-2 rounded-full border border-butter-border bg-white text-xs font-bold hover:bg-butter-wash transition-colors">
        📦 My Orders
      </Link>
    </div>
  );
}
