import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, RefreshCw } from 'lucide-react';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function ConnectionCardPage() {
  const navigate = useNavigate();
  const dateKey = useMemo(() => todayLocal(), []);
  const [prompt, setPrompt] = useState(null);
  const [loading, setLoading] = useState(true);
  const t = tones.dustyLilac;

  useEffect(() => {
    (async () => {
      try {
        const r = await api.connectionCardToday({ date: dateKey, tz_offset_minutes: new Date().getTimezoneOffset() });
        setPrompt(r.prompt);
      } catch {}
      setLoading(false);
    })();
  }, [dateKey]);

  const getRandom = async () => {
    try { const r = await api.connectionCardRandom(); setPrompt(r.prompt); } catch {}
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="connection-card-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/parents')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="connection-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>DAILY CONNECTION CARD</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>TONIGHT'S PROMPT</h1>
          </div>
        </div>

        <div className="rounded-3xl border p-6 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }}>
          {loading ? (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
            </div>
          ) : (
            <>
              <p className="font-serif font-semibold italic text-lg" style={{ color: colors.ink }} data-testid="connection-prompt">
                ✨ {prompt}
              </p>
              <div className="flex justify-end mt-4">
                <button onClick={getRandom} className="flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-sans font-bold bg-white" style={{ borderColor: t.deep, color: colors.ink }} data-testid="connection-random">
                  <RefreshCw size={14} /> Another one
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
