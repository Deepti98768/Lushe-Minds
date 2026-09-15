import React, { useCallback, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';

const OPTIONS = [
  { key: 'parenting', emoji: '🌸', title: 'Parenting', sub: 'Child development, behaviour, and family life.', tone: 'mint' },
  { key: 'relationships', emoji: '💞', title: 'Relationships', sub: 'Partnerships, communication, and connection.', tone: 'lavender' },
  { key: 'personal_wellness', emoji: '🪷', title: 'Personal wellness', sub: 'Anxiety, self-worth, and emotional balance.', tone: 'lilac' },
];

export default function InterestPicker() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);

  const savePick = useCallback(async () => {
    if (!pick) return;
    setBusy(true);
    try { await api.patchMe({ interest_area: pick }); await refresh(); }
    catch {} finally { setBusy(false); navigate('/'); }
  }, [pick, refresh, navigate]);

  return (
    <div className="max-w-md mx-auto anim-fade-up py-8" data-testid="interest-picker-screen">
      <p className="text-[11px] font-bold tracking-wider text-mist mb-1">ONE SOFT QUESTION</p>
      <h1 className="font-display text-2xl font-extrabold leading-tight" data-testid="interest-title">WHAT BRINGS YOU TO LUSHE MINDS TODAY?</h1>
      <p className="text-sm opacity-75 mt-2 mb-6">Pick the area closest to your heart right now. It helps us surface the right resources — you can change this anytime in your profile.</p>

      <div className="space-y-3">
        {OPTIONS.map(opt => {
          const active = pick === opt.key;
          return (
            <button key={opt.key} onClick={() => setPick(opt.key)} data-testid={`interest-option-${opt.key}`}
              className={`w-full flex items-center gap-3 p-4 rounded-card border shadow-sm text-left transition-all hover:shadow-md ${active ? `bg-${opt.tone}-base border-${opt.tone}-deep` : `bg-white border-${opt.tone}-border`}`}>
              <div className={`w-12 h-12 rounded-full bg-${opt.tone}-wash border border-${opt.tone}-deep flex items-center justify-center`}>
                <span className="text-2xl">{opt.emoji}</span>
              </div>
              <div className="flex-1">
                <p className="font-extrabold text-base">{opt.title}</p>
                <p className="text-xs opacity-70 mt-0.5">{opt.sub}</p>
              </div>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${active ? `bg-${opt.tone}-deep border-${opt.tone}-deep` : `border-${opt.tone}-border`}`}>
                {active && <span className="font-extrabold text-xs">✓</span>}
              </div>
            </button>
          );
        })}
      </div>

      <button onClick={savePick} disabled={!pick || busy} data-testid="interest-continue"
        className={`w-full mt-6 py-3.5 rounded-full border font-bold text-[15px] transition-all ${pick ? 'bg-blush-deep border-blush-deep hover:brightness-95' : 'bg-[#F1E6E8] border-blush-deep opacity-60'} disabled:opacity-50`}>
        {busy ? 'Saving…' : 'Continue'}
      </button>

      <button onClick={() => navigate('/')} data-testid="interest-skip" className="block mx-auto mt-3 text-sm text-mist underline font-semibold">Skip for now</button>
    </div>
  );
}
