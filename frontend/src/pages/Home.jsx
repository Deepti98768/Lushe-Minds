import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pencil, Check, X, ChevronRight } from 'lucide-react';
import { api, FORUM_CATEGORIES } from '../api';
import { useAuth, getDeviceId } from '../auth';

/* --------- constants --------- */
const MOODS = [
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
    { key: 'tip', emoji: '💡', label: 'Daily wellness tip', action: 'scrollToDaily' },
  ],
  overwhelmed: [
    { key: 'relax', emoji: '🧘', label: '5-minute guided relaxation', route: '/selfcare/breathing?duration=5' },
    { key: 'grounding', emoji: '🌿', label: 'Grounding exercise', route: '/selfcare/grounding' },
    { key: 'tip', emoji: '📖', label: "Read today's wellness tip", action: 'scrollToDaily' },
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

const PARENTS_PILLS = [
  { emoji: '🧸', label: 'Stress Check', route: '/parents/stress-check' },
  { emoji: '🧩', label: 'Age Guides', route: '/parents/age-guides' },
  { emoji: '💬', label: 'Scripts', route: '/parents/scripts' },
  { emoji: '📈', label: 'Milestones', route: '/parents/milestones' },
  { emoji: '✨', label: 'Connection Card', route: '/parents/connection-card' },
  { emoji: '🆘', label: 'SOS Scripts', route: '/parents/sos-scripts' },
];

const NAME_KEY = 'lm_display_name';

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function greetingFor(name) {
  const hr = new Date().getHours();
  let period = 'Evening';
  if (hr >= 5 && hr <= 11) period = 'Morning';
  else if (hr >= 12 && hr <= 16) period = 'Afternoon';
  if (!name) return 'Hello there!';
  return `Good ${period}, ${name}!`;
}

function timeAgo(iso) {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 60) return 'just now';
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

/* --------- Daily Badge --------- */
function DailyBadge({ tone, eyebrow, body, itemType, dateKey, testId }) {
  const deviceId = getDeviceId();
  const storageKey = `reaction_${dateKey}_${itemType}`;
  const [reaction, setReaction] = useState(() => {
    try { const r = localStorage.getItem(storageKey); return r || null; } catch { return null; }
  });

  const onTap = useCallback((rk) => {
    const next = reaction === rk ? null : rk;
    setReaction(next);
    try { next ? localStorage.setItem(storageKey, next) : localStorage.removeItem(storageKey); } catch {}
    api.saveReaction({ device_id: deviceId, date: dateKey, item_type: itemType, reaction: next }).catch(() => {});
  }, [reaction, storageKey, deviceId, dateKey, itemType]);

  const bgMap = { mint: 'bg-mint-base', lavender: 'bg-lavender-base', blush: 'bg-blush-base' };
  const borderMap = { mint: 'border-mint-deep', lavender: 'border-lavender-deep', blush: 'border-blush-deep' };
  const deepMap = { mint: 'bg-mint-deep', lavender: 'bg-lavender-deep', blush: 'bg-blush-deep' };

  return (
    <div className={`${bgMap[tone] || 'bg-lavender-base'} border ${borderMap[tone] || 'border-lavender-deep'} rounded-card p-5 shadow-sm`} data-testid={testId}>
      <p className="text-[11px] font-bold tracking-wider opacity-80 mb-2">{eyebrow}</p>
      {body ? (
        <p className="font-semibold italic text-[15px] leading-relaxed">{body}</p>
      ) : (
        <p className="text-sm text-mist">Loading…</p>
      )}
      {body && (
        <div className="mt-3">
          <div className="flex gap-2 items-center" data-testid={`${testId}-reactions`}>
            {REACTIONS.map(r => (
              <button key={r.key} onClick={() => onTap(r.key)} data-testid={`${testId}-reaction-${r.key}`}
                className={`w-9 h-9 rounded-full border flex items-center justify-center text-lg transition-all hover:scale-110 ${reaction === r.key ? `${deepMap[tone] || 'bg-lavender-deep'} ${borderMap[tone] || 'border-lavender-deep'}` : `bg-white ${borderMap[tone] || 'border-lavender-deep'}/40`}`}>
                {r.emoji}
              </button>
            ))}
          </div>
          {!reaction && <p className="text-[11px] text-mist mt-1.5">Tap if this resonates 💫</p>}
        </div>
      )}
    </div>
  );
}

/* ========== HOME SCREEN ========== */
export default function Home() {
  const { user, signedIn, hydrated, refresh } = useAuth();
  const navigate = useNavigate();
  const dateKey = useMemo(() => todayLocal(), []);
  const did = useMemo(() => getDeviceId(), []);

  /* Name state */
  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME_KEY) || null; } catch { return null; } });
  const [nameDraft, setNameDraft] = useState('');
  const [nameEditing, setNameEditing] = useState(false);
  const [namePromptDismissed, setNamePromptDismissed] = useState(false);

  /* Mood state */
  const [mood, setMood] = useState(null);
  const [note, setNote] = useState('');
  const [moodSaved, setMoodSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  /* Daily content */
  const [daily, setDaily] = useState(null);
  const [marqueeMsg, setMarqueeMsg] = useState('');

  /* Sections */
  const [poll, setPoll] = useState(null);
  const [pollVoted, setPollVoted] = useState(null);
  const [reflection, setReflection] = useState(null);
  const [reflText, setReflText] = useState('');
  const [reflDone, setReflDone] = useState(false);
  const [trending, setTrending] = useState([]);
  const [sos, setSos] = useState([]);
  const dailyRef = React.useRef(null);

  /* Hydrate mood from localStorage */
  useEffect(() => {
    const storageKey = `mood_${dateKey}`;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) { const e = JSON.parse(raw); setMood(e.mood); setNote(e.note || ''); setMoodSaved(true); }
    } catch {}
  }, [dateKey]);

  /* Fetch all data */
  useEffect(() => {
    if (!hydrated) return;
    const tz = new Date().getTimezoneOffset();
    api.dailyContent({ date: dateKey, tz_offset_minutes: tz }).then(r => {
      setDaily(r);
      setMarqueeMsg(r.daily_content?.marquee_text || r.marquee_text || 'Welcome to Lushe Minds 🌸');
    }).catch(() => {});
    api.forumTrending(3).then(r => setTrending(r.posts || [])).catch(() => {});
    api.sosScripts().then(r => setSos(r.scripts || [])).catch(() => {});
    api.pollsToday().then(r => { if (r.poll) { setPoll(r.poll); setPollVoted(r.poll.user_vote || null); } }).catch(() => {});
    api.reflectionsToday().then(r => { if (r.prompt) setReflection(r.prompt); }).catch(() => {});
    if (signedIn) api.reflectionsLogToday().then(r => { if (r.entry) { setReflText(r.entry.text); setReflDone(true); } }).catch(() => {});
  }, [hydrated, signedIn, dateKey]);

  /* Sync name with auth user */
  useEffect(() => {
    if (user?.first_name && !name) { setName(user.first_name); try { localStorage.setItem(NAME_KEY, user.first_name); } catch {} }
  }, [user, name]);

  const submitName = useCallback(async () => {
    const trimmed = nameDraft.trim().slice(0, 40);
    if (!trimmed) return;
    setName(trimmed);
    setNameEditing(false);
    setNameDraft('');
    try { localStorage.setItem(NAME_KEY, trimmed); } catch {}
    if (signedIn) { try { await api.patchMe({ first_name: trimmed }); await refresh(); } catch {} }
  }, [nameDraft, signedIn, refresh]);

  const saveMood = useCallback(async () => {
    if (!mood) return;
    setSaving(true);
    try {
      await api.saveMoodLog({ device_id: did, mood, note: note.trim(), client_local_date: dateKey });
      localStorage.setItem(`mood_${dateKey}`, JSON.stringify({ mood, note: note.trim(), savedAt: new Date().toISOString() }));
      setMoodSaved(true);
    } catch {} finally { setSaving(false); }
  }, [mood, note, did, dateKey]);

  const votePoll = async (key) => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    try { await api.pollsVote(poll.id, key); setPollVoted(key); } catch {}
  };

  const submitReflection = async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    if (!reflText.trim()) return;
    try { await api.reflectionsLog(reflection.id, reflText); setReflDone(true); } catch {}
  };

  const scrollToDaily = () => { if (dailyRef.current) dailyRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

  if (!hydrated) return <div className="flex items-center justify-center h-64"><span className="text-mist">Loading…</span></div>;

  const showNamePrompt = !name && !namePromptDismissed && !signedIn;

  return (
    <div className="space-y-6 anim-fade-up" data-testid="home-screen">
      {/* LUSHE MINDS wordmark */}
      <div className="text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-[3px] text-ink" data-testid="home-wordmark">LUSHE MINDS</h1>
        <p className="text-xs font-semibold text-mist mt-1" data-testid="home-slogan">Nurturing Minds, Strengthening Human Connections</p>
      </div>

      {/* Marquee */}
      <div className="overflow-hidden bg-lavender-wash/60 rounded-card py-2 border border-lavender-border/30" data-testid="marquee">
        <div className="anim-marquee whitespace-nowrap">
          <span className="inline-block text-xs font-bold text-mist tracking-wide px-4">{marqueeMsg} &nbsp;·&nbsp; {marqueeMsg} &nbsp;·&nbsp; {marqueeMsg} &nbsp;·&nbsp; {marqueeMsg}</span>
        </div>
      </div>

      {/* App description card */}
      <div className="bg-lavender-wash border border-lavender-border rounded-card p-5 shadow-sm" data-testid="home-app-description">
        <p className="text-[11px] font-extrabold tracking-wider mb-2">WHO ARE WE?</p>
        <p className="text-[13px] leading-relaxed opacity-85">A gentle, psychology-backed companion for parents. Understand your child&apos;s emotions, ease your own overwhelm, and grow together, one mindful moment at a time.</p>
      </div>

      {/* Name prompt for guests */}
      {showNamePrompt && (
        <div className="bg-lilac-wash border border-lilac-border rounded-card p-5 shadow-sm" data-testid="name-prompt">
          <p className="font-extrabold text-lg">What should we call you?</p>
          <p className="text-xs opacity-70 mt-1 mb-3">We&apos;ll personalise your check-ins. You can update this anytime.</p>
          <div className="flex gap-2">
            <input value={nameDraft} onChange={e => setNameDraft(e.target.value)} placeholder="Your name" data-testid="name-input" maxLength={40}
              className="flex-1 bg-white border border-lilac-border rounded-full px-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-lilac-deep"
              onKeyDown={e => e.key === 'Enter' && submitName()} />
            <button onClick={submitName} disabled={!nameDraft.trim()} data-testid="name-continue-btn"
              className="px-5 py-2.5 rounded-full bg-lilac-deep font-bold text-sm disabled:opacity-50">Continue</button>
          </div>
          <button onClick={() => setNamePromptDismissed(true)} data-testid="name-dismiss-btn" className="text-xs text-mist underline mt-2">Skip for now</button>
        </div>
      )}

      {/* ========== MOOD CARD ========== */}
      <section className="bg-apricot-wash border border-apricot-border rounded-card p-5 shadow-sm" data-testid="mood-tracker">
        {/* Greeting */}
        <div className="flex items-center gap-2 mb-1">
          {nameEditing ? (
            <div className="flex items-center gap-1.5">
              <input value={nameDraft} onChange={e => setNameDraft(e.target.value)} placeholder={name || 'Your name'} maxLength={40}
                data-testid="edit-name-input" autoFocus onKeyDown={e => e.key === 'Enter' && submitName()}
                className="bg-white border border-apricot-border rounded-full px-3 py-1 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-apricot-deep" />
              <button onClick={submitName} data-testid="edit-name-save" className="w-6 h-6 rounded-full bg-sage-base flex items-center justify-center"><Check className="w-3.5 h-3.5" /></button>
              <button onClick={() => { setNameEditing(false); setNameDraft(''); }} data-testid="edit-name-cancel" className="w-6 h-6 rounded-full bg-white border border-apricot-border flex items-center justify-center"><X className="w-3.5 h-3.5 text-mist" /></button>
            </div>
          ) : (
            <>
              <span className="text-xs font-semibold text-mist" data-testid="greeting-line">{greetingFor(name || user?.first_name || null)}</span>
              <button onClick={() => { setNameDraft(name || ''); setNameEditing(true); }} data-testid="edit-name-btn" className="opacity-60 hover:opacity-100"><Pencil className="w-3 h-3" /></button>
            </>
          )}
        </div>
        <h2 className="font-extrabold text-xl mb-1">How are you feeling today?</h2>
        <p className="text-[13px] opacity-70 mb-4">Take a moment to check in with yourself.</p>

        {/* Mood chips */}
        <div className="flex gap-2 flex-wrap mb-4" data-testid="mood-options">
          {MOODS.map(m => (
            <button key={m.key} onClick={() => setMood(m.key)} data-testid={`mood-option-${m.key}`}
              className={`flex flex-col items-center gap-1 px-3 py-2.5 rounded-2xl border transition-all hover:scale-105 min-w-[62px] ${mood === m.key ? 'bg-apricot-deep border-apricot-deep shadow-md scale-105' : 'bg-white border-apricot-border hover:bg-apricot-base'}`}>
              <span className="text-2xl leading-none">{m.emoji}</span>
              <span className="text-[11px] font-semibold">{m.label}</span>
            </button>
          ))}
        </div>

        {/* Mood note */}
        <textarea value={note} onChange={e => setNote(e.target.value)} data-testid="mood-note-input"
          placeholder="What's on your mind today? (optional)" rows={3}
          className="w-full bg-cream-base border border-apricot-border rounded-xl p-3 text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-apricot-deep/40 mb-3" />

        {/* Recommendations */}
        {mood && MOOD_RECS[mood] && (
          <div className="mb-3 transition-all" data-testid="mood-recommendations">
            <p className="font-bold text-sm mb-2" data-testid="mood-empathy-line">{MOOD_LINES[mood]}</p>
            <p className="text-[11px] font-semibold tracking-wider text-mist uppercase mb-2">Recommended for you</p>
            <div className="space-y-2">
              {MOOD_RECS[mood].map(r => (
                <button key={r.key} onClick={() => r.action === 'scrollToDaily' ? scrollToDaily() : navigate(r.route)} data-testid={`rec-btn-${mood}-${r.key}`}
                  className="w-full flex items-center gap-3 bg-apricot-base border border-apricot-border rounded-xl px-3.5 py-3 hover:brightness-95 transition-all text-left">
                  <span className="text-xl">{r.emoji}</span>
                  <span className="flex-1 font-bold text-sm">{r.label}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Save button */}
        <button onClick={saveMood} disabled={!mood || saving} data-testid="mood-save-btn"
          className={`w-full py-3.5 rounded-full border font-bold text-[15px] transition-all ${mood ? 'bg-apricot-deep border-apricot-deep hover:brightness-95' : 'bg-apricot-wash border-apricot-border opacity-60'} disabled:opacity-50`}>
          {saving ? 'Saving…' : moodSaved ? "Update today's check-in" : "Save today's check-in"}
        </button>

        {moodSaved && (
          <div className="flex items-center justify-center gap-1.5 mt-3 px-3 py-1.5 rounded-full bg-sage-base border border-sage-deep w-fit mx-auto" data-testid="mood-confirm">
            <Check className="w-3.5 h-3.5" />
            <span className="text-xs font-semibold">{"You've checked in today. Come back tomorrow 🌸"}</span>
          </div>
        )}
        <p className="text-center text-xs text-mist mt-3">Small daily check-ins build big self-awareness.</p>
      </section>

      {/* SOS Banner */}
      {sos.length > 0 && (
        <Link to="/parents/sos-scripts" data-testid="sos-banner" className="block bg-rose-wash border border-rose-border rounded-card p-4 hover:shadow-md transition-shadow">
          <p className="font-bold text-sm">🆘 Meltdown SOS Scripts</p>
          <p className="text-xs text-mist mt-1">Quick scripts for big emotions — tap for help now</p>
        </Link>
      )}

      {/* Daily Poll */}
      {poll && (
        <section className="bg-sky-wash border border-sky-border rounded-card p-5" data-testid="daily-poll">
          <h2 className="text-[11px] font-bold text-mist tracking-wider mb-2">📊 DAILY POLL</h2>
          <p className="font-bold text-sm mb-3">{poll.question}</p>
          <div className="space-y-2">
            {poll.options?.map(opt => (
              <button key={opt.key} onClick={() => votePoll(opt.key)} data-testid={`poll-opt-${opt.key}`}
                className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all ${pollVoted === opt.key ? 'bg-sky-deep border-sky-deep' : pollVoted ? 'bg-white/60 border-sky-border' : 'bg-white border-sky-border hover:bg-sky-base'}`}>
                {opt.text} {pollVoted && <span className="float-right text-mist text-xs">{opt.votes ?? 0}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 1-Minute Reflection */}
      {reflection && (
        <section className="bg-lilac-wash border border-lilac-border rounded-card p-5" data-testid="reflection">
          <h2 className="text-[11px] font-bold text-mist tracking-wider mb-2">✍️ 1-MINUTE REFLECTION</h2>
          <p className="font-bold text-sm mb-3">{reflection.prompt_text}</p>
          {reflDone ? (
            <p className="text-xs text-mist italic">✅ Reflection saved for today.</p>
          ) : (
            <div className="flex gap-2">
              <input value={reflText} onChange={e => setReflText(e.target.value)} data-testid="reflection-input" placeholder="Write your thoughts…" className="flex-1 border border-lilac-border rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-lilac-deep" />
              <button onClick={submitReflection} data-testid="reflection-submit" className="px-4 py-2 rounded-full bg-lilac-deep font-bold text-xs hover:bg-lilac-base transition-colors">Save</button>
            </div>
          )}
        </section>
      )}

      {/* Parents Corner Pills */}
      <section data-testid="parents-corner-pills">
        <h2 className="text-[11px] font-bold text-mist tracking-wider mb-3">🧸 LM PARENTS CORNER</h2>
        <div className="flex gap-2 flex-wrap">
          {PARENTS_PILLS.map(p => (
            <Link key={p.label} to={p.route} data-testid={`pc-pill-${p.label.toLowerCase().replace(/ /g, '-')}`}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-butter-base border border-butter-deep text-xs font-bold hover:bg-butter-deep transition-colors">
              <span>{p.emoji}</span>{p.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Trending Forum */}
      {trending.length > 0 && (
        <section data-testid="trending-forum">
          <h2 className="text-[11px] font-bold text-mist tracking-wider mb-3">🔥 TRENDING IN FORUM</h2>
          <div className="space-y-2">
            {trending.map(p => (
              <Link key={p.id} to={`/forum/${p.id}`} data-testid={`trending-${p.id}`}
                className="block bg-white border border-sky-border rounded-xl px-4 py-3 hover:shadow-sm transition-shadow">
                <p className="font-bold text-sm truncate">🌷 {p.title}</p>
                <p className="text-xs text-mist mt-1">{p.author_display} · {p.reply_count} replies · {timeAgo(p.created_at)}</p>
              </Link>
            ))}
          </div>
          <Link to="/forum" className="inline-block mt-3 text-xs font-bold text-mist hover:text-ink transition-colors">View all posts →</Link>
        </section>
      )}

      {/* Daily cards with reactions */}
      <div ref={dailyRef} className="space-y-4">
        <DailyBadge tone="mint" eyebrow="TODAY'S PARENTING INSIGHT" body={daily?.parenting_insight} itemType="parenting_insight" dateKey={dateKey} testId="daily-parenting" />
        <DailyBadge tone="lavender" eyebrow="TODAY'S MOTIVATION" body={daily?.motivation} itemType="motivation" dateKey={dateKey} testId="daily-motivation" />
        <DailyBadge tone="blush" eyebrow="TODAY'S AFFIRMATION" body={daily?.affirmation ? `🤍  ${daily.affirmation}` : undefined} itemType="affirmation" dateKey={dateKey} testId="daily-affirmation" />
      </div>
    </div>
  );
}
