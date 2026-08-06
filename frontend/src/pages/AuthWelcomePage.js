import { useNavigate } from 'react-router-dom';
import { tones, colors } from '@/lib/theme';

export default function AuthWelcomePage() {
  const navigate = useNavigate();

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: `linear-gradient(135deg, ${tones.cream.base}, ${tones.blush.wash}, ${tones.lavender.wash})` }}
      data-testid="welcome-screen"
    >
      <div className="max-w-md w-full">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-4 h-4 rounded-full" style={{ backgroundColor: tones.blush.deep }} />
          <h1 className="font-serif font-bold text-2xl tracking-widest" style={{ color: colors.ink }}>LUSHE MINDS</h1>
        </div>
        <p className="font-serif font-semibold text-sm ml-7 mb-8" style={{ color: colors.mist }}>
          Nurturing Minds, Strengthening Human Connections
        </p>

        <div className="rounded-3xl border p-8 shadow-sm text-center" style={{ backgroundColor: tones.blush.wash, borderColor: tones.blush.border }} data-testid="welcome-hero">
          <span className="text-4xl">🌸</span>
          <h2 className="font-serif font-bold text-xl mt-4" style={{ color: colors.ink }}>SIGN IN TO SAVE YOUR JOURNEY.</h2>
          <p className="font-serif text-sm mt-2 opacity-80" style={{ color: colors.ink }}>
            Your mood check-ins, gratitude notes, and small acts of kindness will follow you across devices. You can also continue as a guest — nothing changes.
          </p>
        </div>

        <button
          data-testid="welcome-signin"
          onClick={() => navigate('/auth/signin')}
          className="w-full mt-6 py-3.5 rounded-full border font-serif font-bold text-sm transition-all hover:shadow-md focus:outline-none focus:ring-2"
          style={{ backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, color: colors.ink }}
        >
          Sign in
        </button>

        <button
          data-testid="welcome-guest"
          onClick={() => navigate('/')}
          className="w-full mt-3 py-3 rounded-full border font-sans font-semibold text-sm bg-white transition-all hover:shadow-sm focus:outline-none focus:ring-2"
          style={{ borderColor: tones.blush.border, color: colors.ink }}
        >
          Continue as guest
        </button>

        <p className="text-center text-xs font-serif mt-6" style={{ color: colors.mist }}>
          By continuing you agree to our warm, non-judgmental space rules.
        </p>
      </div>
    </div>
  );
}
