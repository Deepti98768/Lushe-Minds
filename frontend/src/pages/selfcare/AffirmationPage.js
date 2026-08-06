import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft } from 'lucide-react';

export default function AffirmationPage() {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const t = tones.dustyLilac;

  const onSave = useCallback(() => {
    if (!text.trim()) return;
    localStorage.setItem('lm_affirmation_today', text.trim());
    setSaved(true);
  }, [text]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="affirmation-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/selfcare')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="affirmation-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>AFFIRMATION PRACTICE</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>YOUR WORDS, YOUR POWER</h1>
          </div>
        </div>
        <div className="rounded-3xl border p-6 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }}>
          <p className="text-sm font-serif mb-4" style={{ color: colors.ink }}>
            Write a personal affirmation for today. Repeat it to yourself three times, slowly.
          </p>
          <textarea
            data-testid="affirmation-input"
            value={text}
            onChange={(e) => { setText(e.target.value); setSaved(false); }}
            placeholder="I am worthy of love and peace..."
            className="w-full p-4 rounded-2xl border text-sm font-serif resize-none min-h-[96px] focus:outline-none focus:ring-2"
            style={{ backgroundColor: '#FFFFFF', borderColor: t.border, color: colors.ink }}
          />
          <button
            data-testid="affirmation-save"
            onClick={onSave}
            disabled={!text.trim()}
            className="w-full mt-4 py-3 rounded-full border font-serif font-bold text-sm disabled:opacity-50"
            style={{ backgroundColor: t.deep, borderColor: t.deep, color: colors.ink }}
          >
            {saved ? 'Saved ✨' : 'Save Affirmation'}
          </button>
          {saved && (
            <p className="text-center text-xs font-serif mt-3" style={{ color: colors.mist }}>
              Now close your eyes and repeat it three times. 🤍
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
