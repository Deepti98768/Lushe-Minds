import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

export default function Welcome() {
  const navigate = useNavigate();
  return (
    <div className="max-w-md mx-auto text-center anim-fade-up py-12" data-testid="welcome-screen">
      <div className="flex items-center justify-center gap-2 mb-1">
        <div className="w-4 h-4 rounded-full bg-blush-deep" />
        <span className="font-display font-extrabold text-2xl tracking-[3px]">LUSHE MINDS</span>
      </div>
      <p className="text-xs font-semibold text-mist mb-8">Nurturing Minds, Strengthening Human Connections</p>

      <div className="bg-blush-wash border border-blush-border rounded-card p-8 shadow-sm" data-testid="welcome-hero">
        <span className="text-5xl block">🌸</span>
        <h1 className="font-display text-xl font-extrabold mt-4">SIGN IN TO SAVE YOUR JOURNEY.</h1>
        <p className="text-sm opacity-80 mt-2 leading-relaxed">Your mood check-ins, gratitude notes, and small acts of kindness will follow you across devices. You can also continue as a guest — nothing changes.</p>
      </div>

      <Link to="/auth/signin" data-testid="welcome-signin"
        className="block w-full mt-6 py-3.5 rounded-full bg-blush-deep border border-blush-deep font-bold text-sm text-center hover:brightness-95 transition-all">
        Sign in
      </Link>
      <button onClick={() => navigate('/')} data-testid="welcome-guest"
        className="w-full mt-3 py-3 rounded-full bg-white border border-blush-border font-semibold text-sm hover:bg-blush-wash transition-colors">
        Continue as guest
      </button>
      <p className="text-xs text-mist mt-6">By continuing you agree to our warm, non-judgmental space rules.</p>
    </div>
  );
}
