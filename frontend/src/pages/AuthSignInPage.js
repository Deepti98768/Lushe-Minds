import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft } from 'lucide-react';

export default function AuthSignInPage() {
  const navigate = useNavigate();
  const { signInWithResponse, getDeviceId } = useAuth();
  const [mode, setMode] = useState('signin');
  const [provider, setProvider] = useState('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');

  const emailSubmit = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      if (mode === 'signup') {
        if (!firstName.trim()) throw new Error('Please tell us your first name');
        const did = getDeviceId();
        const res = await api.emailSignup({ email: email.trim(), password, first_name: firstName.trim(), device_id: did });
        await signInWithResponse(res);
        navigate('/');
      } else {
        const res = await api.emailLogin({ email: email.trim(), password });
        await signInWithResponse(res);
        navigate('/');
      }
    } catch (e) {
      const msg = String(e?.message ?? '');
      if (msg.includes('409')) setError('That email is already registered. Try signing in instead.');
      else if (msg.includes('401')) setError('Invalid email or password.');
      else if (msg.includes('422')) setError('Please check your email format and password (min 8 chars).');
      else setError('Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }, [email, password, firstName, mode, navigate, signInWithResponse, getDeviceId]);

  const phoneSubmit = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      const digits = phone.replace(/[^\d+]/g, '');
      if (!digits) throw new Error('Please enter your phone number');
      await api.phoneSendOtp({ phone: digits });
      setError('OTP sent! (OTP verification UI coming soon)');
    } catch (e) {
      const msg = String(e?.message ?? '');
      setError(msg.includes('400') ? 'Please enter a valid phone number.' : 'Could not send code.');
    } finally { setBusy(false); }
  }, [phone]);

  const googleSubmit = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      const devEmail = email.trim() || `guest+${Date.now()}@lushemindsapp.com`;
      const devFirst = firstName.trim() || 'Friend';
      const did = getDeviceId();
      const res = await api.devGoogle({ email: devEmail, first_name: devFirst, device_id: did });
      await signInWithResponse(res);
      navigate('/');
    } catch { setError('Could not sign in with Google.'); }
    finally { setBusy(false); }
  }, [email, firstName, navigate, signInWithResponse, getDeviceId]);

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: `linear-gradient(135deg, ${tones.cream.base}, ${tones.blush.wash}, ${tones.lavender.wash})` }}
      data-testid="signin-screen"
    >
      <div className="max-w-md w-full">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: tones.blush.base, borderColor: tones.blush.deep }} data-testid="signin-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>WELCOME</h1>
        </div>

        {/* Mode toggle */}
        <div className="flex gap-2 p-1 rounded-full border bg-white mb-4" style={{ borderColor: tones.blush.border }} data-testid="signin-mode-toggle">
          {['signin', 'signup'].map((m) => (
            <button key={m} data-testid={`mode-${m}`} onClick={() => setMode(m)}
              className="flex-1 py-2.5 rounded-full border text-sm font-serif font-bold transition-all"
              style={{
                backgroundColor: mode === m ? tones.blush.deep : '#FFFFFF',
                borderColor: mode === m ? tones.blush.deep : tones.blush.border,
                color: colors.ink,
              }}>
              {m === 'signin' ? 'Sign in' : 'Sign up'}
            </button>
          ))}
        </div>

        {/* Provider tabs */}
        <div className="flex gap-2 mb-4" data-testid="signin-provider-tabs">
          {[{ key: 'phone', label: '📱 Phone' }, { key: 'email', label: '📧 Email' }, { key: 'google', label: '🔵 Google' }].map((p) => (
            <button key={p.key} data-testid={`provider-${p.key}`} onClick={() => setProvider(p.key)}
              className="flex-1 py-2.5 rounded-2xl border text-sm font-sans font-semibold transition-all"
              style={{
                backgroundColor: provider === p.key ? tones.blush.base : '#FFFFFF',
                borderColor: provider === p.key ? tones.blush.deep : tones.blush.border,
                color: provider === p.key ? colors.ink : colors.mist,
              }}>
              {p.label}
            </button>
          ))}
        </div>

        {/* Form */}
        <div className="rounded-3xl border p-6 shadow-sm bg-white" style={{ borderColor: tones.blush.border }}>
          <div className="flex flex-col gap-3">
            {mode === 'signup' && provider !== 'email' && (
              <input data-testid="signin-first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Your first name"
                className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
            )}

            {provider === 'phone' && (
              <>
                <input data-testid="signin-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (10 digits or +91…)" type="tel"
                  className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                  style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
                <button data-testid="signin-submit-phone" onClick={phoneSubmit} disabled={busy}
                  className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-60"
                  style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}>
                  {busy ? 'Sending...' : 'Send code'}
                </button>
              </>
            )}

            {provider === 'email' && (
              <>
                {mode === 'signup' && (
                  <input data-testid="signin-first-name-email" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Your first name"
                    className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                    style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
                )}
                <input data-testid="signin-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email"
                  className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                  style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
                <input data-testid="signin-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'Password (min 8)' : 'Password'} type="password"
                  className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                  style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
                <button data-testid="signin-submit-email" onClick={emailSubmit} disabled={busy}
                  className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-60"
                  style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}>
                  {busy ? 'Working...' : mode === 'signup' ? 'Create account' : 'Sign in'}
                </button>
              </>
            )}

            {provider === 'google' && (
              <>
                <div className="rounded-2xl border p-3" style={{ backgroundColor: tones.butter.wash, borderColor: tones.butter.deep }}>
                  <p className="text-xs font-sans font-semibold text-center" style={{ color: colors.ink }}>DEV mode — Google OAuth client not configured yet. This creates a demo account by email.</p>
                </div>
                <input data-testid="signin-google-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (any)" type="email"
                  className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                  style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
                <input data-testid="signin-google-first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Your first name"
                  className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                  style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
                <button data-testid="signin-submit-google" onClick={googleSubmit} disabled={busy}
                  className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-60"
                  style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}>
                  {busy ? 'Working...' : 'Continue with Dev Google'}
                </button>
              </>
            )}

            {error && <p className="text-sm font-sans font-semibold text-center" style={{ color: '#B04747' }} data-testid="signin-error">{error}</p>}
          </div>
        </div>

        <button data-testid="signin-guest" onClick={() => navigate('/')} className="block mx-auto mt-4 text-sm font-sans font-semibold underline" style={{ color: colors.mist }}>
          Continue as guest
        </button>
      </div>
    </div>
  );
}
