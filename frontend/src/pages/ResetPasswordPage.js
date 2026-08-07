import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, Check, X } from 'lucide-react';

function passwordRules(pw) {
  return {
    minLen: pw.length >= 8,
    hasNum: /\d/.test(pw),
    hasSpecial: /[^A-Za-z0-9]/.test(pw),
  };
}

function RuleIndicator({ ok, label }) {
  return (
    <div className="flex items-center gap-1.5 text-xs font-sans font-semibold"
      style={{ color: ok ? '#3A7D44' : colors.mist }}>
      {ok ? <Check size={12} /> : <X size={12} />} {label}
    </div>
  );
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const email = localStorage.getItem('lm_reset_email') || '';
  const rules = useMemo(() => passwordRules(password), [password]);
  const match = password.length > 0 && password === confirm;
  const allValid = rules.minLen && rules.hasNum && rules.hasSpecial && match;

  const onSubmit = useCallback(async () => {
    if (!allValid || !otp.trim()) return;
    setBusy(true); setError(null);
    try {
      const { reset_token } = await api.forgotVerify({ email, otp: otp.trim() });
      await api.forgotReset({ reset_token, new_password: password });
      localStorage.removeItem('lm_reset_email');
      localStorage.removeItem('lm_dev_otp');
      navigate('/auth/signin', { state: { toast: 'Password reset. Please sign in with your new password.' } });
    } catch (e) {
      const msg = String(e?.message ?? '');
      if (msg.includes('expired') || msg.includes('invalid') || msg.includes('400') || msg.includes('401'))
        setError('Invalid or expired OTP. Please request a new one.');
      else if (msg.includes('password'))
        setError('Password does not meet requirements.');
      else setError('Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }, [allValid, otp, email, password, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: `linear-gradient(135deg, ${tones.cream.base}, ${tones.blush.wash}, ${tones.lavender.wash})` }}
      data-testid="reset-password-screen">
      <div className="max-w-md w-full">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/auth/forgot-password')} className="w-10 h-10 rounded-full border flex items-center justify-center"
            style={{ backgroundColor: tones.blush.base, borderColor: tones.blush.deep }} data-testid="reset-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>RESET PASSWORD</h1>
        </div>

        <div className="rounded-3xl border p-6 shadow-sm bg-white" style={{ borderColor: tones.blush.border }}>
          <div className="flex flex-col gap-3">
            <p className="text-sm font-serif" style={{ color: colors.ink }}>
              Enter the 6-digit code sent to <strong>{email || 'your email'}</strong>.
            </p>
            <input data-testid="reset-otp" value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder="6-digit OTP" inputMode="numeric" maxLength={6}
              className="px-4 py-3 rounded-2xl border text-sm font-sans font-bold tracking-[0.3em] text-center focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
            <input data-testid="reset-password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="New password" type="password"
              className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
            <input data-testid="reset-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)}
              placeholder="Confirm new password" type="password"
              className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />

            <div className="flex flex-wrap gap-x-4 gap-y-1 px-1" data-testid="password-rules">
              <RuleIndicator ok={rules.minLen} label="Min 8 chars" />
              <RuleIndicator ok={rules.hasNum} label="1 number" />
              <RuleIndicator ok={rules.hasSpecial} label="1 special char" />
              <RuleIndicator ok={match} label="Passwords match" />
            </div>

            <button data-testid="reset-submit" onClick={onSubmit} disabled={busy || !allValid || otp.length < 6}
              className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-50 transition-all"
              style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}>
              {busy ? 'Resetting...' : 'Reset Password'}
            </button>
            {error && <p className="text-sm font-sans font-semibold text-center" style={{ color: '#B04747' }} data-testid="reset-error">{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
