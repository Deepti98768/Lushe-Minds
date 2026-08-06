import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft } from 'lucide-react';

const AGES = [
  { range: '0–1 year', tips: ['Babies cry to communicate — it\'s not a reflection of your parenting.', 'Respond to cues rather than schedules when possible.', 'Tummy time helps build motor skills.'] },
  { range: '1–3 years', tips: ['Tantrums are normal brain development, not defiance.', 'Use simple, clear language.', 'Offer choices to build autonomy: "Red shirt or blue shirt?"'] },
  { range: '3–5 years', tips: ['Imaginative play is how they process the world.', 'Validate emotions: "I see you\'re upset."', 'Consistent routines create security.'] },
  { range: '5–8 years', tips: ['Friendships become important — guide, don\'t control.', 'Praise effort over outcome.', 'Reading together builds connection and literacy.'] },
  { range: '8–12 years', tips: ['They need privacy but also your presence.', 'Ask open-ended questions about their day.', 'Model healthy conflict resolution.'] },
  { range: '12+ years', tips: ['Listen more than you lecture.', 'Respect their growing independence.', 'Stay curious about their world.'] },
];

export default function AgeGuidesPage() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const t = tones.sky;

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="age-guides-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/parents')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="age-guides-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>AGE-BASED GUIDES</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>BEHAVIOR BY AGE</h1>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {AGES.map((a, i) => (
            <button key={i} data-testid={`age-guide-${i}`} onClick={() => setSelected(selected === i ? null : i)}
              className="rounded-2xl border p-4 text-left transition-all shadow-sm hover:shadow-md" style={{ backgroundColor: selected === i ? t.base : '#FFFFFF', borderColor: selected === i ? t.deep : t.border }}>
              <h3 className="font-serif font-bold text-base" style={{ color: colors.ink }}>🧩 {a.range}</h3>
              {selected === i && (
                <ul className="mt-3 space-y-2">
                  {a.tips.map((tip, j) => (
                    <li key={j} className="text-sm font-serif flex items-start gap-2" style={{ color: colors.ink }}>
                      <span className="mt-0.5 text-xs">•</span> {tip}
                    </li>
                  ))}
                </ul>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
