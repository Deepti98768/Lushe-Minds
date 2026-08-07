import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, fullImageUrl } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { useAdminGuard } from './useAdminGuard';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

export default function AdminProductsPage() {
  useAdminGuard();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { const r = await api.storeProducts(false); setProducts(r.products || []); } catch {}
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggleActive = async (p) => {
    try { await api.adminPatchProduct(p.id, { is_active: !p.is_active }); load(); } catch {}
  };
  const deleteProduct = async (p) => {
    if (!window.confirm(`Delete "${p.title}"?`)) return;
    try { await api.adminDeleteProduct(p.id); load(); } catch {}
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.cream.wash }} data-testid="admin-products-screen">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-serif font-bold text-2xl" style={{ color: colors.ink }}>Store Products</h1>
          <button onClick={() => navigate('/admin/store/products/new')} data-testid="admin-add-product"
            className="flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-sans font-bold"
            style={{ backgroundColor: tones.butter.deep, borderColor: tones.butter.deep, color: colors.ink }}>
            <Plus size={16} /> New Product
          </button>
        </div>
        {loading ? (
          <div className="flex justify-center py-10"><div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} /></div>
        ) : products.length === 0 ? (
          <p className="text-sm font-serif" style={{ color: colors.mist }}>No products yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {products.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-3 rounded-2xl border bg-white" style={{ borderColor: tones.cream.border }} data-testid={`admin-product-${p.id}`}>
                <div className="w-12 h-12 rounded-xl bg-gray-50 flex items-center justify-center overflow-hidden shrink-0">
                  {p.thumbnail_image_url ? <img src={fullImageUrl(p.thumbnail_image_url)} alt="" className="w-full h-full object-cover" /> : <span className="text-xl">{p.emoji || '📦'}</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-serif font-bold text-sm truncate" style={{ color: colors.ink }}>{p.title}</p>
                  <p className="text-xs font-sans" style={{ color: colors.mist }}>{p.price_display} · {p.is_active ? '✅ Active' : '⏸️ Inactive'}</p>
                </div>
                <button onClick={() => toggleActive(p)} title="Toggle active" data-testid={`toggle-${p.id}`}
                  className="p-2 rounded-lg hover:bg-gray-50">{p.is_active ? <ToggleRight size={20} style={{ color: '#3A7D44' }} /> : <ToggleLeft size={20} style={{ color: colors.mist }} />}</button>
                <button onClick={() => navigate(`/admin/store/products/${p.id}/edit`)} title="Edit" data-testid={`edit-${p.id}`}
                  className="p-2 rounded-lg hover:bg-gray-50"><Pencil size={16} style={{ color: colors.ink }} /></button>
                <button onClick={() => deleteProduct(p)} title="Delete" data-testid={`delete-${p.id}`}
                  className="p-2 rounded-lg hover:bg-red-50"><Trash2 size={16} style={{ color: '#B04747' }} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
