import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function Orders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { api.storeMyOrders().then(r => setOrders(r.orders || [])).catch(() => {}).finally(() => setLoading(false)); }, []);

  return (
    <div className="max-w-2xl mx-auto anim-fade-up" data-testid="my-orders-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink" data-testid="my-orders-back"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold tracking-wider mb-5">MY ORDERS</h1>
      {loading ? <p className="text-mist text-sm mt-6 text-center">Loading…</p> : orders.length === 0 ? (
        <p className="text-mist text-sm text-center italic mt-6">No orders yet.</p>
      ) : (
        <div className="space-y-3">
          {orders.map(o => (
            <div key={o.id} className="bg-white border border-butter-border rounded-xl p-4 shadow-sm" data-testid={`my-order-${o.id}`}>
              <div className="flex items-center gap-3">
                <span className="text-2xl">{o.product_emoji || '📦'}</span>
                <div className="flex-1"><p className="font-extrabold text-sm">{o.product_title}</p><p className="text-xs text-mist mt-0.5">{o.amount_display} · {o.status}</p></div>
              </div>
              {(o.status === 'confirmed' || o.status === 'fulfilled') && (
                <button onClick={() => navigate(`/store/product/${o.product_id}`)} data-testid={`my-order-play-${o.id}`}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-butter-deep bg-butter-base text-xs font-bold hover:bg-butter-wash">
                  ▶ Play / Open
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
