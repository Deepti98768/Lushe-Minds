import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPw, setNewPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const requestOtp = async (e) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await api.forgotPasswordRequest(email.trim()); setStep(2); } catch (e) { setError(e?.message || 'Failed'); } finally { setBusy(false); }
  };
  const verifyOtp = async (e) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { const r = await api.forgotPasswordVerify(email.trim(), otp); setResetToken(r.reset_token); setStep(3); } catch (e) { setError(e?.message || 'Invalid OTP'); } finally { setBusy(false); }
  };
  const resetPw = async (e) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await api.forgotPasswordReset(resetToken, newPw); navigate('/auth/signin'); } catch (e) { setError(e?.message || 'Failed'); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-md mx-auto anim-fade-up" data-testid="forgot-password-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink" data-testid="forgot-back"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-6">Forgot Password</h1>

      <div className="bg-white border border-blush-border rounded-card p-6 shadow-sm">
        {step === 1 && (
          <form onSubmit={requestOtp} className="space-y-4">
            <p className="text-sm text-mist">Enter your email and we'll send a reset code.</p>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" data-testid="forgot-email" required className="w-full bg-cream-wash border border-butter-border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blush-deep" />
            <button type="submit" disabled={busy} data-testid="forgot-submit" className="w-full py-3 rounded-full bg-blush-deep font-bold text-sm disabled:opacity-50">
              {busy ? 'Sending…' : 'Send Reset Code'}
            </button>
          </form>
        )}
        {step === 2 && (
          <form onSubmit={verifyOtp} className="space-y-4">
            <p className="text-sm text-mist">Enter the code sent to <strong>{email}</strong></p>
            <input value={otp} onChange={e => setOtp(e.target.value)} placeholder="6-digit code" data-testid="forgot-otp" required className="w-full bg-cream-wash border border-butter-border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blush-deep tracking-[6px] text-center text-lg" />
            <button type="submit" disabled={busy} data-testid="forgot-verify" className="w-full py-3 rounded-full bg-blush-deep font-bold text-sm disabled:opacity-50">{busy ? 'Verifying…' : 'Verify'}</button>
          </form>
        )}
        {step === 3 && (
          <form onSubmit={resetPw} className="space-y-4">
            <p className="text-sm text-mist">Set your new password.</p>
            <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="New password" data-testid="forgot-new-pw" required minLength={8} className="w-full bg-cream-wash border border-butter-border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blush-deep" />
            <button type="submit" disabled={busy} data-testid="forgot-reset" className="w-full py-3 rounded-full bg-mint-deep font-bold text-sm disabled:opacity-50">{busy ? 'Resetting…' : 'Reset Password'}</button>
          </form>
        )}
        {error && <p className="text-xs font-semibold text-red-600 mt-3 text-center" data-testid="forgot-error">{error}</p>}
      </div>
    </div>
  );
}
