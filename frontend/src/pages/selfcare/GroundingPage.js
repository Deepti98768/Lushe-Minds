import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';

const STEPS = [
  { key: 'see', count: 5, sense: 'see', prompt: 'Notice 5 things you can see', placeholder: 'e.g. a plant on the desk' },
  { key: 'touch', count: 4, sense: 'touch', prompt: 'Notice 4 things you can touch', placeholder: 'e.g. cool tabletop' },
  { key: 'hear', count: 3, sense: 'hear', prompt: 'Notice 3 things you can hear', placeholder: 'e.g. traffic outside' },
  { key: 'smell', count: 2, sense: 'smell', prompt: 'Notice 2 things you can smell', placeholder: 'e.g. warm chai' },
  { key: 'taste', count: 1, sense: 'taste', prompt: 'Notice 1 thing you can taste', placeholder: 'e.g. mint from earlier' },
];

export default function GroundingPage() {
  const navigate = useNavigate();
  const [stepIdx, setStepIdx] = useState(0);
  const [items, setItems] = useState(() =>
    Object.fromEntries(STEPS.map((s) => [s.key, Array(s.count).fill('')]))
  );

  const step = STEPS[stepIdx];
  const done = stepIdx >= STEPS.length;
  const progress = done ? 1 : stepIdx / STEPS.length;
  const t = tones.sage;

  const setItem = useCallback((idx, value) => {
    setItems((prev) => {
      const next = { ...prev };
      const arr = [...(next[step.key] ?? [])];
      arr[idx] = value;
      next[step.key] = arr;
      return next;
    });
  }, [step]);

  const restart = useCallback(() => {
    setItems(Object.fromEntries(STEPS.map((s) => [s.key, Array(s.count).fill('')])));
    setStepIdx(0);
  }, []);

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="grounding-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-4">
          <button onClick={() => navigate('/selfcare')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="grounding-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>5·4·3·2·1 GROUNDING</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>ANCHOR YOURSELF HERE</h1>
          </div>
        </div>

        {/* Progress */}
        <div className="h-1.5 rounded-full overflow-hidden bg-white mb-4">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${progress * 100}%`, backgroundColor: t.deep }} />
        </div>

        <AnimatePresence mode="wait">
          {!done ? (
            <motion.div
              key={stepIdx}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.25 }}
              className="rounded-3xl border p-6 shadow-sm"
              style={{ backgroundColor: t.base, borderColor: t.border }}
              data-testid={`grounding-step-${stepIdx + 1}`}
            >
              <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>STEP {stepIdx + 1} OF {STEPS.length}</p>
              <p className="font-serif font-bold text-7xl mt-2" style={{ color: colors.ink }}>{step.count}</p>
              <p className="font-serif font-bold text-xl mt-1" style={{ color: colors.ink }}>{step.prompt}</p>

              <div className="flex flex-col gap-2 mt-4">
                {Array.from({ length: step.count }).map((_, i) => (
                  <input
                    key={i}
                    data-testid={`grounding-input-${step.key}-${i}`}
                    value={items[step.key][i]}
                    onChange={(e) => setItem(i, e.target.value)}
                    placeholder={step.placeholder}
                    className="w-full px-4 py-3 rounded-2xl border text-sm font-serif focus:outline-none focus:ring-2 bg-white"
                    style={{ borderColor: '#D5E5CE', color: colors.ink }}
                  />
                ))}
              </div>

              <button
                data-testid="grounding-next"
                onClick={() => setStepIdx((i) => i + 1)}
                className="w-full mt-6 flex items-center justify-center gap-2 py-3.5 rounded-full border font-serif font-bold text-sm"
                style={{ backgroundColor: t.deep, borderColor: t.deep, color: colors.ink }}
              >
                {stepIdx === STEPS.length - 1 ? "I'm done" : 'Next'} <ArrowRight size={16} />
              </button>
              <p className="text-center text-xs font-serif mt-2" style={{ color: colors.mist }}>
                You can leave fields blank — just noticing is enough.
              </p>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="rounded-3xl border p-8 shadow-sm text-center"
              style={{ backgroundColor: t.base, borderColor: t.deep }}
              data-testid="grounding-complete"
            >
              <span className="text-5xl">🌿</span>
              <h2 className="font-serif font-bold text-2xl mt-4" style={{ color: colors.ink }}>You're grounded, one breath at a time.</h2>
              <p className="text-sm font-serif mt-2 opacity-75" style={{ color: colors.ink }}>Whenever the world speeds up, you can slow down.</p>
              <div className="flex flex-wrap justify-center gap-3 mt-6">
                <button data-testid="grounding-again" onClick={restart} className="flex items-center gap-2 px-4 py-2.5 rounded-full border text-sm font-sans font-semibold bg-white" style={{ borderColor: t.deep, color: colors.ink }}>
                  <RotateCcw size={14} /> Do it again
                </button>
                <button data-testid="grounding-return" onClick={() => navigate('/selfcare')} className="px-4 py-2.5 rounded-full border text-sm font-serif font-bold" style={{ backgroundColor: t.deep, borderColor: t.deep, color: colors.ink }}>
                  Return to Self Care
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
