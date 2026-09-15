import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, Loader2 } from 'lucide-react';
import { api } from '../../api';

const DEVICE_ID_KEY = 'lm_device_id';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

function countKindnessLast30() {
  let count = 0;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k.startsWith('kindness_done_')) continue;
      const dateStr = k.slice('kindness_done_'.length);
      const d = new Date(dateStr);
      if (!isNaN(d.getTime()) && d >= cutoff) count += 1;
    }
  } catch { /* ignore */ }
  return count;
}

export default function Kindness() {
  const navigate = useNavigate();
  const dateKey = useMemo(() => todayLocal(), []);
  const storageKey = `kindness_done_${dateKey}`;
  const deviceId = useMemo(() => getDeviceId(), []);

  const [prompt, setPrompt] = useState(null);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extra, setExtra] = useState(null);
  const [month, setMonth] = useState(0);

  useEffect(() => {
    // Check if already done today
    if (localStorage.getItem(storageKey)) setDone(true);
    setMonth(countKindnessLast30());

    // Fetch today's prompt
    const tz = new Date().getTimezoneOffset();
    api.kindnessToday({ date: dateKey, tz_offset_minutes: tz })
      .then(r => setPrompt(r.prompt))
      .catch(e => setError(e?.message ?? 'Could not load'));
  }, [dateKey, storageKey]);

  const onDone = useCallback(async () => {
    if (done) return;
    setSaving(true);
    try {
      localStorage.setItem(storageKey, new Date().toISOString());
      setDone(true);
      setMonth(m => m + 1);
      api.kindnessComplete({ device_id: deviceId, date: dateKey }).catch(() => {});
    } finally { setSaving(false); }
  }, [done, deviceId, storageKey, dateKey]);

  const onAnother = useCallback(async () => {
    try {
      const r = await api.kindnessRandom();
      if (r.prompt === prompt) {
        const r2 = await api.kindnessRandom();
        setExtra(r2.prompt === prompt ? r.prompt : r2.prompt);
      } else { setExtra(r.prompt); }
    } catch { /* ignore */ }
  }, [prompt]);

  return (
    <div className="anim-fade-up" data-testid="kindness-screen" style={{ backgroundColor: '#FFF0E6' }}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <button onClick={() => navigate(-1)} data-testid="kindness-back"
          className="w-10 h-10 rounded-full bg-apricot-base border border-apricot-deep flex items-center justify-center hover:bg-apricot-wash transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <p className="text-[11px] font-bold tracking-widest text-mist">KINDNESS PROMPTS</p>
          <h1 className="font-display text-xl font-extrabold tracking-wide">A SMALL ACT, TODAY</h1>
        </div>
      </div>

      {/* Today's prompt */}
      <div data-testid="kindness-card" className="bg-apricot-base border border-apricot-deep rounded-2xl p-5 shadow-sm">
        <p className="text-[11px] font-bold tracking-wider mb-2" style={{ color: '#C47840' }}>{"TODAY\u2019S KINDNESS PROMPT"}</p>
        {prompt ? (
          <p className="font-bold text-xl leading-relaxed" data-testid="kindness-prompt">{prompt}</p>
        ) : error ? (
          <p className="text-sm text-mist">{"Couldn\u2019t load today\u2019s prompt."}</p>
        ) : (
          <Loader2 className="w-5 h-5 animate-spin text-mist mt-2" />
        )}
      </div>

      {/* Done / Mark done */}
      {done ? (
        <div className="mt-5 flex items-center justify-center gap-1.5 py-3 rounded-full bg-sage-base border border-sage-deep">
          <CheckCircle className="w-4 h-4" />
          <span className="font-bold text-sm" data-testid="kindness-done-state">Done for today 🌸</span>
        </div>
      ) : (
        <button onClick={onDone} disabled={saving || !prompt} data-testid="kindness-mark-done"
          className="w-full mt-5 py-3.5 rounded-full bg-apricot-deep border border-apricot-deep font-bold text-[15px] disabled:opacity-50 hover:brightness-95 transition-all">
          {saving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Mark as done ✓'}
        </button>
      )}

      {/* Show another */}
      <button onClick={onAnother} data-testid="kindness-another"
        className="w-full mt-2 py-3 rounded-full bg-white border border-[#EEBF97] font-semibold text-sm hover:bg-gray-50 transition-colors">
        Show me another
      </button>

      {extra && (
        <div className="bg-white border border-apricot-deep/30 rounded-xl p-4 mt-3" data-testid="kindness-extra">
          <p className="text-[11px] font-bold tracking-wider text-mist mb-1.5">ANOTHER IDEA</p>
          <p className="font-semibold text-[15px] leading-relaxed">{extra}</p>
        </div>
      )}

      {/* Journey */}
      <div className="bg-white border border-[#F3E1CE] rounded-xl p-4 mt-6" data-testid="kindness-journey">
        <p className="text-[11px] font-bold tracking-widest text-mist mb-1">YOUR KINDNESS JOURNEY</p>
        <p className="font-semibold text-sm leading-relaxed">
          {month === 0
            ? "Your first act of kindness this month is just a tap away."
            : month === 1
            ? "You\u2019ve spread kindness 1 time this month 💛"
            : `You\u2019ve spread kindness ${month} times this month 💛`}
        </p>
      </div>
    </div>
  );
}
