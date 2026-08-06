import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const QUESTIONS = [
  { q: 'How physically drained do you feel right now?', opts: ['Rested', 'A little tired', 'Exhausted', 'Running on fumes', 'Completely depleted'] },
  { q: 'How emotionally overwhelmed are you today?', opts: ['Calm and steady', 'Slightly on edge', 'Juggling a lot', 'On the brink', 'Emotionally overloaded'] },
  { q: "How patient have you been with your child today?", opts: ['Very patient', 'Mostly patient', 'Struggled a few times', 'Kept losing it', 'Completely lost my cool'] },
  { q: 'How connected do you feel to your partner / support person?', opts: ['Very connected', 'Mostly connected', 'A bit distant', 'Disconnected', "We're barely speaking"] },
  { q: 'How much time did you take for yourself today?', opts: ['Plenty', 'Some', 'Very little', 'Almost none', 'Zero'] },
];

const RESULTS = [
  { max: 5, emoji: '🌸', title: "You're doing beautifully!", desc: 'You seem to be in a really balanced place right now. Keep nurturing yourself.' },
  { max: 10, emoji: '🌿', title: 'Mostly holding up', desc: "A few spots could use attention, but overall you're managing well." },
  { max: 15, emoji: '🧸', title: 'Parenting is heavy right now', desc: "It's okay to feel this way. Consider a small self-care break today." },
  { max: 20, emoji: '💛', title: 'You need some support', desc: "You're carrying a lot. Reach out to someone you trust, or try a grounding exercise." },
  { max: 25, emoji: '🫂', title: "You're running on empty", desc: "This level of stress isn't sustainable. Please prioritize rest and reach out for help." },
];

export default function StressCheckPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState([]);
  const t = tones.apricot;
  const done = step >= QUESTIONS.length;

  const score = answers.reduce((a, b) => a + b, 0);
  const result = RESULTS.find((r) => score <= r.max) || RESULTS[RESULTS.length - 1];

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="stress-check-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/parents')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="stress-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>STRESS CHECK</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>HOW ARE YOU HOLDING UP?</h1>
          </div>
        </div>

        {/* Progress */}
        <div className="h-1.5 rounded-full overflow-hidden bg-white mb-4">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${(done ? 1 : step / QUESTIONS.length) * 100}%`, backgroundColor: t.deep }} />
        </div>

        <AnimatePresence mode="wait">
          {!done ? (
            <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="rounded-3xl border p-6 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }} data-testid={`stress-q-${step}`}>
              <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>QUESTION {step + 1} OF {QUESTIONS.length}</p>
              <h2 className="font-serif font-bold text-lg mt-2" style={{ color: colors.ink }}>{QUESTIONS[step].q}</h2>
              <div className="flex flex-col gap-2 mt-4">
                {QUESTIONS[step].opts.map((opt, i) => (
                  <button key={i} data-testid={`stress-opt-${step}-${i}`} onClick={() => { setAnswers([...answers, i]); setStep(step + 1); }}
                    className="text-left px-4 py-3 rounded-2xl border text-sm font-serif transition-all hover:shadow-sm focus:outline-none focus:ring-2" style={{ backgroundColor: '#FFFFFF', borderColor: t.border, color: colors.ink }}>
                    {opt}
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="rounded-3xl border p-8 shadow-sm text-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="stress-result">
              <span className="text-5xl">{result.emoji}</span>
              <h2 className="font-serif font-bold text-2xl mt-4" style={{ color: colors.ink }}>{result.title}</h2>
              <p className="text-sm font-serif mt-2 opacity-75" style={{ color: colors.ink }}>{result.desc}</p>
              <div className="flex flex-wrap justify-center gap-3 mt-6">
                <button onClick={() => { setStep(0); setAnswers([]); }} className="flex items-center gap-2 px-4 py-2.5 rounded-full border text-sm font-sans font-semibold bg-white" style={{ borderColor: t.deep, color: colors.ink }} data-testid="stress-retry">
                  Retake
                </button>
                <button onClick={() => navigate('/parents')} className="px-4 py-2.5 rounded-full border text-sm font-serif font-bold" style={{ backgroundColor: t.deep, borderColor: t.deep, color: colors.ink }}>
                  Back to Parents
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
