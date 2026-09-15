import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';

export default function Subscription() {
  const navigate = useNavigate();
  const { signedIn, user } = useAuth();
  const [sub, setSub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!signedIn) { setLoading(false); return; }
    api.subscriptionMe().then(r => setSub(r)).catch(() => {}).finally(() => setLoading(false));
  }, [signedIn]);

  const subscribe = async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    setProcessing(true); setError(null);
    try {
      const order = await api.subscriptionCreateOrder();
      const rzp = order.razorpay;
      let payload;
      if (rzp.is_dev_mode) {
        payload = { razorpay_order_id: rzp.order_id, razorpay_payment_id: `pay_dev_${Date.now()}`, razorpay_signature: 'dev_success' };
      } else {
        payload = await new Promise((resolve, reject) => {
          const opts = {
            key: rzp.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
            amount: rzp.amount_paise, currency: 'INR', order_id: rzp.order_id,
            name: 'LUSHE MINDS · LM Plus', description: 'Monthly subscription',
            prefill: { name: user?.first_name || '', email: user?.email || '' },
            theme: { color: '#CBBFF0' },
            handler: (r) => resolve(r), modal: { ondismiss: () => reject(new Error('Cancelled')) },
          };
          new window.Razorpay(opts).open();
        });
      }
      await api.subscriptionVerify(payload);
      setSub({ is_active: true });
    } catch (e) { setError(e?.message || 'Failed'); } finally { setProcessing(false); }
  };

  if (!signedIn) return (
    <div className="max-w-md mx-auto text-center py-12 anim-fade-up">
      <span className="text-5xl block mb-3">🌸</span>
      <h1 className="font-display text-2xl font-bold mb-2">LM Plus</h1>
      <p className="text-sm text-mist mb-5">Sign in to manage your subscription.</p>
      <Link to="/auth/signin" className="px-6 py-2.5 rounded-full bg-lilac-deep font-bold text-sm">Sign in</Link>
    </div>
  );

  return (
    <div className="max-w-md mx-auto anim-fade-up" data-testid="subscription-screen">
      <h1 className="font-display text-2xl font-bold mb-5">✨ LM Plus</h1>
      {loading ? <p className="text-mist text-sm">Loading…</p> : sub?.is_active ? (
        <div className="bg-sage-wash border border-sage-deep rounded-card p-6 text-center" data-testid="sub-active">
          <span className="text-4xl block mb-2">✨</span>
          <p className="font-extrabold text-lg">You're an LM Plus member!</p>
          <p className="text-xs text-mist mt-2">Enjoy premium content, 15% store discount, and early access.</p>
        </div>
      ) : (
        <div className="bg-lilac-wash border border-lilac-deep rounded-card p-6 text-center" data-testid="sub-cta">
          <p className="font-extrabold text-2xl font-display">₹399<span className="text-sm font-body">/month</span></p>
          <ul className="mt-4 space-y-2 text-sm text-left max-w-xs mx-auto">
            {['15% off everything in LM Store', 'Exclusive content library', 'Early access to new features', 'Community badge & priority support'].map(i => <li key={i}>✓ {i}</li>)}
          </ul>
          {error && <p className="text-xs text-red-600 mt-3">{error}</p>}
          <button onClick={subscribe} disabled={processing} data-testid="subscribe-btn"
            className="mt-5 w-full py-3 rounded-full bg-lilac-deep font-bold text-sm hover:bg-lilac-base disabled:opacity-50">
            {processing ? 'Processing…' : 'Subscribe Now'}
          </button>
        </div>
      )}
    </div>
  );
}
