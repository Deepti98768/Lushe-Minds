import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api, fullImageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';
import { ArrowRight, BookOpen, Wind, TreePine, Heart, Sparkles, GraduationCap } from 'lucide-react';

/* ─── Constants ─── */
const MOOD_OPTIONS = [
  { key: 'happy', emoji: '😄', label: 'Happy' },
  { key: 'calm', emoji: '😌', label: 'Calm' },
  { key: 'okay', emoji: '😐', label: 'Okay' },
  { key: 'overwhelmed', emoji: '😵‍💫', label: 'Overwhelmed' },
  { key: 'anxious', emoji: '😟', label: 'Anxious' },
  { key: 'sad', emoji: '😢', label: 'Sad' },
];
const MOOD_SCORE = { happy: 5, calm: 4, okay: 3, overwhelmed: 2, anxious: 1, sad: 0 };
const MOOD_COLOR = { happy: '#CDEAC0', calm: '#CDE7F0', okay: '#FFF3B0', overwhelmed: '#FFDAB9', anxious: '#E6E0F8', sad: '#FADADD' };

const AFFIRMATION_POOL = [
  "You are enough, exactly as you are today.",
  "Healing isn't linear — and that's okay.",
  "Every small step counts.",
  "Be gentle with yourself today.",
  "You deserve the same kindness you give to others.",
  "Your feelings are valid, always.",
  "Progress, not perfection.",
  "You are allowed to rest.",
  "Today is a new beginning.",
  "You are worthy of love and belonging.",
  "It's okay to ask for help.",
  "You are doing better than you think.",
  "Breathe. You've got this.",
  "Your story matters.",
  "One day at a time, one breath at a time.",
  "You bring light to the world.",
  "It's okay to not be okay.",
  "You are growing, even when it doesn't feel like it.",
  "Trust the process.",
  "You are resilient.",
  "Kindness starts with yourself.",
  "Your peace is your priority.",
  "Let go of what you can't control.",
  "You are braver than you believe.",
  "Small moments of joy are worth celebrating.",
  "You are not alone in this.",
  "Every ending is a new beginning.",
  "Choose yourself today.",
  "You have the power to create change.",
  "This too shall pass — and you will emerge stronger.",
  "You are a work in progress, and that's beautiful.",
  "Embrace your imperfections.",
  "Your heart knows the way.",
  "Grace over guilt, always.",
  "You are worthy of all good things.",
  "The world needs your unique light.",
  "Pause. Breathe. Begin again.",
  "You are more than your struggles.",
  "Today, choose hope.",
  "Your presence is a gift.",
  "Celebrate how far you've come.",
  "You are deserving of peace.",
  "Let yourself be loved.",
  "Strength comes in waves — ride this one.",
  "You make a difference just by being here.",
  "Your journey is your own — don't compare.",
  "Tomorrow holds new possibilities.",
  "You are anchored in love.",
  "Give yourself permission to bloom.",
  "The best is yet to come.",
];

const EMOTIONAL_CARD_POOL = [
  { title: "The Power of Pausing", body: "When emotions feel overwhelming, a 3-second pause before reacting can change everything. Your brain needs that tiny gap to choose response over reaction." },
  { title: "Feelings Aren't Facts", body: "Just because you feel anxious doesn't mean something is wrong. Emotions are signals, not sentences. Notice them, name them, then decide what to do." },
  { title: "The 90-Second Rule", body: "Neuroanatomist Jill Bolte Taylor discovered that the chemical process of an emotion lasts only 90 seconds. After that, any remaining feeling is a choice to re-engage." },
  { title: "Emotional Vocabulary Matters", body: "People who can name their emotions precisely — 'I feel disappointed' vs 'I feel bad' — handle stress 40% better. Precision creates distance and clarity." },
  { title: "Joy Needs Practice", body: "Happiness isn't just something that happens to you. Like a muscle, joy strengthens with daily practice — gratitude, connection, and small celebrations." },
  { title: "Tears Are Healing", body: "Crying releases oxytocin and endorphins. It's your body's natural way of self-soothing. Let the tears flow when they need to." },
  { title: "Boundaries Protect Love", body: "Setting boundaries isn't selfish — it's how you preserve the energy needed to love others well. Say 'no' so your 'yes' means something." },
  { title: "Rest Is Productive", body: "Your brain consolidates learning, processes emotions, and repairs itself during rest. Doing nothing is doing something important." },
  { title: "Connection Over Correction", body: "When your child is upset, connection before correction helps their brain regulate. A hug first, a lesson later." },
  { title: "The Myth of Multitasking", body: "Your brain doesn't actually multitask — it rapidly switches between tasks, losing 40% efficiency. Single-tasking is a superpower." },
  { title: "Grief Has No Timeline", body: "There's no 'right' way or time to grieve. Whether it's been two weeks or two years, your process is valid." },
  { title: "Micro-Moments of Connection", body: "Research shows that relationships thrive on tiny daily moments — a smile, a touch, a 'how was your day?' — more than grand gestures." },
  { title: "The Inner Critic Isn't You", body: "That harsh voice telling you you're not enough? It's a pattern, not the truth. You can notice it without believing it." },
  { title: "Stress Isn't Always Bad", body: "Eustress — positive stress — helps you grow, perform, and stay motivated. The key is finding the balance between challenge and overwhelm." },
  { title: "Forgiveness Is Freedom", body: "Forgiving someone doesn't mean condoning their behavior. It means freeing yourself from carrying the weight of resentment." },
  { title: "Your Body Keeps Score", body: "Unprocessed emotions often show up as physical symptoms — headaches, tension, fatigue. Listening to your body is emotional intelligence." },
  { title: "Comparison Steals Joy", body: "Social media shows highlight reels. Behind every 'perfect' life is a human dealing with their own struggles. Stay in your own lane." },
  { title: "Vulnerability Is Strength", body: "Brené Brown's research shows that vulnerability — sharing your true self — is the birthplace of connection, creativity, and courage." },
  { title: "The Power of 'And'", body: "You can be grateful AND struggling. Happy AND anxious. Strong AND in need of help. Emotions aren't either/or — they coexist." },
  { title: "Sleep Is Non-Negotiable", body: "Even one night of poor sleep reduces emotional regulation by 60%. Prioritizing sleep is one of the best things you can do for mental health." },
  { title: "Nature Heals", body: "Just 20 minutes in nature reduces cortisol levels significantly. A walk in the park is medicine for your mind." },
  { title: "Perfectionism Is Fear in Disguise", body: "The drive to be perfect often masks a fear of judgment or rejection. 'Good enough' is not just okay — it's liberating." },
  { title: "Laughter Is Medicine", body: "Laughter reduces stress hormones, boosts immune function, and releases endorphins. Find something funny today — your body will thank you." },
  { title: "Growth Happens in Discomfort", body: "If everything feels easy, you're probably not growing. The uncomfortable zone is where transformation lives." },
  { title: "You Can Change Your Brain", body: "Neuroplasticity means your brain can rewire itself at any age. New habits, new thoughts, new patterns — they all create new neural pathways." },
  { title: "Acceptance Isn't Giving Up", body: "Accepting where you are right now doesn't mean you'll stay here. It means you stop fighting reality so you can start working with it." },
  { title: "The Ripple Effect of Kindness", body: "One act of kindness triggers a chain reaction. The person you help is more likely to help someone else. Be the first ripple." },
  { title: "Loneliness Is a Signal", body: "Feeling lonely doesn't mean you're weak — it means you're human and wired for connection. Reach out to someone today." },
  { title: "Your Inner Child Needs You", body: "The parts of you that still hurt from childhood deserve your adult compassion. Reparenting yourself is one of the most powerful forms of healing." },
  { title: "Courage Is Being Afraid and Doing It Anyway", body: "Brave people aren't fearless — they've just decided that what they want matters more than what they fear." },
];

const PARENTING_INSIGHT_POOL = [
  { title: "Play Is Learning", body: "When children play, they're developing problem-solving skills, emotional regulation, and creativity. Don't underestimate the power of unstructured play." },
  { title: "Repair Over Perfection", body: "You don't have to be a perfect parent. What matters most is your ability to repair — to come back, apologize, and reconnect after a rupture." },
  { title: "Label the Emotion", body: "When your child is upset, try naming what they feel: 'You look frustrated.' This helps them build emotional vocabulary and feel understood." },
  { title: "Quality Over Quantity", body: "15 minutes of fully present, phone-free time with your child each day creates deeper bonds than hours of distracted togetherness." },
  { title: "The 5:1 Ratio", body: "Research by John Gottman shows healthy relationships need 5 positive interactions for every 1 negative. Catch your child doing good things." },
  { title: "Let Them Struggle", body: "Helicopter parenting robs children of resilience. Age-appropriate struggles teach them they can handle difficulties." },
  { title: "Bedtime Conversations Matter", body: "The 10 minutes before sleep is when children often open up the most. Make bedtime a sacred window for connection." },
  { title: "Model Don't Lecture", body: "Children learn more from watching what you do than hearing what you say. Be the person you want them to become." },
  { title: "Emotional Coaching", body: "Instead of dismissing feelings ('Don't cry'), validate them ('I can see you're sad'). Emotional coaching builds resilient kids." },
  { title: "The Power of Routine", body: "Predictable routines give children a sense of safety and control in a world that often feels overwhelming to them." },
  { title: "Sibling Rivalry Is Normal", body: "Siblings fighting is developmentally normal. It's how they learn negotiation, sharing, and conflict resolution. Guide, don't referee." },
  { title: "Boredom Breeds Creativity", body: "Don't rush to fill every moment. Boredom is the birthplace of imagination and self-directed play." },
  { title: "Gentle Firmness", body: "Being gentle doesn't mean being permissive. You can be warm AND have clear boundaries. Children need both love and structure." },
  { title: "Listen Without Fixing", body: "Sometimes your child just needs to be heard, not solved. 'Tell me more about that' is more powerful than 'Here's what you should do.'" },
  { title: "Screen Time Balance", body: "It's not about zero screens — it's about balance. Co-watch, discuss, and pair screen time with active play." },
  { title: "Your Calm Is Contagious", body: "Children co-regulate through their caregivers. When you stay calm during their storm, you teach them that emotions are safe and manageable." },
  { title: "Natural Consequences", body: "Let children experience natural consequences when it's safe. Forgot their lunch? They'll remember tomorrow. Experience is the best teacher." },
  { title: "Praise Effort Not Outcome", body: "'You worked really hard on that!' builds a growth mindset. 'You're so smart!' creates pressure to perform." },
  { title: "The Good Enough Parent", body: "Donald Winnicott coined 'good enough parenting' — the idea that perfection isn't the goal. Consistency, love, and repair are what children truly need." },
  { title: "Reading Together", body: "Reading with your child — even for 10 minutes a day — boosts vocabulary, empathy, and creates a powerful bonding ritual." },
  { title: "Respect Their 'No'", body: "When children say 'no' to hugs or being tickled, honor it. Teaching them that their body boundaries matter builds self-advocacy." },
  { title: "Transition Warnings", body: "'In 5 minutes, we're going to leave.' Giving children warnings before transitions reduces meltdowns and builds time awareness." },
  { title: "Choose Your Battles", body: "Not everything needs to be a fight. Ask yourself: 'Will this matter in 5 years?' Save your energy for what truly matters." },
  { title: "Connection Before Correction", body: "A child who feels connected is more likely to cooperate. Get on their level, make eye contact, and connect before redirecting." },
  { title: "Emotional Regulation Is Learned", body: "Children aren't born knowing how to manage big feelings. They learn it by watching you manage yours. Take your own deep breaths." },
  { title: "Family Meetings", body: "Weekly family meetings — even 10 minutes — give everyone a voice. Discuss highs, lows, and plans. It builds teamwork and belonging." },
  { title: "Don't Compare Siblings", body: "'Why can't you be more like your brother?' damages both children. Each child is unique — celebrate individual strengths." },
  { title: "The 'Yes' Brain", body: "Instead of a reactive 'no' brain, help your child develop a 'yes' brain — one that's open, curious, and resilient — through connection and safety." },
  { title: "Patience Is a Practice", body: "You won't always be patient. But every time you try, you're teaching your child that effort matters more than perfection." },
  { title: "You're Doing Better Than You Think", body: "The fact that you're reading this means you care deeply. That care is the foundation of good parenting. Trust yourself more." },
];

const SELFCARE_TOOLS = [
  { key: 'journal', icon: BookOpen, title: 'Gratitude Journal', route: '/selfcare/journal', tone: 'butter' },
  { key: 'breathing', icon: Wind, title: 'Guided Breathing', route: '/selfcare/breathing', tone: 'sky' },
  { key: 'grounding', icon: TreePine, title: '5-4-3-2-1 Grounding', route: '/selfcare/grounding', tone: 'sage' },
  { key: 'affirmation', icon: Heart, title: 'Affirmation Practice', route: '/selfcare/affirmation', tone: 'dustyLilac' },
  { key: 'kindness', icon: Sparkles, title: 'Kindness Prompts', route: '/selfcare/kindness', tone: 'apricot' },
  { key: 'learning', icon: GraduationCap, title: 'Learning Nuggets', route: '/selfcare/learning', tone: 'mint' },
];

const REACTIONS = [
  { key: 'thumbs_up', emoji: '👍' },
  { key: 'heart', emoji: '❤️' },
  { key: 'clap', emoji: '👏' },
  { key: 'excited', emoji: '🤩' },
];

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const dayOfYear = () => Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);

const greetingFor = (name) => {
  const hr = new Date().getHours();
  let period = 'Evening';
  if (hr >= 5 && hr <= 11) period = 'Morning';
  else if (hr >= 12 && hr <= 16) period = 'Afternoon';
  if (!name) return 'Hello there!';
  return `Good ${period}, ${name}!`;
};

function getDeviceId() {
  let id = localStorage.getItem('lm_device_id');
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('lm_device_id', id);
  }
  return id;
}

/* ─── Main Component ─── */
export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const dateKey = useMemo(() => todayLocal(), []);
  const deviceId = useMemo(() => getDeviceId(), []);
  const doy = useMemo(() => dayOfYear(), []);

  const [mood, setMood] = useState(null);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [moodError, setMoodError] = useState(null);
  const [daily, setDaily] = useState(null);
  const [weeklyData, setWeeklyData] = useState(null);
  const [storeProducts, setStoreProducts] = useState([]);

  // Load saved mood from localStorage
  useEffect(() => {
    const raw = localStorage.getItem(`mood_${dateKey}`);
    if (raw) {
      try { const e = JSON.parse(raw); setMood(e.mood); setNote(e.note || ''); setSaved(true); } catch {}
    }
  }, [dateKey]);

  // Load all data
  useEffect(() => {
    const tz = new Date().getTimezoneOffset();
    // Daily content
    api.dailyContent({ date: dateKey, tz_offset_minutes: tz }).then(setDaily).catch(() => {});
    // Weekly mood chart
    api.moodWeekly(deviceId).then(setWeeklyData).catch(() => {});
    // Store products
    api.storeProducts(true).then((r) => setStoreProducts(r.products?.slice(0, 8) || [])).catch(() => {});
  }, [dateKey, deviceId]);

  const onSave = useCallback(async () => {
    if (!mood) return;
    setSaving(true); setMoodError(null);
    try {
      await api.saveMoodLog({ device_id: deviceId, mood, note: note.trim(), client_local_date: dateKey });
      localStorage.setItem(`mood_${dateKey}`, JSON.stringify({ mood, note: note.trim(), savedAt: new Date().toISOString() }));
      setSaved(true);
      // Refresh weekly
      api.moodWeekly(deviceId).then(setWeeklyData).catch(() => {});
    } catch (e) { setMoodError(e?.message ?? 'Could not save.'); }
    finally { setSaving(false); }
  }, [mood, note, deviceId, dateKey]);

  const marqueeQuote = AFFIRMATION_POOL[doy % AFFIRMATION_POOL.length];
  const emotionalCard = EMOTIONAL_CARD_POOL[doy % EMOTIONAL_CARD_POOL.length];
  const parentingInsight = PARENTING_INSIGHT_POOL[doy % PARENTING_INSIGHT_POOL.length];

  return (
    <div
      className="min-h-screen"
      style={{ background: `linear-gradient(175deg, ${tones.cream.base} 0%, ${tones.blush.wash} 50%, ${tones.lavender.wash} 100%)` }}
      data-testid="home-screen"
    >
      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Wordmark */}
        <h1 className="text-center font-serif font-bold tracking-[0.2em] text-2xl md:text-3xl" style={{ color: colors.ink }} data-testid="home-wordmark">
          LUSHE MINDS
        </h1>
        <p className="text-center font-serif font-semibold text-sm mt-1 mb-4" style={{ color: colors.mist }} data-testid="home-slogan">
          Nurturing Minds, Strengthening Human Connections
        </p>

        {/* ───── SECTION 1: Marquee Ticker ───── */}
        <div className="overflow-hidden rounded-full border mb-5 py-2" style={{ backgroundColor: tones.cream.base, borderColor: tones.cream.border }} data-testid="marquee-ticker">
          <div className="animate-marquee">
            <span className="text-xs font-serif italic px-8" style={{ color: colors.mist }}>
              ✨ {marqueeQuote} ✨
            </span>
            <span className="text-xs font-serif italic px-8" style={{ color: colors.mist }}>
              ✨ {marqueeQuote} ✨
            </span>
          </div>
        </div>

        {/* ───── SECTION 2: Mood Tracker ───── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
          className="rounded-3xl border p-5 mb-5 shadow-sm" style={{ backgroundColor: tones.apricot.wash, borderColor: tones.apricot.border }}
          data-testid="mood-tracker"
        >
          <p className="text-xs font-semibold font-sans tracking-wide" style={{ color: colors.mist }}>
            {greetingFor(user?.first_name || localStorage.getItem('lm_display_name'))}
          </p>
          <h2 className="font-serif font-bold text-lg mt-0.5" style={{ color: colors.ink }} data-testid="mood-heading">
            How are you feeling today?
          </h2>
          <div className="flex flex-wrap gap-2 mt-3" data-testid="mood-options">
            {MOOD_OPTIONS.map((m) => (
              <button key={m.key} data-testid={`mood-option-${m.key}`} onClick={() => setMood(m.key)}
                className="flex flex-col items-center px-2.5 py-2 rounded-2xl border transition-all min-w-[60px] flex-1 hover:scale-105 focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: mood === m.key ? tones.apricot.deep : '#FFFFFF',
                  borderColor: mood === m.key ? tones.apricot.deep : tones.apricot.border,
                  transform: mood === m.key ? 'scale(1.04)' : undefined,
                }}>
                <span className="text-xl">{m.emoji}</span>
                <span className="text-[10px] font-semibold font-sans mt-0.5" style={{ color: colors.ink }}>{m.label}</span>
              </button>
            ))}
          </div>
          <textarea data-testid="mood-note-input" value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="What's on your mind today? (optional)"
            className="w-full mt-3 p-3 rounded-2xl border text-sm font-serif resize-none min-h-[60px] focus:outline-none focus:ring-2"
            style={{ backgroundColor: tones.cream.base, borderColor: tones.apricot.border, color: colors.ink }} />
          <button data-testid="mood-save-btn" onClick={onSave} disabled={!mood || saving}
            className="w-full mt-3 py-3 rounded-full border font-serif font-bold text-sm transition-all focus:outline-none focus:ring-2 disabled:opacity-50"
            style={{ backgroundColor: mood ? tones.apricot.deep : tones.apricot.wash, borderColor: mood ? tones.apricot.deep : tones.apricot.border, color: colors.ink }}>
            {saving ? 'Saving...' : saved ? "Update today's check-in" : "Save today's check-in"}
          </button>
          {moodError && <p className="text-center text-xs font-semibold font-sans mt-2" style={{ color: '#B04747' }} data-testid="mood-error">{moodError}</p>}
          {saved && !moodError && (
            <div className="flex justify-center mt-2" data-testid="mood-confirm">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-semibold font-sans" style={{ backgroundColor: tones.sage.base, borderColor: tones.sage.deep, color: colors.ink }}>
                ✓ Checked in today 🌸
              </span>
            </div>
          )}
        </motion.div>

        {/* ───── SECTION 3: Weekly Mood Chart ───── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.35 }}
          className="rounded-3xl border p-5 mb-5 shadow-sm" style={{ backgroundColor: '#FFFFFF', borderColor: tones.cream.border }}
          data-testid="weekly-mood-chart"
        >
          <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>YOUR WEEK</p>
          <h3 className="font-serif font-bold text-base mt-0.5 mb-3" style={{ color: colors.ink }}>Weekly Mood</h3>
          {weeklyData && weeklyData.days?.length > 0 ? (
            <div className="flex items-end gap-2 h-24">
              {weeklyData.days.map((d, i) => {
                const score = d.score ?? 0;
                const h = score ? Math.max(12, (score / 5) * 100) : 6;
                const bg = d.mood ? (MOOD_COLOR[d.mood] || tones.cream.base) : '#E8E6F0';
                const dayLabel = new Date(d.date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2);
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1" data-testid={`mood-bar-${i}`}>
                    <div className="w-full rounded-xl transition-all" style={{ height: `${h}%`, backgroundColor: bg, minHeight: 4, border: `1px solid ${d.mood ? bg : '#D8D6E3'}` }} />
                    <span className="text-[9px] font-sans font-bold" style={{ color: d.mood ? colors.ink : colors.mist }}>{dayLabel}</span>
                    {d.mood && <span className="text-xs">{MOOD_OPTIONS.find((m) => m.key === d.mood)?.emoji || ''}</span>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-3 py-4 px-3 rounded-2xl" style={{ backgroundColor: tones.cream.wash }}>
              <span className="text-2xl">📊</span>
              <div>
                <p className="font-serif font-bold text-sm" style={{ color: colors.ink }}>No mood data yet</p>
                <p className="text-xs font-sans" style={{ color: colors.mist }}>Check in daily to see your weekly chart</p>
              </div>
            </div>
          )}
          <p className="text-center text-xs font-serif mt-2" style={{ color: colors.mist }}>
            Small daily check-ins build big self-awareness.
          </p>
        </motion.div>

        {/* ───── SECTION 4: LM Store Carousel ───── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14, duration: 0.35 }}
          className="rounded-3xl border p-5 mb-5 shadow-sm" style={{ backgroundColor: tones.sky.wash, borderColor: tones.sky.border }}
          data-testid="store-carousel"
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>LM STORE</p>
              <h3 className="font-serif font-bold text-base" style={{ color: colors.ink }}>Books, Printables & More</h3>
            </div>
            <Link to="/store" className="flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-sans font-bold bg-white transition-all hover:shadow-sm"
              style={{ borderColor: tones.sky.deep, color: colors.ink }} data-testid="store-carousel-see-all">
              See all <ArrowRight size={12} />
            </Link>
          </div>
          {storeProducts.length > 0 ? (
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1" data-testid="store-carousel-items">
              {storeProducts.map((p) => (
                <button key={p.id} data-testid={`store-carousel-item-${p.id}`}
                  onClick={() => navigate(`/store/product/${p.id}`)}
                  className="flex-shrink-0 w-40 rounded-2xl border bg-white p-3 text-left transition-all hover:shadow-md focus:outline-none focus:ring-2"
                  style={{ borderColor: tones.sky.border }}>
                  <div className="w-full h-20 rounded-xl bg-gray-50 flex items-center justify-center mb-2 overflow-hidden">
                    {p.thumbnail_image_url ? (
                      <img src={fullImageUrl(p.thumbnail_image_url)} alt={p.title} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl">{p.emoji || '📦'}</span>
                    )}
                  </div>
                  <p className="font-serif font-bold text-xs line-clamp-2" style={{ color: colors.ink }}>{p.title}</p>
                  <p className="text-xs font-sans font-bold mt-1" style={{ color: '#1E5F8A' }}>{p.price_display}</p>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm font-serif py-3" style={{ color: colors.mist }}>Loading products...</p>
          )}
        </motion.div>

        {/* ───── SECTION 5: Emotional Card of the Day ───── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.35 }}
          className="rounded-3xl border-2 p-5 mb-5 shadow-sm" style={{ backgroundColor: tones.lavender.base, borderColor: tones.lavender.border }}
          data-testid="emotional-card-of-day"
        >
          <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>EMOTIONAL CARD OF THE DAY</p>
          <h3 className="font-serif font-bold text-lg mt-1" style={{ color: colors.ink }}>🧠 {emotionalCard.title}</h3>
          <p className="text-sm font-serif mt-2 leading-relaxed opacity-90" style={{ color: colors.ink }}>{emotionalCard.body}</p>
        </motion.div>

        {/* ───── SECTION 6: Today's Parenting Insight ───── */}
        <DailyBadge
          tone="mint"
          eyebrow="TODAY'S PARENTING INSIGHT"
          title={parentingInsight.title}
          body={parentingInsight.body}
          itemType="parenting_insight"
          dateKey={dateKey}
          deviceId={deviceId}
          testId="daily-parenting"
          dailyOverride
        />

        {/* ───── SECTION 7: Daily Wellness Cards (Motivation + Affirmation) ───── */}
        <DailyBadge
          tone="rose"
          eyebrow="TODAY'S MOTIVATION"
          body={daily?.motivation}
          itemType="motivation"
          dateKey={dateKey}
          deviceId={deviceId}
          testId="daily-motivation"
        />
        <DailyBadge
          tone="blush"
          eyebrow="TODAY'S AFFIRMATION"
          body={daily?.affirmation ? `🤍  ${daily.affirmation}` : undefined}
          itemType="affirmation"
          dateKey={dateKey}
          deviceId={deviceId}
          testId="daily-affirmation"
        />

        {/* ───── SECTION 8: Self-Care Micro-Tools Grid ───── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.35 }}
          className="rounded-3xl border p-5 mb-5 shadow-sm" style={{ backgroundColor: '#FFFFFF', borderColor: tones.cream.border }}
          data-testid="selfcare-tools-grid"
        >
          <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>QUICK SELF-CARE</p>
          <h3 className="font-serif font-bold text-base mt-0.5 mb-3" style={{ color: colors.ink }}>Micro-tools for your day</h3>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {SELFCARE_TOOLS.map((tool) => {
              const t = tones[tool.tone];
              const Icon = tool.icon;
              return (
                <button key={tool.key} data-testid={`home-tool-${tool.key}`}
                  onClick={() => navigate(tool.route)}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all hover:shadow-sm hover:scale-[1.03] focus:outline-none focus:ring-2"
                  style={{ backgroundColor: t.wash, borderColor: t.border }}>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: t.base }}>
                    <Icon size={18} style={{ color: colors.ink }} />
                  </div>
                  <span className="text-[10px] font-sans font-bold text-center leading-tight" style={{ color: colors.ink }}>{tool.title}</span>
                </button>
              );
            })}
          </div>
          <div className="flex justify-center mt-3">
            <Link to="/selfcare" data-testid="home-tools-see-all"
              className="flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-sans font-bold bg-white transition-all hover:shadow-sm"
              style={{ borderColor: tones.dustyLilac.deep, color: colors.ink }}>
              All self-care tools <ArrowRight size={12} />
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/* ─── Reusable DailyBadge Component ─── */
function DailyBadge({ tone, eyebrow, title, body, itemType, dateKey, deviceId, testId, dailyOverride }) {
  const t = tones[tone];
  const storageKey = `reaction_${dateKey}_${itemType}`;
  const [reaction, setReaction] = useState(() => localStorage.getItem(storageKey));

  const onTap = useCallback(async (rk) => {
    const next = reaction === rk ? null : rk;
    setReaction(next);
    if (next) localStorage.setItem(storageKey, next);
    else localStorage.removeItem(storageKey);
    if (deviceId) {
      try { await api.saveReaction({ device_id: deviceId, date: dateKey, item_type: itemType, reaction: next }); } catch {}
    }
  }, [reaction, storageKey, deviceId, dateKey, itemType]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      className="rounded-3xl border-2 p-5 mb-5 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }}
      data-testid={testId}
    >
      <p className="text-xs font-serif font-bold tracking-widest opacity-80" style={{ color: t.onBase }}>{eyebrow}</p>
      {title && <h3 className="font-serif font-bold text-base mt-1" style={{ color: colors.ink }}>{title}</h3>}
      {body ? (
        <p className="font-serif font-semibold italic text-sm mt-1.5 leading-relaxed" style={{ color: colors.ink }}>{body}</p>
      ) : !dailyOverride ? (
        <div className="flex items-center mt-2">
          <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
        </div>
      ) : null}
      {(body || dailyOverride) && (
        <div className="mt-3">
          <div className="flex items-center gap-2" data-testid={`${testId}-reactions`}>
            {REACTIONS.map((r) => (
              <button key={r.key} data-testid={`${testId}-reaction-${r.key}`}
                onClick={() => onTap(r.key)}
                className="w-8 h-8 rounded-full border flex items-center justify-center text-base transition-all hover:scale-110 focus:outline-none focus:ring-2"
                style={{ backgroundColor: reaction === r.key ? t.deep : '#FFFFFF', borderColor: reaction === r.key ? t.deep : t.border }}>
                {r.emoji}
              </button>
            ))}
          </div>
          {!reaction && <p className="text-xs font-serif mt-1.5" style={{ color: colors.mist }}>Tap if this resonates 💫</p>}
        </div>
      )}
    </motion.div>
  );
}
