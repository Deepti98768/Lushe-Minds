import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors } from '@/lib/theme';

const MOOD_OPTIONS = [
  { key: 'happy', emoji: '😄', label: 'Happy' },
  { key: 'calm', emoji: '😌', label: 'Calm' },
  { key: 'okay', emoji: '😐', label: 'Okay' },
  { key: 'overwhelmed', emoji: '😵‍💫', label: 'Overwhelmed' },
  { key: 'anxious', emoji: '😟', label: 'Anxious' },
  { key: 'sad', emoji: '😢', label: 'Sad' },
];

const MOOD_LINES = {
  happy: "It's wonderful that you're feeling happy today. Positive moments are worth nurturing.",
  calm: "You're in a calm space today. Let's help you maintain it.",
  okay: "You're feeling okay today. Even small steps can make a big difference.",
  overwhelmed: "It sounds like you're carrying a lot right now. Remember, it's okay to ask for support.",
  anxious: "You're feeling anxious today.",
  sad: "Some days are heavier than others, and that's okay.",
};

const MOOD_RECS = {
  happy: [
    { key: 'gratitude', emoji: '💛', label: 'Practice gratitude', route: '/selfcare/journal' },
    { key: 'mindfulness', emoji: '🌿', label: 'Mindfulness in 5 minutes', route: '/selfcare/breathing?duration=5' },
    { key: 'kindness', emoji: '❤️', label: 'Share kindness with someone', route: '/selfcare/kindness' },
  ],
  calm: [
    { key: 'selfcare', emoji: '🌿', label: 'Self-care break', route: '/selfcare/breathing?duration=3' },
    { key: 'journal', emoji: '📝', label: 'Reflect in your journal', route: '/selfcare/journal' },
    { key: 'learn', emoji: '📚', label: 'Learn something new', route: '/selfcare/learning' },
  ],
  okay: [
    { key: 'breathing', emoji: '🌬️', label: '3-minute breathing', route: '/selfcare/breathing?duration=3' },
    { key: 'journal-prompt', emoji: '📝', label: 'Journal prompt', route: '/selfcare/journal' },
    { key: 'tip', emoji: '💡', label: 'Daily wellness tip' },
  ],
  overwhelmed: [
    { key: 'relax', emoji: '🧘', label: '5-minute guided relaxation', route: '/selfcare/breathing?duration=5' },
    { key: 'grounding', emoji: '🌿', label: 'Grounding exercise', route: '/selfcare/grounding' },
    { key: 'tip', emoji: '📖', label: "Read today's wellness tip" },
  ],
  anxious: [
    { key: 'breathing', emoji: '🌬️', label: '3-minute breathing', route: '/selfcare/breathing?duration=3' },
    { key: 'journal', emoji: '📝', label: 'Journal', route: '/selfcare/journal' },
    { key: 'grounding', emoji: '🌿', label: 'Grounding exercise', route: '/selfcare/grounding' },
  ],
  sad: [
    { key: 'mindfulness', emoji: '🌿', label: 'Mindfulness practice', route: '/selfcare/breathing?duration=3' },
    { key: 'affirmation', emoji: '❤️', label: 'Positive affirmation', route: '/selfcare/affirmation' },
    { key: 'read-affirmation', emoji: '📖', label: "Read today's affirmation", route: '/selfcare/affirmation' },
  ],
};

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

export default function HomePage() {
  const navigate = useNavigate();
  const { user, signedIn } = useAuth();
  const dateKey = useMemo(() => todayLocal(), []);
  const deviceId = useMemo(() => getDeviceId(), []);

  const [mood, setMood] = useState(null);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [moodError, setMoodError] = useState(null);
  const [daily, setDaily] = useState(null);

  // Load saved mood
  useEffect(() => {
    const raw = localStorage.getItem(`mood_${dateKey}`);
    if (raw) {
      try {
        const entry = JSON.parse(raw);
        setMood(entry.mood);
        setNote(entry.note || '');
        setSaved(true);
      } catch {}
    }
  }, [dateKey]);

  // Load daily content
  useEffect(() => {
    (async () => {
      try {
        const cached = localStorage.getItem(`daily_${dateKey}`);
        if (cached) setDaily(JSON.parse(cached));
      } catch {}
      try {
        const fresh = await api.dailyContent({ date: dateKey, tz_offset_minutes: new Date().getTimezoneOffset() });
        setDaily(fresh);
        localStorage.setItem(`daily_${dateKey}`, JSON.stringify(fresh));
      } catch {}
    })();
  }, [dateKey]);

  const onSave = useCallback(async () => {
    if (!mood) return;
    setSaving(true);
    setMoodError(null);
    try {
      await api.saveMoodLog({ device_id: deviceId, mood, note: note.trim(), client_local_date: dateKey });
      localStorage.setItem(`mood_${dateKey}`, JSON.stringify({ mood, note: note.trim(), savedAt: new Date().toISOString() }));
      setSaved(true);
    } catch (e) {
      setMoodError(e?.message ?? 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [mood, note, deviceId, dateKey]);

  const buttonLabel = saved ? "Update today's check-in" : "Save today's check-in";

  return (
    <div
      className="min-h-screen"
      style={{ background: `linear-gradient(135deg, ${tones.cream.base}, ${tones.blush.wash}, ${tones.lavender.wash})` }}
      data-testid="home-screen"
    >
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Wordmark */}
        <h1
          className="text-center font-serif font-bold tracking-[0.2em] text-2xl md:text-3xl"
          style={{ color: colors.ink }}
          data-testid="home-wordmark"
        >
          LUSHE MINDS
        </h1>
        <p
          className="text-center font-serif font-semibold text-sm mt-3 mb-6"
          style={{ color: colors.mist }}
          data-testid="home-slogan"
        >
          Nurturing Minds, Strengthening Human Connections
        </p>

        {/* Marquee */}
        <MarqueeTicker />

        {/* Mood Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="rounded-3xl border p-6 mb-6 shadow-sm"
          style={{ backgroundColor: tones.apricot.wash, borderColor: tones.apricot.border }}
          data-testid="mood-tracker"
        >
          <p className="text-xs font-semibold font-sans tracking-wide" style={{ color: colors.mist }}>
            {greetingFor(user?.first_name || localStorage.getItem('lm_display_name'))}
          </p>
          <h2 className="font-serif font-bold text-xl mt-1" style={{ color: colors.ink }} data-testid="mood-heading">
            How are you feeling today?
          </h2>
          <p className="text-sm font-serif mt-1 opacity-70" style={{ color: colors.ink }}>
            Take a moment to check in with yourself.
          </p>

          <div className="flex flex-wrap gap-2 mt-4" data-testid="mood-options">
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.key}
                data-testid={`mood-option-${m.key}`}
                onClick={() => setMood(m.key)}
                className="flex flex-col items-center px-3 py-2.5 rounded-2xl border transition-all min-w-[70px] flex-1 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-1"
                style={{
                  backgroundColor: mood === m.key ? tones.apricot.deep : '#FFFFFF',
                  borderColor: mood === m.key ? tones.apricot.deep : tones.apricot.border,
                  transform: mood === m.key ? 'scale(1.04)' : undefined,
                }}
              >
                <span className="text-2xl">{m.emoji}</span>
                <span className="text-xs font-semibold font-sans mt-1" style={{ color: colors.ink }}>{m.label}</span>
              </button>
            ))}
          </div>

          <textarea
            data-testid="mood-note-input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What's on your mind today? (optional)"
            className="w-full mt-4 p-4 rounded-2xl border text-sm font-serif resize-none min-h-[80px] focus:outline-none focus:ring-2"
            style={{
              backgroundColor: tones.cream.base,
              borderColor: tones.apricot.border,
              color: colors.ink,
            }}
          />

          {/* Recommendations */}
          {mood && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4"
              data-testid="mood-recommendations"
            >
              <p className="font-serif font-bold text-sm" style={{ color: colors.ink }}>
                {MOOD_LINES[mood]}
              </p>
              <p className="text-xs font-sans font-semibold tracking-widest uppercase mt-2" style={{ color: colors.mist }}>
                Recommended for you
              </p>
              <div className="flex flex-col gap-2 mt-2">
                {MOOD_RECS[mood]?.map((r) => (
                  <button
                    key={r.key}
                    data-testid={`rec-btn-${mood}-${r.key}`}
                    onClick={() => r.route && navigate(r.route)}
                    className="flex items-center gap-2 px-4 py-3 rounded-2xl border transition-all hover:opacity-85 focus:outline-none focus:ring-2 text-left"
                    style={{ backgroundColor: tones.apricot.base, borderColor: tones.apricot.border }}
                  >
                    <span className="text-lg">{r.emoji}</span>
                    <span className="flex-1 font-serif font-bold text-sm" style={{ color: colors.ink }}>{r.label}</span>
                    <span style={{ color: colors.ink }}>›</span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Save button */}
          <button
            data-testid="mood-save-btn"
            onClick={onSave}
            disabled={!mood || saving}
            className="w-full mt-4 py-3.5 rounded-full border font-serif font-bold text-sm transition-all focus:outline-none focus:ring-2 disabled:opacity-50"
            style={{
              backgroundColor: mood ? tones.apricot.deep : tones.apricot.wash,
              borderColor: mood ? tones.apricot.deep : tones.apricot.border,
              color: colors.ink,
            }}
          >
            {saving ? 'Saving...' : buttonLabel}
          </button>

          {moodError && (
            <p className="text-center text-xs font-semibold font-sans mt-2" style={{ color: '#B04747' }} data-testid="mood-error">
              {moodError}
            </p>
          )}

          {saved && !moodError && (
            <div className="flex justify-center mt-3" data-testid="mood-confirm">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold font-sans"
                style={{ backgroundColor: tones.sage.base, borderColor: tones.sage.deep, color: colors.ink }}
              >
                ✓ You've checked in today. Come back tomorrow 🌸
              </span>
            </div>
          )}

          <p className="text-center text-xs font-serif mt-3" style={{ color: colors.mist }}>
            Small daily check-ins build big self-awareness.
          </p>
        </motion.div>

        {/* Daily Content Cards */}
        <DailyBadge
          tone="mint"
          eyebrow="TODAY'S PARENTING INSIGHT"
          body={daily?.parenting_insight}
          itemType="parenting_insight"
          dateKey={dateKey}
          deviceId={deviceId}
          testId="daily-parenting"
        />
        <DailyBadge
          tone="lavender"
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
      </div>
    </div>
  );
}

function MarqueeTicker() {
  const QUOTES = [
    "You are enough, exactly as you are today.",
    "Healing isn't linear — and that's okay.",
    "Every small step counts.",
    "Be gentle with yourself today.",
    "You deserve the same kindness you give to others.",
  ];
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  const quote = QUOTES[dayOfYear % QUOTES.length];

  return (
    <div
      className="overflow-hidden rounded-full border mb-6 py-2 px-4"
      style={{ backgroundColor: tones.cream.base, borderColor: tones.cream.border }}
      data-testid="marquee-ticker"
    >
      <div className="animate-marquee whitespace-nowrap">
        <span className="text-xs font-serif italic mx-8" style={{ color: colors.mist }}>
          ✨ {quote} ✨ {quote} ✨ {quote}
        </span>
      </div>
    </div>
  );
}

function DailyBadge({ tone, eyebrow, body, itemType, dateKey, deviceId, testId }) {
  const t = tones[tone];
  const storageKey = `reaction_${dateKey}_${itemType}`;
  const [reaction, setReaction] = useState(() => localStorage.getItem(storageKey));

  const onTap = useCallback(async (rk) => {
    const next = reaction === rk ? null : rk;
    setReaction(next);
    if (next) localStorage.setItem(storageKey, next);
    else localStorage.removeItem(storageKey);
    if (deviceId) {
      try {
        await api.saveReaction({ device_id: deviceId, date: dateKey, item_type: itemType, reaction: next });
      } catch {}
    }
  }, [reaction, storageKey, deviceId, dateKey, itemType]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-3xl border-2 p-6 mb-4 shadow-sm"
      style={{ backgroundColor: t.base, borderColor: t.border }}
      data-testid={testId}
    >
      <p className="text-xs font-serif font-bold tracking-widest opacity-80" style={{ color: t.onBase }}>
        {eyebrow}
      </p>
      {body ? (
        <p className="font-serif font-semibold italic text-base mt-2" style={{ color: colors.ink }}>
          {body}
        </p>
      ) : (
        <div className="flex items-center mt-2">
          <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
        </div>
      )}
      {body && (
        <div className="mt-3">
          <div className="flex items-center gap-2" data-testid={`${testId}-reactions`}>
            {REACTIONS.map((r) => (
              <button
                key={r.key}
                data-testid={`${testId}-reaction-${r.key}`}
                onClick={() => onTap(r.key)}
                className="w-9 h-9 rounded-full border flex items-center justify-center text-lg transition-all hover:scale-110 focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: reaction === r.key ? t.deep : '#FFFFFF',
                  borderColor: reaction === r.key ? t.deep : t.border,
                }}
              >
                {r.emoji}
              </button>
            ))}
          </div>
          {!reaction && (
            <p className="text-xs font-serif mt-2" style={{ color: colors.mist }}>
              Tap if this resonates 💫
            </p>
          )}
        </div>
      )}
    </motion.div>
  );
}
