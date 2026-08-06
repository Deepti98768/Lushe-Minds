import { useNavigate } from 'react-router-dom';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft } from 'lucide-react';

const SCENARIOS = [
  { label: 'Child won\'t eat', scripts: ['"That\'s okay. Your tummy will tell you when it\'s ready."', '"Would you like to try one small bite together?"'] },
  { label: 'Child is having a meltdown', scripts: ['"I\'m right here. It\'s okay to feel upset."', '"Let\'s take some deep breaths together."'] },
  { label: 'Sibling fighting', scripts: ['"I can see you\'re both upset. Let\'s solve this together."', '"Everyone gets a turn to talk. Who wants to go first?"'] },
  { label: 'Bedtime resistance', scripts: ['"Your body needs rest so you can have fun tomorrow."', '"Which story would you like tonight?"'] },
  { label: 'Screen time battles', scripts: ['"After this episode, let\'s find something fun to do together."', '"I know it\'s hard to stop. Let\'s set a timer together."'] },
];

export default function ScriptsPage() {
  const navigate = useNavigate();
  const t = tones.butter;

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="scripts-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/parents')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="scripts-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>"WHAT TO SAY" SCRIPTS</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>WARM PHRASES</h1>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {SCENARIOS.map((s, i) => (
            <div key={i} className="rounded-2xl border p-4 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }} data-testid={`script-${i}`}>
              <h3 className="font-serif font-bold text-base" style={{ color: colors.ink }}>💬 {s.label}</h3>
              <div className="mt-2 space-y-2">
                {s.scripts.map((sc, j) => (
                  <p key={j} className="text-sm font-serif italic pl-3 border-l-2" style={{ color: colors.ink, borderColor: t.deep }}>
                    {sc}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
