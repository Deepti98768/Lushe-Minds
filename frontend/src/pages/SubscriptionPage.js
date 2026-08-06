import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { Crown, Check } from 'lucide-react';

export default function SubscriptionPage() {
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [sub, setSub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState(null);
  const t = tones.dustyLilac;

  useEffect(() => {
    (async () => {
      try {
        if (signedIn) { const r = await api.subscriptionMe(); setSub(r); }
      } catch {}
      setLoading(false);
    })();
  }, [signedIn]);

  const handleSubscribe = async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    setBuying(true); setError(null);
    try {
      const r = await api.subscriptionCreateOrder();
      if (r.razorpay?.is_dev_mode) {
        await api.subscriptionVerify({
          razorpay_order_id: r.razorpay.order_id,
          razorpay_payment_id: `pay_dev_${Date.now()}`,
          razorpay_signature: 'dev_success',
        });
        const updated = await api.subscriptionMe();
        setSub(updated);
      } else { setError('Payment gateway coming soon.'); }
    } catch (e) { setError(e?.message ?? 'Failed to subscribe.'); }
    setBuying(false);
  };

  const isActive = sub?.subscription?.status === 'active';

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="subscription-screen">
      <div className="max-w-md mx-auto px-4 py-8">
        <h1 className="font-serif font-bold text-2xl tracking-widest text-center" style={{ color: colors.ink }}>
          LM PLUS
        </h1>
        <p className="text-center text-sm font-serif mt-1" style={{ color: colors.mist }}>Your premium mental wellness companion</p>

        <div className="rounded-3xl border p-6 shadow-sm mt-6 text-center" style={{ backgroundColor: t.base, borderColor: t.deep }}>
          <Crown className="mx-auto" size={40} style={{ color: '#4B3D6B' }} />
          <h2 className="font-serif font-bold text-xl mt-3" style={{ color: colors.ink }}>
            {isActive ? 'You\'re an LM Plus member!' : 'Unlock LM Plus'}
          </h2>

          {isActive ? (
            <div className="mt-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-sans font-bold" style={{ backgroundColor: tones.sage.base, borderColor: tones.sage.deep, color: colors.ink }}>
                <Check size={14} /> Active
              </span>
            </div>
          ) : (
            <>
              <ul className="text-left mt-4 space-y-2 text-sm font-serif" style={{ color: colors.ink }}>
                <li className="flex items-center gap-2"><Check size={14} style={{ color: '#4B3D6B' }} /> Priority bookings with specialists</li>
                <li className="flex items-center gap-2"><Check size={14} style={{ color: '#4B3D6B' }} /> Exclusive forum badge & early store access</li>
                <li className="flex items-center gap-2"><Check size={14} style={{ color: '#4B3D6B' }} /> Premium content and guided programs</li>
                <li className="flex items-center gap-2"><Check size={14} style={{ color: '#4B3D6B' }} /> Ad-free experience</li>
              </ul>
              <button data-testid="subscribe-btn" onClick={handleSubscribe} disabled={buying || loading}
                className="w-full mt-6 py-3.5 rounded-full border font-serif font-bold text-sm disabled:opacity-50"
                style={{ backgroundColor: t.deep, borderColor: t.deep, color: '#4B3D6B' }}>
                {buying ? 'Processing...' : 'Subscribe to LM Plus'}
              </button>
            </>
          )}

          {error && <p className="text-sm font-sans font-semibold mt-3" style={{ color: '#B04747' }} data-testid="sub-error">{error}</p>}
        </div>
      </div>
    </div>
  );
}
