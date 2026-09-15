import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const SLIDES = [
  {
    title: 'Welcome to\nLushe Minds',
    sub: 'Mindful parenting & emotional wellness in one place',
    emoji: '🪷',
    gradient: 'from-[#F1EBFB] to-[#E6E0F8]',
  },
  {
    title: 'Track. Learn.\nThrive.',
    sub: 'Daily mood tracking, parenting insights, and a community of parents like you',
    emoji: '💛',
    gradient: 'from-[#FFFBE8] to-[#FFF3B0]',
  },
  {
    title: 'Your Wellness\nCompanion',
    sub: 'Shop curated tools. Subscribe to LM Plus. Join conversations that matter.',
    emoji: '🌿',
    gradient: 'from-[#E9F5E1] to-[#CDEAC0]',
  },
];

const SEEN_KEY = 'lm_onboarding_seen';

export default function Onboarding() {
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);
  const slide = SLIDES[idx];

  const finish = () => {
    try { localStorage.setItem(SEEN_KEY, '1'); } catch {}
    navigate('/', { replace: true });
  };

  const next = () => { if (idx < SLIDES.length - 1) setIdx(i => i + 1); else finish(); };

  return (
    <div className={`min-h-[80vh] bg-gradient-to-br ${slide.gradient} rounded-2xl flex flex-col items-center justify-center p-8 relative anim-fade-up`} data-testid={`onboarding-slide-${idx + 1}`}>
      {/* Skip */}
      <button onClick={finish} data-testid="onboarding-skip" className="absolute top-4 right-4 text-xs font-bold text-mist hover:text-ink">Skip</button>

      {/* Blob + emoji */}
      <div className="w-48 h-48 rounded-full bg-white/60 border-2 border-white/80 flex items-center justify-center shadow-lg mb-8">
        <div className="w-[78%] h-[78%] rounded-full bg-white/80 border border-white flex items-center justify-center">
          <span className="text-[78px] leading-none">{slide.emoji}</span>
        </div>
      </div>

      {/* Text */}
      <h1 className="font-display text-3xl font-extrabold text-center leading-tight whitespace-pre-line">{slide.title}</h1>
      <p className="text-sm opacity-80 text-center mt-3 max-w-xs">{slide.sub}</p>

      {/* Dots */}
      <div className="flex gap-1.5 mt-8" data-testid="onboarding-dots">
        {SLIDES.map((_, i) => (
          <div key={i} className={`h-2 rounded-full transition-all ${i === idx ? 'w-5 bg-ink' : 'w-2 bg-mist/40'}`} />
        ))}
      </div>

      {/* CTA */}
      <div className="mt-8">
        {idx === SLIDES.length - 1 ? (
          <button onClick={finish} data-testid="onboarding-get-started"
            className="px-7 py-4 rounded-full bg-gradient-to-r from-[#F4BEC3] to-[#E6E0F8] font-extrabold text-base tracking-wide shadow-lg hover:shadow-xl transition-shadow flex items-center gap-2">
            Get Started <span className="text-lg">→</span>
          </button>
        ) : (
          <button onClick={next} data-testid="onboarding-next" className="text-xs text-mist italic">Tap anywhere to continue</button>
        )}
      </div>

      {/* Click anywhere to advance (except on last slide) */}
      {idx < SLIDES.length - 1 && (
        <div className="absolute inset-0 cursor-pointer" onClick={next} data-testid="onboarding-tap-area" />
      )}
    </div>
  );
}
