import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, Mail } from 'lucide-react';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  const onSubmit = useCallback(async () => {
    if (!email.trim()) return;
    setBusy(true); setError(null);
    try {
      const r = await api.forgotRequest({ email: email.trim() });
      setSent(true);
      if (r.dev_otp) localStorage.setItem('lm_dev_otp', r.dev_otp);
      localStorage.setItem('lm_reset_email', email.trim());
    } catch (e) {
      const msg = String(e?.message ?? '');
      if (msg.includes('404')) setError('No account found with that email.');
      else setError('Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }, [email]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: `linear-gradient(135deg, ${tones.cream.base}, ${tones.blush.wash}, ${tones.lavender.wash})` }}
      data-testid="forgot-password-screen">
      <div className="max-w-md w-full">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/auth/signin')} className="w-10 h-10 rounded-full border flex items-center justify-center"
            style={{ backgroundColor: tones.blush.base, borderColor: tones.blush.deep }} data-testid="forgot-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>FORGOT PASSWORD</h1>
        </div>

        <div className="rounded-3xl border p-6 shadow-sm bg-white" style={{ borderColor: tones.blush.border }}>
          {!sent ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-serif" style={{ color: colors.ink }}>
                Enter your email and we'll send you a 6-digit code to reset your password.
              </p>
              <input data-testid="forgot-email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email" type="email"
                className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
              <button data-testid="forgot-submit" onClick={onSubmit} disabled={busy || !email.trim()}
                className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-60 transition-all"
                style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}>
                {busy ? 'Sending...' : 'Send OTP'}
              </button>
              {error && <p className="text-sm font-sans font-semibold text-center" style={{ color: '#B04747' }} data-testid="forgot-error">{error}</p>}
            </div>
          ) : (
            <div className="text-center" data-testid="forgot-success">
              <Mail className="mx-auto" size={36} style={{ color: tones.blush.deep }} />
              <h2 className="font-serif font-bold text-lg mt-3" style={{ color: colors.ink }}>Check your email</h2>
              <p className="text-sm font-serif mt-2" style={{ color: colors.ink }}>
                We've sent a 6-digit code to <strong>{email}</strong>. If you don't receive it, contact <span className="underline">support@lusheminds.com</span>.
              </p>
              <button data-testid="forgot-continue" onClick={() => navigate('/auth/reset-password')}
                className="w-full mt-4 py-3 rounded-full border font-serif font-bold text-sm"
                style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}>
                Enter OTP
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
