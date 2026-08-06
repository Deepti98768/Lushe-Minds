import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api, fullImageUrl } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowRight, ShoppingBag } from 'lucide-react';

export default function StorePage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [prods, cats] = await Promise.all([
        api.storeProducts(true, selectedCat || undefined),
        api.storeCategoriesList(),
      ]);
      setProducts(prods.products);
      setCategories(cats.categories);
      setError(null);
    } catch (e) {
      setError(e?.message ?? 'Could not load store.');
    } finally {
      setLoading(false);
    }
  }, [selectedCat]);

  useEffect(() => { load(); }, [load]);

  const catMap = useMemo(() => {
    const m = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.butter.wash }} data-testid="store-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="font-serif font-bold text-2xl tracking-widest" style={{ color: colors.ink }}>
          LM STORE
        </h1>
        <p className="text-sm font-serif mt-1" style={{ color: colors.mist }}>
          Books, printables, and comics from LUSHE MINDS.
        </p>

        {/* Category chips */}
        {categories.length > 0 && (
          <div className="flex gap-1.5 mt-4 overflow-x-auto pb-2" data-testid="store-cat-row">
            <button
              data-testid="store-cat-all"
              onClick={() => setSelectedCat(null)}
              className="px-3 py-1.5 rounded-full border text-xs font-sans font-bold whitespace-nowrap transition-all"
              style={{
                backgroundColor: !selectedCat ? tones.butter.deep : '#FFFFFF',
                borderColor: !selectedCat ? tones.butter.deep : tones.butter.border,
                color: colors.ink,
              }}
            >
              All
            </button>
            {categories.map((c) => {
              const active = selectedCat === c.id;
              return (
                <button
                  key={c.id}
                  data-testid={`store-cat-${c.slug}`}
                  onClick={() => setSelectedCat(active ? null : c.id)}
                  className="px-3 py-1.5 rounded-full border text-xs font-sans font-bold whitespace-nowrap transition-all"
                  style={{
                    backgroundColor: active ? tones.butter.deep : '#FFFFFF',
                    borderColor: active ? tones.butter.deep : tones.butter.border,
                    color: colors.ink,
                  }}
                >
                  {c.icon_emoji ? `${c.icon_emoji} ` : ''}{c.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Products */}
        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
          </div>
        ) : error ? (
          <p className="text-sm font-sans font-semibold mt-4" style={{ color: '#B04747' }} data-testid="store-error">{error}</p>
        ) : products.length === 0 ? (
          <p className="text-center text-sm font-serif italic mt-8" style={{ color: colors.mist }}>No products in this category yet ✨</p>
        ) : (
          <div className="flex flex-col gap-4 mt-4">
            {products.map((p, i) => {
              const cat = p.category_id ? catMap[p.category_id] : null;
              return (
                <motion.button
                  key={p.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  data-testid={`store-product-${p.id}`}
                  onClick={() => navigate(`/store/product/${p.id}`)}
                  className="flex gap-4 p-4 rounded-3xl border shadow-sm text-left transition-all hover:shadow-md hover:scale-[1.005] focus:outline-none focus:ring-2"
                  style={{ backgroundColor: tones.butter.base, borderColor: tones.butter.deep }}
                >
                  <div className="w-[72px] h-[72px] rounded-2xl bg-white flex items-center justify-center shrink-0 overflow-hidden">
                    {p.thumbnail_image_url ? (
                      <img src={fullImageUrl(p.thumbnail_image_url)} alt={p.title} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl">{p.emoji || '📦'}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap gap-1 mb-1">
                      {cat && (
                        <span className="px-1.5 py-0.5 rounded-full border text-[9px] font-sans font-bold bg-white" style={{ borderColor: tones.butter.deep, color: colors.ink }}>
                          {cat.icon_emoji ? `${cat.icon_emoji} ` : ''}{cat.name}
                        </span>
                      )}
                      {p.is_lm_plus_early_access && (
                        <span className="px-1.5 py-0.5 rounded-full border text-[9px] font-bold font-sans" style={{ backgroundColor: tones.dustyLilac.wash, borderColor: tones.dustyLilac.deep, color: '#4B3D6B' }}>
                          🎁 LM Plus early access
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif font-bold text-base line-clamp-2" style={{ color: colors.ink }}>{p.title}</h3>
                    <p className="text-xs font-serif opacity-70 mt-0.5 line-clamp-2" style={{ color: colors.ink }}>{p.description}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="font-serif font-bold text-lg" style={{ color: colors.ink }}>{p.price_display}</span>
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-sans font-bold bg-white" style={{ borderColor: tones.butter.deep, color: colors.ink }}>
                        Buy <ArrowRight size={12} />
                      </span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}

        {/* My Orders link */}
        <div className="flex justify-center mt-8">
          <button
            data-testid="store-my-orders"
            onClick={() => navigate('/store/orders')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-sans font-bold bg-white transition-all hover:shadow-sm"
            style={{ borderColor: tones.butter.border, color: colors.ink }}
          >
            <ShoppingBag size={16} /> My Orders
          </button>
        </div>
      </div>
    </div>
  );
}
