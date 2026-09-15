import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';

function genDevPaymentId() { return `pay_dev_${Array.from({length:24},()=>Math.floor(Math.random()*16).toString(16)).join('')}`; }

export default function Checkout() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { api.storeProduct(productId).then(r => setProduct(r.product)).catch(() => {}); }, [productId]);

  const pay = useCallback(async () => {
    setProcessing(true); setError(null);
    try {
      const created = await api.storeCreateOrder(productId);
      const rzp = created.razorpay;
      let payload;
      if (rzp.is_dev_mode) {
        payload = { razorpay_order_id: rzp.order_id, razorpay_payment_id: genDevPaymentId(), razorpay_signature: 'dev_success' };
      } else {
        payload = await new Promise((resolve, reject) => {
          const opts = {
            key: rzp.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
            amount: rzp.amount_paise,
            currency: rzp.currency || 'INR',
            order_id: rzp.order_id,
            name: 'LUSHE MINDS · LM Store',
            description: product?.title || '',
            prefill: { name: [user?.first_name, user?.last_name].filter(Boolean).join(' '), email: user?.email || '', contact: user?.phone || '' },
            theme: { color: '#F5DE84' },
            handler: (r) => resolve({ razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature }),
            modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
          };
          const w = new window.Razorpay(opts);
          w.open();
        });
      }
      const verified = await api.storeVerifyOrder(created.order.id, payload);
      navigate(`/store/success/${verified.order.id}`, { replace: true });
    } catch (e) { setError(e?.message || 'Payment failed.'); } finally { setProcessing(false); }
  }, [productId, product, user, navigate]);

  if (!product) return <p className="text-mist text-center mt-12">Loading…</p>;

  return (
    <div className="max-w-md mx-auto anim-fade-up" data-testid="checkout-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink" data-testid="checkout-back"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold tracking-wider mb-5">CHECKOUT</h1>

      <div className="bg-white border border-butter-border rounded-card p-6 shadow-sm">
        <p className="text-[10px] font-bold text-mist tracking-wider mb-3">ORDER SUMMARY</p>
        <div className="flex items-center gap-3">
          <span className="text-3xl">{product.emoji || '📦'}</span>
          <div className="flex-1"><p className="font-semibold text-sm">{product.title}</p></div>
          <span className="font-bold">{product.price_display}</span>
        </div>
        <hr className="my-4 border-butter-border" />
        <div className="flex justify-between items-center">
          <span className="font-bold">Total</span>
          <span className="font-extrabold text-xl">{product.price_display}</span>
        </div>
        <p className="text-[10px] text-mist italic mt-2">LM PLUS members save 15% ✨ Discount applied at payment if active.</p>
      </div>

      <div className="mt-3 inline-block px-3 py-1 rounded-full bg-green-50 border border-green-200 text-xs font-semibold text-green-800" data-testid="checkout-secure-chip">
        🔒 Secure payment by Razorpay
      </div>

      {error && <div className="mt-3 bg-red-50 border border-red-200 rounded-xl p-3 text-xs font-semibold text-red-700" data-testid="checkout-error">{error}</div>}

      <button onClick={pay} disabled={processing} data-testid="checkout-pay-btn"
        className="w-full mt-6 py-3.5 rounded-full bg-butter-deep border border-butter-deep font-bold text-sm hover:bg-butter-base transition-colors disabled:opacity-50">
        {processing ? 'Processing…' : `Pay ${product.price_display}`}
      </button>
    </div>
  );
}
