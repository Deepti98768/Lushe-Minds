import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';

const STEPS = [
  { key: 'see', count: 5, sense: 'see', prompt: 'Notice 5 things you can see', placeholder: 'e.g. a plant on the desk' },
  { key: 'touch', count: 4, sense: 'touch', prompt: 'Notice 4 things you can touch', placeholder: 'e.g. cool tabletop' },
  { key: 'hear', count: 3, sense: 'hear', prompt: 'Notice 3 things you can hear', placeholder: 'e.g. traffic outside' },
  { key: 'smell', count: 2, sense: 'smell', prompt: 'Notice 2 things you can smell', placeholder: 'e.g. warm chai' },
  { key: 'taste', count: 1, sense: 'taste', prompt: 'Notice 1 thing you can taste', placeholder: 'e.g. mint from earlier' },
];

export default function Grounding() {
  const navigate = useNavigate();
  const [stepIdx, setStepIdx] = useState(0);
  const [items, setItems] = useState(() =>
    Object.fromEntries(STEPS.map(s => [s.key, Array(s.count).fill('')]))
  );

  const step = STEPS[stepIdx];
  const done = stepIdx >= STEPS.length;

  const setItem = useCallback((idx, value) => {
    setItems(prev => {
      const next = { ...prev };
      const arr = [...(next[step.key] || [])];
      arr[idx] = value;
      next[step.key] = arr;
      return next;
    });
  }, [step]);

  const advance = useCallback(() => setStepIdx(i => i + 1), []);

  const restart = useCallback(() => {
    setItems(Object.fromEntries(STEPS.map(s => [s.key, Array(s.count).fill('')])));
    setStepIdx(0);
  }, []);

  const progress = useMemo(() => (done ? 1 : stepIdx / STEPS.length), [stepIdx, done]);

  return (
    <div className="anim-fade-up min-h-[80vh]" data-testid="grounding-screen" style={{ backgroundColor: '#E8F5E1' }}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-3 px-1">
        <button onClick={() => navigate(-1)} data-testid="grounding-back"
          className="w-10 h-10 rounded-full bg-sage-base border border-sage-deep flex items-center justify-center hover:bg-sage-wash transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <p className="text-[11px] font-bold tracking-widest text-mist">5·4·3·2·1 GROUNDING</p>
          <h1 className="font-display text-xl font-extrabold tracking-wide">ANCHOR YOURSELF HERE</h1>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 rounded-full bg-white overflow-hidden mb-5 mx-1">
        <div className="h-full rounded-full bg-sage-deep transition-all duration-500"
          style={{ width: `${progress * 100}%` }} />
      </div>

      {!done ? (
        <div data-testid={`grounding-step-${stepIdx + 1}`}
          className="bg-sage-base border border-sage-deep/40 rounded-2xl p-5 shadow-sm transition-opacity duration-300">
          <p className="text-[11px] font-bold tracking-widest text-mist">{`STEP ${stepIdx + 1} OF ${STEPS.length}`}</p>
          <p className="text-[84px] leading-[92px] font-extrabold mt-2">{step.count}</p>
          <p className="text-xl font-extrabold leading-relaxed mt-1">{step.prompt}</p>

          <div className="flex flex-col gap-2.5 mt-4">
            {Array.from({ length: step.count }).map((_, i) => (
              <input key={i} data-testid={`grounding-input-${step.key}-${i}`}
                value={items[step.key][i] || ''}
                onChange={e => setItem(i, e.target.value)}
                placeholder={step.placeholder}
                className="w-full bg-white rounded-xl border border-[#D5E5CE] px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sage-deep/40" />
            ))}
          </div>

          <button onClick={advance} data-testid="grounding-next"
            className="w-full flex items-center justify-center gap-1.5 mt-5 py-3.5 rounded-full bg-sage-deep border border-sage-deep font-bold text-[15px] hover:brightness-95 transition-all">
            {stepIdx === STEPS.length - 1 ? "I\u2019m done" : "Next"}
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="text-center text-xs text-mist mt-2">You can leave fields blank, just noticing is enough.</p>
        </div>
      ) : (
        <div data-testid="grounding-complete"
          className="bg-sage-base border border-sage-deep rounded-2xl p-8 text-center shadow-sm">
          <span className="text-5xl block">🌿</span>
          <h2 className="text-[22px] font-extrabold mt-4">{"You\u2019re grounded, one breath at a time."}</h2>
          <p className="text-sm opacity-75 mt-2">Whenever the world speeds up, you can slow down.</p>
          <div className="flex flex-wrap gap-2 justify-center mt-5">
            <button onClick={restart} data-testid="grounding-again"
              className="flex items-center gap-1.5 px-4 py-3 rounded-full bg-white border border-sage-deep font-semibold text-sm hover:bg-gray-50 transition-colors">
              <RotateCcw className="w-4 h-4" /> Do it again
            </button>
            <button onClick={() => navigate('/selfcare')} data-testid="grounding-return"
              className="px-4 py-3 rounded-full bg-sage-deep border border-sage-deep font-bold text-sm hover:brightness-95 transition-all">
              Return to Self Care
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
