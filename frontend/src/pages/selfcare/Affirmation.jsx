import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, RotateCcw, Loader2 } from 'lucide-react';
import { api } from '../../api';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function Affirmation() {
  const navigate = useNavigate();
  const dateKey = useMemo(() => todayLocal(), []);
  const storageKey = `affirmation_own_${dateKey}`;

  const [daily, setDaily] = useState(null);
  const [ownDraft, setOwnDraft] = useState('');
  const [ownSaved, setOwnSaved] = useState(null);
  const [taps, setTaps] = useState(0);

  useEffect(() => {
    // Load cached daily
    try {
      const c = localStorage.getItem(`daily_${dateKey}`);
      if (c) setDaily(JSON.parse(c));
    } catch { /* ignore */ }

    // Fetch fresh daily
    const tz = new Date().getTimezoneOffset();
    api.dailyContent({ date: dateKey, tz_offset_minutes: tz })
      .then(r => { setDaily(r); localStorage.setItem(`daily_${dateKey}`, JSON.stringify(r)); })
      .catch(() => {});

    // Load own affirmation
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setOwnSaved(parsed.text);
        setOwnDraft(parsed.text);
        setTaps(parsed.taps ?? 0);
      }
    } catch { /* ignore */ }
  }, [dateKey, storageKey]);

  const persist = useCallback((text, tapCount) => {
    try { localStorage.setItem(storageKey, JSON.stringify({ text, taps: tapCount })); }
    catch { /* ignore */ }
  }, [storageKey]);

  const onSaveOwn = useCallback(() => {
    const trimmed = ownDraft.trim();
    if (!trimmed) return;
    setOwnSaved(trimmed);
    setTaps(0);
    persist(trimmed, 0);
  }, [ownDraft, persist]);

  const onTapDot = useCallback((i) => {
    if (!ownSaved) return;
    if (i !== taps) return;
    const next = taps + 1;
    setTaps(next);
    persist(ownSaved, next);
  }, [taps, ownSaved, persist]);

  const onReset = useCallback(() => {
    setTaps(0);
    if (ownSaved) persist(ownSaved, 0);
  }, [ownSaved, persist]);

  return (
    <div className="anim-fade-up" data-testid="affirmation-screen" style={{ backgroundColor: '#F5EFF9' }}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <button onClick={() => navigate(-1)} data-testid="affirmation-back"
          className="w-10 h-10 rounded-full bg-lilac-base border border-lilac-deep flex items-center justify-center hover:bg-lilac-wash transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <p className="text-[11px] font-bold tracking-widest text-mist">AFFIRMATION PRACTICE</p>
          <h1 className="font-display text-xl font-extrabold tracking-wide">WORDS THAT HOLD YOU</h1>
        </div>
      </div>

      {/* Today's daily affirmation */}
      <div className="bg-blush-base border border-blush-deep/40 rounded-2xl p-5 shadow-sm" data-testid="affirmation-daily">
        <p className="text-[11px] font-bold tracking-wider opacity-85 mb-2">{"TODAY\u2019S AFFIRMATION"}</p>
        {daily ? (
          <p className="font-semibold italic text-[15px] leading-relaxed">{"🤍  "}{daily.affirmation}</p>
        ) : (
          <Loader2 className="w-5 h-5 animate-spin text-mist mt-2" />
        )}
      </div>

      {/* Own affirmation editor */}
      <div className="bg-white border border-lilac-deep/30 rounded-2xl p-5 mt-4">
        <p className="text-[11px] font-bold tracking-widest text-mist mb-2">WRITE YOUR OWN</p>
        <textarea data-testid="affirmation-input"
          value={ownDraft}
          onChange={e => setOwnDraft(e.target.value)}
          placeholder="Write your own affirmation for today…"
          className="w-full min-h-[80px] bg-[#FAF7FE] rounded-xl border border-[#E7DFF3] p-3 font-semibold italic text-[15px] leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-lilac-deep/40" />
        <button onClick={onSaveOwn} disabled={!ownDraft.trim()} data-testid="affirmation-save"
          className="w-full mt-3 py-3 rounded-full bg-lilac-deep border border-lilac-deep font-bold text-sm disabled:opacity-50 hover:brightness-95 transition-all">
          {ownSaved ? "Save changes" : "Save my affirmation"}
        </button>
      </div>

      {/* Repeat card */}
      {ownSaved && (
        <div className="bg-lilac-base border border-lilac-deep rounded-2xl p-6 mt-5 text-center shadow-sm" data-testid="affirmation-repeat">
          <p className="text-[22px] font-extrabold leading-relaxed">&ldquo;{ownSaved}&rdquo;</p>
          <p className="text-[13px] font-semibold text-mist tracking-wider mt-3">Repeat 3 times slowly 🕊️</p>

          <div className="flex gap-4 justify-center mt-4">
            {[0, 1, 2].map(i => {
              const filled = i < taps;
              return (
                <button key={i} data-testid={`affirmation-dot-${i}`}
                  onClick={() => onTapDot(i)}
                  className={`w-11 h-11 rounded-full border-2 border-lilac-deep flex items-center justify-center transition-all duration-300 ${filled ? 'bg-lilac-deep scale-110' : 'bg-white hover:bg-lilac-wash'}`}>
                  {filled && <Check className="w-4 h-4" />}
                </button>
              );
            })}
          </div>

          {taps === 0 ? (
            <p className="text-[13px] text-mist mt-3">{"Tap the first dot when you\u2019re ready."}</p>
          ) : taps < 3 ? (
            <p className="text-[13px] text-mist mt-3">Say it slowly, {3 - taps} more.</p>
          ) : (
            <div className="mt-3 space-y-2">
              <p className="font-bold text-sm">Well done, carry this with you 🌸</p>
              <button onClick={onReset} data-testid="affirmation-reset"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white text-xs font-semibold hover:bg-gray-50 transition-colors">
                <RotateCcw className="w-3 h-3" /> Repeat again
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
