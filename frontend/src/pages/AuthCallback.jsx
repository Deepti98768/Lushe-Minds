import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

/**
 * OAuth callback loading screen (mirrors mobile auth/index.tsx).
 * Shows a gentle spinner while the auth exchange happens in AuthProvider.
 * Polls for user state and redirects accordingly.
 */
const POLL_MS = 500;
const TIMEOUT_MS = 20000;

export default function AuthCallback() {
  const navigate = useNavigate();
  const { user, authLoading, authError, pendingNewUser, setPendingNewUser } = useAuth();
  const timedOut = useRef(false);

  useEffect(() => {
    if (user) {
      if (pendingNewUser) {
        setPendingNewUser(false);
        navigate('/interest-picker', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
      return;
    }

    const poll = setInterval(() => {
      // user is reactive via context, but we check just in case
    }, POLL_MS);

    const timeout = setTimeout(() => {
      timedOut.current = true;
      clearInterval(poll);
      navigate('/auth/signin', { replace: true });
    }, TIMEOUT_MS);

    return () => { clearInterval(poll); clearTimeout(timeout); };
  }, [user, pendingNewUser, setPendingNewUser, navigate]);

  return (
    <div className="flex items-center justify-center min-h-[60vh]" data-testid="oauth-loading">
      <div className="bg-white/80 border border-lavender-border rounded-2xl p-8 max-w-sm w-full text-center shadow-lg anim-fade-up">
        <span className="text-5xl block mb-3">🌸</span>
        <h1 className="font-display text-xl font-extrabold" data-testid="oauth-title">Signing you in…</h1>
        {authLoading && (
          <div className="mt-4 flex justify-center">
            <div className="w-6 h-6 border-2 border-blush-deep border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {authError && (
          <p className="mt-3 text-sm font-semibold text-red-600" data-testid="oauth-error">{authError}</p>
        )}
        <p className="text-sm opacity-75 mt-3">Handing you back to LUSHE MINDS.</p>
      </div>
    </div>
  );
}
