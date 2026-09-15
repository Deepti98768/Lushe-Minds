import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronUp, X, Loader2 } from 'lucide-react';
import { api } from '../../api';

const SAVED_KEY = 'saved_nuggets';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function Learning() {
  const navigate = useNavigate();
  const dateKey = useMemo(() => todayLocal(), []);

  const [current, setCurrent] = useState(null);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState([]);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    // Load saved from localStorage
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      if (raw) setSaved(JSON.parse(raw));
    } catch { /* ignore */ }

    // Fetch today's nugget
    const tz = new Date().getTimezoneOffset();
    api.learningToday({ date: dateKey, tz_offset_minutes: tz })
      .then(r => setCurrent({ title: r.title, body: r.body }))
      .catch(e => setError(e?.message ?? 'Could not load'));
  }, [dateKey]);

  const onAnother = useCallback(async () => {
    try {
      const r = await api.learningRandom();
      setCurrent({ title: r.title, body: r.body });
    } catch { /* ignore */ }
  }, []);

  const persistSaved = useCallback((next) => {
    setSaved(next);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); }
    catch { /* ignore */ }
  }, []);

  const onSave = useCallback(() => {
    if (!current) return;
    if (saved.some(s => s.title === current.title && s.body === current.body)) return;
    persistSaved([{ ...current, savedAt: new Date().toISOString() }, ...saved]);
  }, [current, saved, persistSaved]);

  const onRemove = useCallback((title, savedAt) => {
    persistSaved(saved.filter(s => !(s.title === title && s.savedAt === savedAt)));
  }, [saved, persistSaved]);

  const alreadySaved = !!current && saved.some(s => s.title === current.title && s.body === current.body);

  return (
    <div className="anim-fade-up" data-testid="learning-screen" style={{ backgroundColor: '#E6F7EB' }}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <button onClick={() => navigate(-1)} data-testid="learning-back"
          className="w-10 h-10 rounded-full bg-mint-base border border-mint-deep flex items-center justify-center hover:bg-mint-wash transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <p className="text-[11px] font-bold tracking-widest text-mist">LEARNING NUGGETS</p>
          <h1 className="font-display text-xl font-extrabold tracking-wide">A BITE OF INSIGHT</h1>
        </div>
      </div>

      {/* Today's nugget */}
      <div data-testid="learning-card" className="bg-mint-base border border-mint-deep rounded-2xl p-5 shadow-sm">
        <p className="text-[11px] font-bold tracking-wider mb-2" style={{ color: '#4A8C5C' }}>{"TODAY\u2019S LEARNING NUGGET"}</p>
        {current ? (
          <>
            <p className="text-xl font-extrabold leading-relaxed" data-testid="learning-title">{current.title}</p>
            <p className="font-semibold italic text-[15px] leading-relaxed mt-2 opacity-90" data-testid="learning-body">{current.body}</p>
          </>
        ) : error ? (
          <p className="text-sm text-mist">{"Couldn\u2019t load today\u2019s nugget."}</p>
        ) : (
          <Loader2 className="w-5 h-5 animate-spin text-mist mt-2" />
        )}
      </div>

      {/* Show another */}
      <button onClick={onAnother} data-testid="learning-another"
        className="w-full mt-3 py-3 rounded-full bg-white border border-[#B7DEA9] font-semibold text-sm hover:bg-gray-50 transition-colors">
        Show me another
      </button>

      {/* Save row */}
      <div className="flex items-center justify-between mt-5 px-1">
        <span className="text-[13px] font-semibold text-mist">Want to save this?</span>
        <button onClick={onSave} disabled={!current || alreadySaved} data-testid="learning-save"
          className={`px-4 py-2 rounded-full border text-[13px] font-bold transition-all ${alreadySaved ? 'bg-sage-base border-sage-deep' : 'bg-mint-deep border-mint-deep'} ${!current ? 'opacity-50' : 'hover:brightness-95'}`}>
          {alreadySaved ? '⭐ Saved' : '⭐ Save'}
        </button>
      </div>

      {/* Saved nuggets */}
      <button onClick={() => setShowSaved(v => !v)} data-testid="learning-toggle-saved"
        className="w-full flex items-center justify-between py-2.5 mt-6">
        <span className="font-bold text-[13px] tracking-wider">
          Your saved nuggets {saved.length ? `(${saved.length})` : ''}
        </span>
        {showSaved ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {showSaved && (
        saved.length === 0 ? (
          <p className="text-sm text-mist mt-1">{"You haven\u2019t saved any yet."}</p>
        ) : (
          saved.map(s => (
            <div key={`${s.title}-${s.savedAt}`} data-testid={`learning-saved-${s.title}`}
              className="flex items-start bg-white rounded-xl border border-mint-deep/30 p-3 mt-2">
              <div className="flex-1 pr-2">
                <p className="font-bold text-sm">{s.title}</p>
                <p className="text-[13px] leading-relaxed mt-0.5 opacity-85">{s.body}</p>
              </div>
              <button onClick={() => onRemove(s.title, s.savedAt)} data-testid={`learning-remove-${s.title}`}
                className="p-1 hover:bg-gray-100 rounded transition-colors">
                <X className="w-4 h-4 text-mist" />
              </button>
            </div>
          ))
        )
      )}
    </div>
  );
}
