/**
 * Rule-based script coach — client-side, no LLM.
 * Detects unhelpful language patterns and returns warm feedback + a suggested reframe.
 */

export type CoachTone = 'set_limit' | 'show_empathy' | 'redirect' | 'praise';

export type Feedback = {
  key: string;
  kind: 'flag' | 'praise';
  icon: '🔍' | '✅';
  message: string;
};

export type CoachResult = {
  feedback: Feedback[];
  reframe: string | null;
};

const ABSOLUTES = /\b(always|never|every[\s-]?time|all the time)\b/i;
const NEGATION_START = /^\s*(?:don'?t|stop|no,?|quit|cut it out)\b/i;
const BLAME = /\b(you make me|you'?re being|you'?re such a|you'?re so)\b/i;
const HARSH_CMDS = /\b(shut up|leave me alone|get out|go away)\b/i;
const WHY_QUESTION = /^\s*why\s+(did|can'?t|do|would|are|is)\b/i;
const COMPARISONS = /\b(your (brother|sister|friend)|other kids|other children|why can'?t you be)\b/i;
const THREATS = /\b(or else|or i'?ll|then you'?ll be|or you won'?t)\b/i;
const POSITIVE = /^\s*(i love|i see|thank you for|i noticed|i'?m proud of)\b/i;

const TONE_REFRAMES: Record<CoachTone, string> = {
  set_limit:
    "In our home, we [behavior]. What do you need to make that work?",
  show_empathy:
    "That looks really hard. I'm right here with you. Take your time.",
  redirect:
    "Let's try [alternative] instead. Show me what you can do.",
  praise:
    "I noticed how you [specific action]. That took real effort.",
};

export function analyzeScript(text: string, tone: CoachTone): CoachResult {
  const t = (text ?? '').trim();
  const feedback: Feedback[] = [];

  if (!t) {
    return { feedback, reframe: null };
  }

  if (POSITIVE.test(t) && !BLAME.test(t) && !HARSH_CMDS.test(t)) {
    feedback.push({
      key: 'positive',
      kind: 'praise',
      icon: '✅',
      message: 'Beautiful — this builds emotional safety.',
    });
  }

  if (ABSOLUTES.test(t)) {
    feedback.push({
      key: 'absolute',
      kind: 'flag',
      icon: '🔍',
      message: "Absolute language triggers defensiveness. Try 'often' or 'sometimes'.",
    });
  }
  if (NEGATION_START.test(t)) {
    feedback.push({
      key: 'negation',
      kind: 'flag',
      icon: '🔍',
      message: 'Directives shut down connection. Try naming what you WANT them to do.',
    });
  }
  if (BLAME.test(t)) {
    feedback.push({
      key: 'blame',
      kind: 'flag',
      icon: '🔍',
      message: "Feels blamey. Reframe as 'I feel…' or 'I notice…'.",
    });
  }
  if (HARSH_CMDS.test(t)) {
    feedback.push({
      key: 'harsh',
      kind: 'flag',
      icon: '🔍',
      message: "This can wound. Try: 'I need a minute — let's revisit this soon.'",
    });
  }
  if (WHY_QUESTION.test(t)) {
    feedback.push({
      key: 'why',
      kind: 'flag',
      icon: '🔍',
      message: "'Why' questions feel like traps. Try 'What happened?' instead.",
    });
  }
  if (COMPARISONS.test(t)) {
    feedback.push({
      key: 'compare',
      kind: 'flag',
      icon: '🔍',
      message: 'Comparisons hurt self-worth. Speak only about THIS child.',
    });
  }
  if (THREATS.test(t)) {
    feedback.push({
      key: 'threat',
      kind: 'flag',
      icon: '🔍',
      message: 'Threats teach fear, not learning. State a boundary + a choice.',
    });
  }

  const hasFlags = feedback.some((f) => f.kind === 'flag');
  const reframe = hasFlags ? TONE_REFRAMES[tone] : null;

  if (!hasFlags && feedback.length === 0) {
    feedback.push({
      key: 'neutral',
      kind: 'praise',
      icon: '✅',
      message: 'This phrase feels connection-first — great job.',
    });
  }

  return { feedback, reframe };
}
