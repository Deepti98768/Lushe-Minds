import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, Check } from 'lucide-react';

const MILESTONES = [
  { age: '0–6 months', items: ['Responds to sounds', 'Smiles at familiar faces', 'Reaches for objects', 'Holds head steady'] },
  { age: '6–12 months', items: ['Sits without support', 'Responds to own name', 'Babbles ("mama", "dada")', 'Stranger anxiety begins'] },
  { age: '1–2 years', items: ['Walks independently', 'Says a few words', 'Points to show interest', 'Begins pretend play'] },
  { age: '2–3 years', items: ['Two-word sentences', 'Follows simple instructions', 'Plays alongside other children', 'Shows affection openly'] },
  { age: '3–5 years', items: ['Tells stories', 'Plays cooperatively', 'Understands counting', 'Can draw a person (head + body)'] },
  { age: '5–8 years', items: ['Reads simple words', 'Understands rules of games', 'Shows empathy', 'Ties shoelaces'] },
];

export default function MilestonesPage() {
  const navigate = useNavigate();
  const [checked, setChecked] = useState({});
  const t = tones.sage;

  const toggle = (ageIdx, itemIdx) => {
    const key = `${ageIdx}-${itemIdx}`;
    setChecked((p) => ({ ...p, [key]: !p[key] }));
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="milestones-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/parents')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="milestones-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>CHILD MILESTONES</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>GENTLE MARKERS</h1>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {MILESTONES.map((m, ai) => (
            <div key={ai} className="rounded-2xl border p-4 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }} data-testid={`milestone-${ai}`}>
              <h3 className="font-serif font-bold text-base mb-3" style={{ color: colors.ink }}>📈 {m.age}</h3>
              <div className="space-y-2">
                {m.items.map((item, ii) => {
                  const key = `${ai}-${ii}`;
                  const done = checked[key];
                  return (
                    <button key={ii} onClick={() => toggle(ai, ii)} data-testid={`milestone-item-${ai}-${ii}`}
                      className="flex items-center gap-3 w-full text-left px-3 py-2 rounded-xl transition-all"
                      style={{ backgroundColor: done ? tones.sage.deep : '#FFFFFF', color: colors.ink }}>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${done ? 'bg-white' : ''}`} style={{ borderColor: t.deep }}>
                        {done && <Check size={12} style={{ color: colors.ink }} />}
                      </div>
                      <span className={`text-sm font-serif ${done ? 'line-through opacity-60' : ''}`}>{item}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <p className="text-center text-xs font-serif italic mt-6" style={{ color: colors.mist }}>
          Every child develops at their own pace. These are gentle guides, not deadlines. 💚
        </p>
      </div>
    </div>
  );
}
