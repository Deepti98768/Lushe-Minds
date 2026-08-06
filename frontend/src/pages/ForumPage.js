import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors, CATEGORY_TONE, FORUM_CATEGORIES } from '@/lib/theme';
import { Filter, MessageCircle, CornerDownRight } from 'lucide-react';

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  const days = Math.floor(diff / 86400);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function categoryLabel(cat) {
  return FORUM_CATEGORIES.find((c) => c.key === cat)?.label ?? 'General';
}

export default function ForumPage() {
  const navigate = useNavigate();
  const { user, signedIn } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [category, setCategory] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);

  // Composer state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [postCat, setPostCat] = useState('parenting');
  const [parentName, setParentName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!parentName && user) {
      setParentName([user.first_name, user.last_name].filter(Boolean).join(' ').trim());
    }
  }, [parentName, user]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.forumList(category || undefined, 'recent');
      setPosts(r.posts);
      setError(null);
    } catch (e) {
      setError(e?.message ?? 'Could not load forum posts.');
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => { load(); }, [load]);

  const submitPost = useCallback(async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    try {
      const age = childAge ? parseInt(childAge, 10) : null;
      await api.forumCreatePost({
        title: title.trim(),
        body: body.trim(),
        category: postCat,
        is_anonymous: isAnonymous,
        child_age: age && !Number.isNaN(age) ? age : null,
        parent_name_override: parentName.trim() || null,
      });
      setTitle(''); setBody(''); setChildAge(''); setIsAnonymous(false);
      await load();
    } catch (e) {
      setError(e?.message ?? 'Could not post.');
    } finally {
      setSubmitting(false);
    }
  }, [body, childAge, isAnonymous, load, parentName, postCat, navigate, signedIn, title]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.sky.wash }} data-testid="forum-list-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h1 className="font-serif font-bold text-2xl tracking-widest" style={{ color: colors.ink }} data-testid="forum-title">
            LM FORUM
          </h1>
          <div className="relative">
            <button
              data-testid="forum-filter"
              onClick={() => setFilterOpen(!filterOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold font-sans transition-all hover:shadow-sm"
              style={{ backgroundColor: '#FFFFFF', borderColor: tones.sky.deep, color: colors.ink }}
            >
              <Filter size={14} /> {category ? categoryLabel(category) : 'All'}
            </button>
            {filterOpen && (
              <div className="absolute right-0 top-full mt-1 bg-white rounded-2xl border shadow-lg p-2 z-50 min-w-[180px]" style={{ borderColor: tones.sky.border }}>
                <button
                  data-testid="filter-all"
                  onClick={() => { setCategory(null); setFilterOpen(false); }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm font-sans font-semibold transition-colors ${!category ? 'bg-sky-50' : 'hover:bg-gray-50'}`}
                  style={{ color: colors.ink }}
                >
                  All categories
                </button>
                {FORUM_CATEGORIES.map((c) => (
                  <button
                    key={c.key}
                    data-testid={`filter-${c.key}`}
                    onClick={() => { setCategory(c.key); setFilterOpen(false); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-sans font-semibold transition-colors ${category === c.key ? '' : 'hover:bg-gray-50'}`}
                    style={{
                      color: colors.ink,
                      backgroundColor: category === c.key ? tones.sky.wash : undefined,
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div
          className="rounded-3xl border p-4 mb-4 shadow-sm"
          style={{ backgroundColor: '#FFFFFF', borderColor: tones.sky.border }}
          data-testid="forum-composer"
        >
          <input
            data-testid="composer-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            maxLength={200}
            className="w-full px-3 py-2 rounded-xl border text-sm font-serif font-bold focus:outline-none focus:ring-2"
            style={{ backgroundColor: tones.cream.wash, borderColor: tones.sky.border, color: colors.ink }}
          />
          <textarea
            data-testid="composer-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Ask your question here… (emoji works too 🧡)"
            className="w-full mt-2 px-3 py-2 rounded-xl border text-sm font-serif resize-none min-h-[60px] focus:outline-none focus:ring-2"
            style={{ backgroundColor: tones.cream.wash, borderColor: tones.sky.border, color: colors.ink }}
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {FORUM_CATEGORIES.map((c) => {
              const active = postCat === c.key;
              const t = tones[CATEGORY_TONE[c.key] || 'cream'];
              return (
                <button
                  key={c.key}
                  data-testid={`composer-cat-${c.key}`}
                  onClick={() => setPostCat(c.key)}
                  className="px-2.5 py-1 rounded-full border text-xs font-sans font-bold transition-all"
                  style={{
                    backgroundColor: active ? t.deep : '#FFFFFF',
                    borderColor: active ? t.deep : t.border,
                    color: colors.ink,
                  }}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 mt-2">
            <input
              data-testid="composer-name"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder="Parent name"
              disabled={isAnonymous}
              className="flex-[2] px-3 py-1.5 rounded-xl border text-xs font-sans focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: tones.sky.border, color: colors.ink }}
            />
            <input
              data-testid="composer-age"
              value={childAge}
              onChange={(e) => setChildAge(e.target.value)}
              placeholder="Child age"
              maxLength={2}
              className="flex-1 px-3 py-1.5 rounded-xl border text-xs font-sans focus:outline-none focus:ring-2"
              style={{ backgroundColor: tones.cream.wash, borderColor: tones.sky.border, color: colors.ink }}
            />
          </div>
          <div className="flex items-center justify-between mt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-xs font-sans font-semibold" style={{ color: colors.ink }}>Post anonymously 🔒</span>
              <input
                type="checkbox"
                data-testid="composer-anon"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 rounded accent-sky-300"
              />
            </label>
            <button
              data-testid="composer-post"
              onClick={submitPost}
              disabled={submitting || !title.trim() || !body.trim()}
              className="px-4 py-1.5 rounded-full border text-xs font-bold font-sans transition-all disabled:opacity-50"
              style={{ backgroundColor: tones.sky.deep, borderColor: tones.sky.deep, color: '#1E3D5B' }}
            >
              {submitting ? 'Posting…' : 'Post'}
            </button>
          </div>
        </div>

        {/* Posts */}
        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
          </div>
        ) : error ? (
          <p className="text-sm font-sans font-semibold mt-4" style={{ color: '#B04747' }}>{error}</p>
        ) : posts.length === 0 ? (
          <div className="text-center py-10">
            <span className="text-4xl">💬</span>
            <p className="font-serif font-bold text-sm mt-2" style={{ color: colors.ink }}>No posts yet.</p>
            <p className="font-sans text-xs mt-1" style={{ color: colors.mist }}>Be the first to share.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} onClick={() => navigate(`/forum/${encodeURIComponent(p.id)}`)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PostCard({ post, onClick }) {
  const t = tones[CATEGORY_TONE[post.category] || 'cream'];
  return (
    <motion.button
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      data-testid={`post-${post.id}`}
      onClick={onClick}
      className="w-full rounded-2xl border p-4 shadow-sm text-left transition-all hover:shadow-md focus:outline-none focus:ring-2"
      style={{ backgroundColor: '#FFFFFF', borderColor: t.border }}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-sans font-bold text-xs" style={{ color: colors.ink }}>
          {post.is_anonymous ? '🎭 ' : ''}{post.author_display}
        </span>
        {post.is_expert && (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-sans border" style={{ backgroundColor: '#F7E4A6', borderColor: '#E6C879', color: '#6B4E00' }}>
            ✨ EXPERT
          </span>
        )}
        {!post.is_expert && post.is_lm_plus && (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-sans border" style={{ backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep, color: '#4B3D6B' }}>
            LM+
          </span>
        )}
        {post.is_anonymous && post.child_age != null && (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-sans border" style={{ backgroundColor: tones.sky.wash, borderColor: tones.sky.border, color: colors.ink }}>
            child · {post.child_age}y
          </span>
        )}
        <span className="text-xs font-sans ml-auto" style={{ color: colors.mist }}>{timeAgo(post.created_at)}</span>
      </div>

      <span
        className="inline-block mt-1 px-2 py-0.5 rounded-full border text-[10px] font-serif font-bold tracking-wide"
        style={{ backgroundColor: t.base, borderColor: t.deep, color: colors.ink }}
      >
        {categoryLabel(post.category)}
      </span>

      <h3 className="font-serif font-bold text-sm mt-1.5 line-clamp-2" style={{ color: colors.ink }}>{post.title}</h3>
      <p className="text-xs font-serif opacity-75 mt-0.5 line-clamp-2" style={{ color: colors.ink }}>{post.body}</p>

      <div className="flex items-center mt-2">
        <div className="flex items-center gap-1">
          <MessageCircle size={12} style={{ color: colors.mist }} />
          <span className="text-xs font-sans font-bold" style={{ color: colors.mist }}>{post.reply_count}</span>
        </div>
        <div className="flex-1" />
        <span
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-serif font-bold"
          style={{ borderColor: tones.sky.border, backgroundColor: tones.sky.wash, color: colors.ink }}
        >
          <CornerDownRight size={12} /> Reply
        </span>
      </div>
    </motion.button>
  );
}
