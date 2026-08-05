/**
 * LUSHE MINDS — Daily rotating affirmation pool.
 * The Marquee ticker on Home picks `dayOfYear % 50` so every user sees the
 * same quote on the same calendar day (India local time). Changes at midnight.
 */
export const DAILY_QUOTES: string[] = [
  'You are doing better than you think ✨',
  'One breath at a time',
  'Your feelings are valid',
  'Small steps count',
  'Rest is productive too',
  'Progress, not perfection',
  'Your child sees your love, not your mistakes',
  'Be gentle with yourself today',
  'Emotions are messengers, not enemies',
  'Every good parent has hard days',
  'Presence over perfection',
  'You are enough, just as you are',
  'Growth happens in small moments',
  'Your patience is planting seeds',
  "It's okay to not have all the answers",
  'Boundaries are love in action',
  'Your mental health matters too',
  'The bond you build today lasts forever',
  'Listen to understand, not to reply',
  'Kindness begins with self-kindness',
  'You cannot pour from an empty cup',
  'Slow down. Breathe. Begin again.',
  "Your children learn from watching you rest",
  'Curiosity is the root of learning',
  'Feelings pass. Presence stays.',
  "Your voice is a lullaby they'll remember",
  'Every hug counts',
  'A quiet moment is a gift',
  "You are your child's safest place",
  'Growth is not linear',
  "Ask for help — it's a strength",
  'Your journey is unique',
  'Celebrate the tiny wins',
  'Playtime is powerful therapy',
  'Say sorry when you mess up — they learn from it',
  'Some days, love looks like patience',
  'Trust your instincts',
  'Every family finds its rhythm',
  'You are worthy of rest',
  'Softness is strength',
  'Their tears are their honesty',
  'Learning to regulate is a lifetime skill',
  'You are shaping a whole human being',
  'Give yourself the compassion you give others',
  'Deep breaths change everything',
  'Silence can be the best answer',
  'Your presence teaches more than your words',
  'Today is enough. You are enough.',
  'Little hearts remember warm moments',
  'You are not alone in this',
];

function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  const diff = d.getTime() - start.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export function getTodaysQuote(now: Date = new Date()): string {
  const idx = dayOfYear(now) % DAILY_QUOTES.length;
  return DAILY_QUOTES[idx];
}
