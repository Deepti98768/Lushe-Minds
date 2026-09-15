import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, Check } from 'lucide-react';
import { api } from '../api';
import { useAuth, getDeviceId } from '../auth';

const SPECIAL_RE = /[!@#$%^&*()_+\-=]/;
function pwChecks(pw) {
  return { length: pw.length >= 8, number: /\d/.test(pw), special: SPECIAL_RE.test(pw) };
}

export default function SignIn() {
  const navigate = useNavigate();
  const { signInWithResponse } = useAuth();
  const [mode, setMode] = useState('signin');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState(null);
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');

  const checks = useMemo(() => pwChecks(password), [password]);
  const pwOk = checks.length && checks.number && checks.special;

  const submit = useCallback(async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      if (mode === 'signup') {
        if (!firstName.trim()) throw new Error('Please tell us your first name');
        if (!pwOk) throw new Error('Please satisfy all password rules.');
        const res = await api.emailSignup({ email: email.trim(), password, first_name: firstName.trim(), device_id: getDeviceId() });
        await signInWithResponse(res, { remember });
        navigate(res.is_new_user ? '/interest-picker' : '/', { replace: true });
      } else {
        const res = await api.emailLogin({ email: email.trim(), password });
        await signInWithResponse(res, { remember });
        navigate('/', { replace: true });
      }
    } catch (e) {
      const msg = String(e?.message || '');
      if (msg.includes('409')) setError('Email already registered. Try signing in.');
      else if (msg.includes('401')) setError('Invalid email or password.');
      else if (msg.includes('422')) setError('Please check your email format.');
      else setError(msg || 'Something went wrong.');
    } finally { setBusy(false); }
  }, [email, password, firstName, mode, remember, pwOk, navigate, signInWithResponse]);

  const signInWithGoogle = useCallback(async () => {
    setGoogleBusy(true); setError(null);
    try {
      const redirectUrl = window.location.origin + '/';
      window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    } catch (e) {
      setError(e?.message || 'Google sign-in failed.');
      setGoogleBusy(false);
    }
  }, []);

  return (
    <div className="max-w-md mx-auto anim-fade-up" data-testid="signin-screen">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate(-1)} data-testid="signin-back" className="w-10 h-10 rounded-full bg-blush-base border border-blush-deep flex items-center justify-center hover:bg-blush-wash"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-display text-2xl font-bold">WELCOME</h1>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-1 p-1 bg-white border border-blush-border rounded-full mb-5" data-testid="signin-mode-toggle">
        {['signin', 'signup'].map(m => (
          <button key={m} onClick={() => setMode(m)} data-testid={`mode-${m}`}
            className={`flex-1 py-2.5 rounded-full text-sm font-bold transition-colors ${mode === m ? 'bg-blush-deep' : 'hover:bg-blush-wash'}`}>
            {m === 'signin' ? 'Sign in' : 'Sign up'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="bg-white border border-blush-border rounded-card p-6 space-y-4 shadow-sm">
        {mode === 'signup' && (
          <input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Your first name" data-testid="signin-first-name"
            className="w-full bg-cream-wash border border-butter-border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blush-deep" />
        )}
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" data-testid="signin-email" autoComplete="email"
          className="w-full bg-cream-wash border border-butter-border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blush-deep" />
        <div className="flex items-center gap-2">
          <input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'Create password' : 'Password'} data-testid="signin-password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            className="flex-1 bg-cream-wash border border-butter-border rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blush-deep" />
          <button type="button" onClick={() => setShowPw(!showPw)} data-testid="signin-show-pw" className="w-10 h-10 rounded-full border border-blush-border flex items-center justify-center bg-white hover:bg-blush-wash">
            {showPw ? <EyeOff className="w-4 h-4 text-mist" /> : <Eye className="w-4 h-4 text-mist" />}
          </button>
        </div>

        {mode === 'signup' ? (
          <div className="space-y-1.5" data-testid="signin-strength">
            {[{ ok: checks.length, label: 'At least 8 characters', tid: 'strength-length' }, { ok: checks.number, label: 'Includes a number', tid: 'strength-number' }, { ok: checks.special, label: 'Includes a special char (!@#$%^&*)', tid: 'strength-special' }].map(c => (
              <div key={c.tid} className="flex items-center gap-2" data-testid={c.tid}>
                <div className={`w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] ${c.ok ? 'bg-sage-deep' : 'bg-blush-wash border border-blush-border'}`}>{c.ok && <Check className="w-3 h-3" />}</div>
                <span className={`text-xs ${c.ok ? 'font-bold text-ink' : 'text-mist'}`}>{c.label}</span>
              </div>
            ))}
          </div>
        ) : (
          <Link to="/auth/forgot-password" data-testid="signin-forgot-password" className="block text-right text-xs font-bold underline text-ink hover:text-blush-deep">Forgot password?</Link>
        )}

        <label className="flex items-center gap-2 cursor-pointer" data-testid="signin-remember">
          <div className={`w-5 h-5 rounded border flex items-center justify-center ${remember ? 'bg-blush-base border-blush-deep' : 'bg-white border-blush-border'}`} onClick={() => setRemember(!remember)}>
            {remember && <Check className="w-3 h-3" />}
          </div>
          <span className="text-xs font-semibold">Remember me on this device</span>
        </label>

        <button type="submit" disabled={busy || (mode === 'signup' && !pwOk)} data-testid="signin-submit"
          className="w-full py-3.5 rounded-full bg-blush-deep border border-blush-deep font-bold text-sm hover:bg-blush-base transition-colors disabled:opacity-50">
          {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
        </button>

        {error && <p className="text-center text-xs font-semibold text-red-600" data-testid="signin-error">{error}</p>}
      </form>

      {/* Google */}
      <div className="flex items-center gap-3 my-5"><div className="flex-1 h-px bg-blush-border" /><span className="text-[10px] font-bold text-mist tracking-wider uppercase">or</span><div className="flex-1 h-px bg-blush-border" /></div>
      <button onClick={signInWithGoogle} disabled={googleBusy} data-testid="signin-google"
        className="w-full flex items-center justify-center gap-3 py-3.5 bg-white border border-lilac-deep rounded-full font-bold text-sm shadow-sm hover:bg-lavender-wash transition-colors disabled:opacity-50">
        <span className="w-6 h-6 rounded-full bg-cream-wash border border-lilac-deep flex items-center justify-center font-extrabold text-xs text-blue-500">G</span>
        Continue with Google
      </button>

      <button onClick={() => navigate('/')} data-testid="signin-guest" className="block mx-auto mt-5 text-xs font-semibold text-mist underline hover:text-ink">Continue as guest</button>
    </div>
  );
}
