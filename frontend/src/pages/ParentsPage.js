import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { tones, colors } from '@/lib/theme';
import { ArrowRight } from 'lucide-react';

const TOOLS = [
  { key: 'stress-check', emoji: '🧸', title: 'Parenting Overload & Stress Check', subtitle: 'A 5-question warmth check for how you\u2019re holding up.', tone: 'apricot', route: '/parents/stress-check' },
  { key: 'age-guides', emoji: '🧩', title: 'Age-Based Behavior Guides', subtitle: 'Quick psychology-backed tips for each stage of childhood.', tone: 'sky', route: '/parents/age-guides' },
  { key: 'scripts', emoji: '💬', title: '\u201CWhat to Say\u201D Script Generator', subtitle: 'Warm phrases you can use in tricky parenting moments.', tone: 'butter', route: '/parents/scripts' },
  { key: 'milestones', emoji: '📈', title: 'Child Milestone Checklist', subtitle: 'Gentle developmental markers by age bracket.', tone: 'sage', route: '/parents/milestones' },
  { key: 'connection-card', emoji: '✨', title: 'Daily Family Connection Card', subtitle: 'A warm prompt to spark real conversation tonight.', tone: 'dustyLilac', route: '/parents/connection-card' },
];

export default function ParentsPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.peach.wash }} data-testid="parents-corner-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="font-serif font-bold text-2xl tracking-widest" style={{ color: colors.ink }}>
          LM PARENTS CORNER
        </h1>
        <p className="text-sm font-serif mt-1" style={{ color: colors.mist }}>
          Warm, psychology-backed tools for the everyday challenges of raising kids.
        </p>

        <div className="flex flex-col gap-4 mt-6">
          {TOOLS.map((tool, i) => {
            const t = tones[tool.tone];
            return (
              <motion.button
                key={tool.key}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.3 }}
                data-testid={`parents-card-${tool.key}`}
                onClick={() => navigate(tool.route)}
                className="rounded-3xl border p-5 shadow-sm text-left transition-all hover:shadow-md hover:scale-[1.01] focus:outline-none focus:ring-2"
                style={{ backgroundColor: t.base, borderColor: t.border }}
              >
                <div className="flex items-center gap-4">
                  <div
                    className="rounded-full flex items-center justify-center text-2xl shrink-0"
                    style={{ backgroundColor: t.deep, width: 52, height: 52 }}
                  >
                    {tool.emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-serif font-bold text-lg" style={{ color: colors.ink }}>{tool.title}</h3>
                    <p className="text-sm font-serif opacity-75 mt-0.5" style={{ color: colors.ink }}>{tool.subtitle}</p>
                  </div>
                </div>
                <div className="flex justify-end mt-3">
                  <span
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-sm font-serif font-bold"
                    style={{ backgroundColor: t.deep, borderColor: t.deep, color: colors.ink }}
                  >
                    Open <ArrowRight size={14} />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        <p className="text-center text-sm font-serif italic mt-8" style={{ color: colors.mist }}>
          Every parent is doing their best with what they have today. You are enough.
        </p>
      </div>
    </div>
  );
}
