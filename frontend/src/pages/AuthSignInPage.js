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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [remember, setRemember] = useState(true);

  const emailSubmit = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      if (mode === 'signup') {
        if (!firstName.trim()) throw new Error('Please tell us your first name');
        const did = getDeviceId();
        const res = await api.emailSignup({ email: email.trim(), password, first_name: firstName.trim(), device_id: did });
        await signInWithResponse(res, true);
        navigate('/');
      } else {
        const res = await api.emailLogin({ email: email.trim(), password });
        await signInWithResponse(res, remember);
        navigate('/');
      }
    } catch (e) {
      const msg = String(e?.message ?? '');
      if (msg.includes('409')) setError('That email is already registered. Try signing in instead.');
      else if (msg.includes('401')) setError('Invalid email or password.');
      else if (msg.includes('422')) setError('Please check your email format and password (min 8 chars).');
      else setError('Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }, [email, password, firstName, mode, remember, navigate, signInWithResponse, getDeviceId]);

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
            <button key={m} data-testid={`mode-${m}`} onClick={() => { setMode(m); setError(null); }}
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

        {/* Form */}
        <div className="rounded-3xl border p-6 shadow-sm bg-white" style={{ borderColor: tones.blush.border }}>
          <div className="flex flex-col gap-3">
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

            {mode === 'signin' && (
              <label className="flex items-center gap-2 cursor-pointer px-1" htmlFor="remember-me" data-testid="remember-me-label">
                <input id="remember-me" type="checkbox" data-testid="remember-me-checkbox"
                  checked={remember} onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded accent-pink-300" />
                <span className="text-sm font-sans font-semibold" style={{ color: colors.ink }}>Remember me</span>
              </label>
            )}

            <button data-testid="signin-submit-email" onClick={emailSubmit} disabled={busy}
              className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-60 transition-all hover:shadow-sm focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}>
              {busy ? 'Working...' : mode === 'signup' ? 'Create account' : 'Sign in'}
            </button>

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
