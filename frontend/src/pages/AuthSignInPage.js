import { useState, useCallback, useMemo } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, Check, X } from 'lucide-react';

function passwordRules(pw) {
  return { minLen: pw.length >= 8, hasNum: /\d/.test(pw), hasSpecial: /[^A-Za-z0-9]/.test(pw) };
}

function RuleIndicator({ ok, label }) {
  return (
    <div className="flex items-center gap-1.5 text-xs font-sans font-semibold" style={{ color: ok ? '#3A7D44' : colors.mist }}>
      {ok ? <Check size={12} /> : <X size={12} />} {label}
    </div>
  );
}

export default function AuthSignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signInWithResponse, getDeviceId } = useAuth();
  const [mode, setMode] = useState('signin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [firstName, setFirstName] = useState('');
  const [remember, setRemember] = useState(true);

  const toast = location.state?.toast;
  const rules = useMemo(() => passwordRules(password), [password]);
  const pwMatch = password.length > 0 && password === confirmPw;
  const signupValid = rules.minLen && rules.hasNum && rules.hasSpecial && pwMatch && firstName.trim() && email.trim();

  const emailSubmit = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      if (mode === 'signup') {
        if (!firstName.trim()) throw new Error('Please tell us your first name');
        if (!rules.minLen || !rules.hasNum || !rules.hasSpecial) throw new Error('Password does not meet requirements.');
        if (!pwMatch) throw new Error('Passwords do not match.');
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
      else if (msg.includes('422')) setError('Please check your email format and password requirements.');
      else setError(msg || 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }, [email, password, firstName, mode, remember, rules, pwMatch, navigate, signInWithResponse, getDeviceId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: `linear-gradient(135deg, ${tones.cream.base}, ${tones.blush.wash}, ${tones.lavender.wash})` }}
      data-testid="signin-screen">
      <div className="max-w-md w-full">
        {/* Toast from reset-password */}
        {toast && (
          <div className="rounded-2xl border p-3 mb-4 text-center" style={{ backgroundColor: tones.sage.base, borderColor: tones.sage.deep }} data-testid="signin-toast">
            <p className="text-sm font-sans font-semibold" style={{ color: colors.ink }}>{toast}</p>
          </div>
        )}

        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-full border flex items-center justify-center"
            style={{ backgroundColor: tones.blush.base, borderColor: tones.blush.deep }} data-testid="signin-back">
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
            <input data-testid="signin-password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Password' : 'Password'} type="password"
              className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />

            {mode === 'signup' && (
              <>
                <input data-testid="signin-confirm-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Confirm password" type="password"
                  className="px-4 py-3 rounded-2xl border text-sm font-sans font-semibold focus:outline-none focus:ring-2"
                  style={{ backgroundColor: tones.cream.wash, borderColor: '#F0DFB7', color: colors.ink }} />
                <div className="flex flex-wrap gap-x-4 gap-y-1 px-1" data-testid="signup-password-rules">
                  <RuleIndicator ok={rules.minLen} label="Min 8 chars" />
                  <RuleIndicator ok={rules.hasNum} label="1 number" />
                  <RuleIndicator ok={rules.hasSpecial} label="1 special char" />
                  <RuleIndicator ok={pwMatch} label="Passwords match" />
                </div>
              </>
            )}

            {mode === 'signin' && (
              <>
                <div className="flex items-center justify-between px-1">
                  <label className="flex items-center gap-2 cursor-pointer" htmlFor="remember-me" data-testid="remember-me-label">
                    <input id="remember-me" type="checkbox" data-testid="remember-me-checkbox"
                      checked={remember} onChange={(e) => setRemember(e.target.checked)}
                      className="w-4 h-4 rounded accent-pink-300" />
                    <span className="text-sm font-sans font-semibold" style={{ color: colors.ink }}>Remember me</span>
                  </label>
                  <Link to="/auth/forgot-password" className="text-sm font-sans font-semibold underline" style={{ color: tones.dustyLilac.deep }}
                    data-testid="forgot-password-link">
                    Forgot Password?
                  </Link>
                </div>
              </>
            )}

            <button data-testid="signin-submit-email" onClick={emailSubmit}
              disabled={busy || (mode === 'signup' && !signupValid)}
              className="w-full py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-50 transition-all hover:shadow-sm focus:outline-none focus:ring-2"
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
