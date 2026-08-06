import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, RefreshCw } from 'lucide-react';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function LearningPage() {
  const navigate = useNavigate();
  const dateKey = useMemo(() => todayLocal(), []);
  const [nugget, setNugget] = useState(null);
  const [loading, setLoading] = useState(true);
  const t = tones.mint;

  useEffect(() => {
    (async () => {
      try {
        const r = await api.learningToday({ date: dateKey, tz_offset_minutes: new Date().getTimezoneOffset() });
        setNugget(r);
      } catch {}
      setLoading(false);
    })();
  }, [dateKey]);

  const getRandom = useCallback(async () => {
    try {
      const r = await api.learningRandom();
      setNugget(r);
    } catch {}
  }, []);

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="learning-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/selfcare')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="learning-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>LEARNING NUGGETS</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>CURIOUS MIND</h1>
          </div>
        </div>

        <div className="rounded-3xl border p-6 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }}>
          {loading ? (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
            </div>
          ) : nugget ? (
            <>
              <h2 className="font-serif font-bold text-lg" style={{ color: colors.ink }} data-testid="learning-title">📚 {nugget.title}</h2>
              <p className="text-sm font-serif mt-3 leading-relaxed" style={{ color: colors.ink }} data-testid="learning-body">{nugget.body}</p>
              <div className="flex justify-end mt-4">
                <button data-testid="learning-random" onClick={getRandom} className="flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-sans font-bold bg-white" style={{ borderColor: t.deep, color: colors.ink }}>
                  <RefreshCw size={14} /> Another one
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm font-serif" style={{ color: colors.mist }}>No nugget available today.</p>
          )}
        </div>
      </div>
    </div>
  );
}
