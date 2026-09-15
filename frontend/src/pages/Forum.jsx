import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, FORUM_CATEGORIES } from '../api';
import { useAuth } from '../auth';

const TONE = { parenting: 'lavender', self_care: 'mint', relationships: 'butter', kids_behavior: 'sky', general: 'cream' };
function catLabel(c) { return FORUM_CATEGORIES.find(x => x.key === c)?.label || 'General'; }
function timeAgo(iso) { const d=(Date.now()-new Date(iso).getTime())/1000; if(d<60)return 'just now';if(d<3600)return `${Math.floor(d/60)}m ago`;if(d<86400)return `${Math.floor(d/3600)}h ago`;return `${Math.floor(d/86400)}d ago`; }

export default function Forum() {
  const navigate = useNavigate();
  const { user, signedIn } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [postCat, setPostCat] = useState('parenting');
  const [parentName, setParentName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [isAnon, setIsAnon] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api.forumList(category, 'recent').then(r => setPosts(r.posts || [])).catch(() => {}).finally(() => setLoading(false));
  }, [category]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (user && !parentName) setParentName([user.first_name, user.last_name].filter(Boolean).join(' ')); }, [user, parentName]);

  const submitPost = async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    try {
      const age = childAge ? parseInt(childAge) : null;
      await api.forumCreatePost({ title: title.trim(), body: body.trim(), category: postCat, is_anonymous: isAnon, child_age: age && !isNaN(age) ? age : null, parent_name_override: parentName.trim() || null });
      setTitle(''); setBody(''); setChildAge(''); setIsAnon(false);
      load();
    } catch {} finally { setSubmitting(false); }
  };

  return (
    <div className="anim-fade-up" data-testid="forum-list-screen">
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-2xl font-bold tracking-wider" data-testid="forum-title">LM FORUM</h1>
        <div className="relative">
          <select value={category || ''} onChange={e => setCategory(e.target.value || null)} data-testid="forum-filter"
            className="appearance-none text-xs font-bold border border-sky-deep bg-white rounded-full px-3 py-1.5 pr-6 cursor-pointer">
            <option value="">All</option>
            {FORUM_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </div>
      </div>

      {/* Composer */}
      <div className="bg-white border border-sky-border rounded-card p-4 shadow-sm mb-4 space-y-3" data-testid="forum-composer">
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" data-testid="composer-title" maxLength={200}
          className="w-full bg-cream-wash border border-sky-border rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sky-deep" />
        <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Ask your question here… (emoji works too 🧡)" data-testid="composer-body" rows={3}
          className="w-full bg-cream-wash border border-sky-border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-deep resize-none" />
        <div className="flex gap-1.5 flex-wrap">
          {FORUM_CATEGORIES.map(c => (
            <button key={c.key} onClick={() => setPostCat(c.key)} data-testid={`composer-cat-${c.key}`}
              className={`px-3 py-1 rounded-full border text-[11px] font-bold transition-colors ${postCat === c.key ? `bg-${TONE[c.key]}-deep border-${TONE[c.key]}-deep` : 'bg-white border-cream-border hover:bg-cream-wash'}`}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={parentName} onChange={e => setParentName(e.target.value)} placeholder="Parent name" data-testid="composer-name" disabled={isAnon}
            className="flex-[2] bg-cream-wash border border-sky-border rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-deep" />
          <input value={childAge} onChange={e => setChildAge(e.target.value)} placeholder="Child age" data-testid="composer-age" maxLength={2}
            className="flex-1 bg-cream-wash border border-sky-border rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-deep" />
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            Post anonymously 🔒
            <input type="checkbox" checked={isAnon} onChange={e => setIsAnon(e.target.checked)} data-testid="composer-anon" className="accent-sky-deep" />
          </label>
          <button onClick={submitPost} disabled={submitting || !title.trim() || !body.trim()} data-testid="composer-post"
            className="px-4 py-1.5 rounded-full bg-sky-deep border border-sky-deep text-xs font-extrabold disabled:opacity-50 hover:bg-sky-base transition-colors">
            {submitting ? 'Posting…' : 'Post'}
          </button>
        </div>
      </div>

      {loading ? <p className="text-mist text-center mt-6">Loading…</p> : posts.length === 0 ? (
        <div className="text-center mt-12"><span className="text-4xl">💬</span><p className="font-bold mt-2">No posts yet.</p><p className="text-mist text-xs">Be the first to share.</p></div>
      ) : (
        <div className="space-y-3">
          {posts.map(p => (
            <Link key={p.id} to={`/forum/${p.id}`} data-testid={`post-${p.id}`}
              className="block bg-white border border-sky-border/60 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center gap-2 flex-wrap text-xs mb-1">
                <span className="font-bold">{p.is_anonymous ? '🎭 ' : ''}{p.author_display}</span>
                {p.is_expert && <span className="px-1.5 py-0.5 rounded bg-yellow-100 border border-yellow-300 font-extrabold text-[9px] text-yellow-800">✨ EXPERT</span>}
                {p.is_lm_plus && <span className="px-1.5 py-0.5 rounded bg-lilac-base border border-lilac-deep font-extrabold text-[9px] text-purple-800">LM+</span>}
                <span className="ml-auto text-mist">{timeAgo(p.created_at)}</span>
              </div>
              <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold bg-${TONE[p.category]}-base border-${TONE[p.category]}-deep mb-1`}>{catLabel(p.category)}</span>
              <p className="font-extrabold text-sm truncate">🌷 {p.title}</p>
              <p className="text-xs text-ink/75 truncate mt-0.5">{p.body}</p>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-xs text-mist">💬 {p.reply_count}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
