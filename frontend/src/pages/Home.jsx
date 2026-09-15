import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, FORUM_CATEGORIES } from '../api';
import { useAuth, getDeviceId } from '../auth';

const MOODS = [
  { key: 'happy', emoji: '😊', label: 'Happy' },
  { key: 'calm', emoji: '😌', label: 'Calm' },
  { key: 'anxious', emoji: '😰', label: 'Anxious' },
  { key: 'sad', emoji: '😢', label: 'Sad' },
  { key: 'angry', emoji: '😠', label: 'Angry' },
  { key: 'tired', emoji: '😴', label: 'Tired' },
];

function timeAgo(iso) {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 60) return 'just now';
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

export default function Home() {
  const { user, signedIn, hydrated } = useAuth();
  const navigate = useNavigate();
  const [marqueeMsg, setMarqueeMsg] = useState('');
  const [todayMood, setTodayMood] = useState(null);
  const [moodWeek, setMoodWeek] = useState(null);
  const [poll, setPoll] = useState(null);
  const [pollVoted, setPollVoted] = useState(null);
  const [reflection, setReflection] = useState(null);
  const [reflText, setReflText] = useState('');
  const [reflDone, setReflDone] = useState(false);
  const [trending, setTrending] = useState([]);
  const [sos, setSos] = useState([]);
  const [greeting, setGreeting] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal] = useState('');

  useEffect(() => {
    if (!hydrated) return;
    const did = getDeviceId();
    const tz = new Date().getTimezoneOffset();
    const today = new Date().toISOString().slice(0, 10);
    api.dailyContent({ date: today, tz_offset_minutes: tz }).then(r => {
      setMarqueeMsg(r.daily_content?.marquee_text || 'Welcome to Lushe Minds 🌸');
    }).catch(() => {});
    api.moodWeekly(did).then(r => {
      setMoodWeek(r.days);
      const todayEntry = r.days?.find(d => d.date === today);
      if (todayEntry?.mood) setTodayMood(todayEntry.mood);
    }).catch(() => {});
    api.forumTrending(3).then(r => setTrending(r.posts || [])).catch(() => {});
    api.sosScripts().then(r => setSos(r.scripts || [])).catch(() => {});
    api.pollsToday().then(r => { if (r.poll) { setPoll(r.poll); setPollVoted(r.poll.user_vote || null); }}).catch(() => {});
    api.reflectionsToday().then(r => { if (r.prompt) setReflection(r.prompt); }).catch(() => {});
    if (signedIn) api.reflectionsLogToday().then(r => { if (r.entry) { setReflText(r.entry.text); setReflDone(true); }}).catch(() => {});
  }, [hydrated, signedIn]);

  useEffect(() => {
    const h = new Date().getHours();
    const g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    setGreeting(`${g}, ${user?.first_name || 'friend'}`);
    setNameVal(user?.first_name || '');
  }, [user]);

  const saveName = async () => {
    if (!nameVal.trim()) return;
    try { await api.patchMe({ first_name: nameVal.trim() }); setEditingName(false); } catch {}
  };

  const logMood = async (m) => {
    const did = getDeviceId();
    const today = new Date().toISOString().slice(0, 10);
    try {
      await api.saveMoodLog({ mood: m, date: today, device_id: did, tz_offset_minutes: new Date().getTimezoneOffset() });
      setTodayMood(m);
    } catch {}
  };

  const votePoll = async (key) => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    try { await api.pollsVote(poll.id, key); setPollVoted(key); } catch {}
  };

  const submitReflection = async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    if (!reflText.trim()) return;
    try { await api.reflectionsLog(reflection.id, reflText); setReflDone(true); } catch {}
  };

  if (!hydrated) return <div className="flex items-center justify-center h-64"><span className="text-mist">Loading…</span></div>;

  return (
    <div className="space-y-8 anim-fade-up" data-testid="home-screen">
      {/* Marquee */}
      <div className="overflow-hidden bg-lavender-wash/60 rounded-card py-2 border border-lavender-border/30" data-testid="marquee">
        <div className="anim-marquee whitespace-nowrap">
          <span className="inline-block text-xs font-bold text-mist tracking-wide px-4">{marqueeMsg} &nbsp;·&nbsp; {marqueeMsg} &nbsp;·&nbsp; {marqueeMsg} &nbsp;·&nbsp; {marqueeMsg}</span>
        </div>
      </div>

      {/* Greeting */}
      <div className="flex items-center gap-3" data-testid="greeting">
        {editingName ? (
          <div className="flex items-center gap-2">
            <input value={nameVal} onChange={e => setNameVal(e.target.value)} data-testid="edit-name-input" className="border border-butter-border rounded-xl px-3 py-1.5 text-sm font-bold bg-cream-wash focus:outline-none focus:ring-2 focus:ring-blush-deep" autoFocus onKeyDown={e => e.key === 'Enter' && saveName()} />
            <button onClick={saveName} data-testid="save-name-btn" className="text-xs font-bold px-3 py-1.5 rounded-full bg-mint-base border border-mint-deep">Save</button>
          </div>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold text-ink">{greeting} 🌸</h1>
            {signedIn && <button onClick={() => setEditingName(true)} data-testid="edit-name-btn" className="text-xs text-mist hover:text-ink">✏️</button>}
          </>
        )}
      </div>

      {/* SOS Banner */}
      {sos.length > 0 && (
        <Link to="/parents/sos-scripts" data-testid="sos-banner" className="block bg-rose-wash border border-rose-border rounded-card p-4 hover:shadow-md transition-shadow">
          <p className="font-bold text-sm text-ink">🆘 Meltdown SOS Scripts</p>
          <p className="text-xs text-mist mt-1">Quick scripts for big emotions — tap for help now</p>
        </Link>
      )}

      {/* Mood Tracker */}
      <section data-testid="mood-tracker">
        <h2 className="text-sm font-bold text-mist tracking-wider mb-3">HOW ARE YOU FEELING?</h2>
        <div className="flex gap-2 flex-wrap">
          {MOODS.map(m => (
            <button key={m.key} onClick={() => logMood(m.key)} data-testid={`mood-${m.key}`}
              className={`flex flex-col items-center gap-1 px-3 py-2.5 rounded-2xl border transition-all hover:scale-105 ${todayMood === m.key ? 'bg-butter-deep border-butter-deep shadow-md scale-105' : 'bg-white border-butter-border hover:bg-butter-wash'}`}>
              <span className="text-2xl">{m.emoji}</span>
              <span className="text-[10px] font-bold">{m.label}</span>
            </button>
          ))}
        </div>
        {moodWeek && (
          <div className="mt-3 flex gap-1 items-end" data-testid="mood-week">
            {moodWeek.map((d, i) => {
              const moodItem = MOODS.find(m => m.key === d.mood);
              return (
                <div key={i} className="flex flex-col items-center gap-0.5">
                  <span className="text-sm">{moodItem?.emoji || '·'}</span>
                  <span className="text-[9px] text-mist">{new Date(d.date).toLocaleDateString('en', { weekday: 'short' })}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Daily Poll */}
      {poll && (
        <section className="bg-sky-wash border border-sky-border rounded-card p-5" data-testid="daily-poll">
          <h2 className="text-sm font-bold text-mist tracking-wider mb-2">📊 DAILY POLL</h2>
          <p className="font-bold text-sm text-ink mb-3">{poll.question}</p>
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
          <h2 className="text-sm font-bold text-mist tracking-wider mb-2">✍️ 1-MINUTE REFLECTION</h2>
          <p className="font-bold text-sm text-ink mb-3">{reflection.prompt_text}</p>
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

      {/* Trending Forum */}
      {trending.length > 0 && (
        <section data-testid="trending-forum">
          <h2 className="text-sm font-bold text-mist tracking-wider mb-3">🔥 TRENDING IN FORUM</h2>
          <div className="space-y-2">
            {trending.map(p => (
              <Link key={p.id} to={`/forum/${p.id}`} data-testid={`trending-${p.id}`}
                className="block bg-white border border-sky-border rounded-xl px-4 py-3 hover:shadow-sm transition-shadow">
                <p className="font-bold text-sm text-ink truncate">🌷 {p.title}</p>
                <p className="text-xs text-mist mt-1">{p.author_display} · {p.reply_count} replies · {timeAgo(p.created_at)}</p>
              </Link>
            ))}
          </div>
          <Link to="/forum" className="inline-block mt-3 text-xs font-bold text-mist hover:text-ink transition-colors">View all posts →</Link>
        </section>
      )}
    </div>
  );
}
