import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft } from 'lucide-react';

export default function OrdersPage() {
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    (async () => {
      try {
        const r = await api.storeMyOrders();
        setOrders(r.orders);
      } catch {}
      setLoading(false);
    })();
  }, [signedIn, navigate]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.butter.wash }} data-testid="orders-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button onClick={() => navigate('/store')} className="flex items-center gap-2 text-sm font-sans font-semibold mb-4 hover:underline" style={{ color: colors.ink }} data-testid="orders-back">
          <ArrowLeft size={16} /> Back to Store
        </button>
        <h1 className="font-serif font-bold text-2xl tracking-widest mb-6" style={{ color: colors.ink }}>My Orders</h1>

        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
          </div>
        ) : orders.length === 0 ? (
          <p className="text-center text-sm font-serif italic" style={{ color: colors.mist }}>No orders yet ✨</p>
        ) : (
          <div className="flex flex-col gap-3">
            {orders.map((o) => (
              <div key={o.id} className="rounded-2xl border p-4 shadow-sm" style={{ backgroundColor: tones.butter.base, borderColor: tones.butter.deep }} data-testid={`order-${o.id}`}>
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{o.product_emoji || '📦'}</span>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-serif font-bold text-sm" style={{ color: colors.ink }}>{o.product_title || 'Product'}</h3>
                    <p className="text-xs font-sans" style={{ color: colors.mist }}>
                      {o.status === 'confirmed' ? '✅ Confirmed' : o.status === 'pending_payment' ? '⏳ Pending' : o.status}
                    </p>
                  </div>
                  <span className="font-serif font-bold text-sm" style={{ color: colors.ink }}>{o.amount_display}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
