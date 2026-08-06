import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, RefreshCw, Check } from 'lucide-react';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function getDeviceId() {
  let id = localStorage.getItem('lm_device_id');
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('lm_device_id', id);
  }
  return id;
}

export default function KindnessPage() {
  const navigate = useNavigate();
  const dateKey = useMemo(() => todayLocal(), []);
  const deviceId = useMemo(() => getDeviceId(), []);
  const [prompt, setPrompt] = useState(null);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const t = tones.apricot;

  useEffect(() => {
    (async () => {
      try {
        const r = await api.kindnessToday({ date: dateKey, tz_offset_minutes: new Date().getTimezoneOffset() });
        setPrompt(r.prompt);
      } catch {}
      setLoading(false);
    })();
  }, [dateKey]);

  const getRandom = useCallback(async () => {
    try {
      const r = await api.kindnessRandom();
      setPrompt(r.prompt);
      setCompleted(false);
    } catch {}
  }, []);

  const onComplete = useCallback(async () => {
    try { await api.kindnessComplete({ device_id: deviceId, date: dateKey }); } catch {}
    setCompleted(true);
  }, [deviceId, dateKey]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="kindness-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/selfcare')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="kindness-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>KINDNESS PROMPTS</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>SMALL ACTS, BIG HEART</h1>
          </div>
        </div>

        <div className="rounded-3xl border p-6 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }}>
          {loading ? (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
            </div>
          ) : (
            <>
              <p className="font-serif font-semibold italic text-lg" style={{ color: colors.ink }} data-testid="kindness-prompt">
                💗 {prompt}
              </p>
              <div className="flex gap-2 mt-6">
                <button data-testid="kindness-complete" onClick={onComplete} disabled={completed} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-60" style={{ backgroundColor: completed ? tones.sage.base : t.deep, borderColor: completed ? tones.sage.deep : t.deep, color: colors.ink }}>
                  <Check size={16} /> {completed ? 'Done ✨' : 'I did it'}
                </button>
                <button data-testid="kindness-random" onClick={getRandom} className="w-11 h-11 rounded-full border flex items-center justify-center bg-white" style={{ borderColor: t.deep }}>
                  <RefreshCw size={16} style={{ color: colors.ink }} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
