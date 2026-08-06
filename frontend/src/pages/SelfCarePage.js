import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { tones, colors } from '@/lib/theme';
import { ArrowRight } from 'lucide-react';

const TOOLS = [
  { key: 'journal', emoji: '💛', title: 'Gratitude Journal', subtitle: "Note down what you're grateful for today.", tone: 'butter', route: '/selfcare/journal' },
  { key: 'breathing', emoji: '🌬️', title: 'Guided Breathing', subtitle: 'A calming 3-minute box breathing exercise.', tone: 'sky', route: '/selfcare/breathing' },
  { key: 'grounding', emoji: '🌿', title: '5-4-3-2-1 Grounding', subtitle: 'A quick grounding technique for anxious or overwhelmed moments.', tone: 'sage', route: '/selfcare/grounding' },
  { key: 'affirmation', emoji: '🤍', title: 'Affirmation Practice', subtitle: 'Write and repeat a personal affirmation today.', tone: 'dustyLilac', route: '/selfcare/affirmation' },
  { key: 'kindness', emoji: '💗', title: 'Kindness Prompts', subtitle: 'A small act of kindness for today.', tone: 'apricot', route: '/selfcare/kindness' },
  { key: 'learning', emoji: '📚', title: 'Learning Nuggets', subtitle: 'A bite-sized insight for a curious mind.', tone: 'mint', route: '/selfcare/learning' },
];

export default function SelfCarePage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.dustyLilac.wash }} data-testid="selfcare-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="font-serif font-bold text-2xl tracking-widest" style={{ color: colors.ink }} data-testid="selfcare-title">
          LM SELF CARE
        </h1>

        <div className="flex flex-col gap-4 mt-6">
          {TOOLS.map((tool, i) => {
            const t = tones[tool.tone];
            return (
              <motion.button
                key={tool.key}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.3 }}
                data-testid={`selfcare-card-${tool.key}`}
                onClick={() => navigate(tool.route)}
                className="rounded-3xl border p-5 shadow-sm text-left transition-all hover:shadow-md hover:scale-[1.01] focus:outline-none focus:ring-2"
                style={{ backgroundColor: t.base, borderColor: t.border }}
              >
                <div className="flex items-center gap-4">
                  <div
                    className="w-13 h-13 rounded-full flex items-center justify-center text-2xl shrink-0"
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
                    Begin <ArrowRight size={14} />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        <p className="text-center text-sm font-serif italic mt-8" style={{ color: colors.mist }}>
          You're allowed to slow down. That's a form of self-respect.
        </p>
      </div>
    </div>
  );
}
