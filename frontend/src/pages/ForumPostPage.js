import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tones, colors, CATEGORY_TONE, FORUM_CATEGORIES } from '@/lib/theme';
import { ArrowLeft, MessageCircle } from 'lucide-react';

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

export default function ForumPostPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [post, setPost] = useState(null);
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [replyBody, setReplyBody] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.forumGet(postId);
      setPost(r.post);
      setReplies(r.replies);
    } catch (e) {
      setError(e?.message ?? 'Could not load post.');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => { load(); }, [load]);

  const submitReply = useCallback(async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    if (!replyBody.trim()) return;
    setSubmitting(true);
    try {
      await api.forumCreateReply(postId, { body: replyBody.trim(), is_anonymous: isAnonymous });
      setReplyBody('');
      setIsAnonymous(false);
      await load();
    } catch (e) {
      setError(e?.message ?? 'Could not reply.');
    } finally {
      setSubmitting(false);
    }
  }, [replyBody, isAnonymous, postId, load, signedIn, navigate]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: tones.sky.wash }}>
      <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
    </div>
  );

  if (error || !post) return (
    <div className="min-h-screen px-4 py-8" style={{ backgroundColor: tones.sky.wash }}>
      <div className="max-w-2xl mx-auto">
        <button onClick={() => navigate('/forum')} className="flex items-center gap-2 text-sm font-sans font-semibold mb-4" style={{ color: colors.ink }}>
          <ArrowLeft size={16} /> Back to Forum
        </button>
        <p className="text-sm font-sans" style={{ color: '#B04747' }}>{error || 'Post not found.'}</p>
      </div>
    </div>
  );

  const t = tones[CATEGORY_TONE[post.category] || 'cream'];

  return (
    <div className="min-h-screen" style={{ backgroundColor: tones.sky.wash }} data-testid="forum-post-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button onClick={() => navigate('/forum')} className="flex items-center gap-2 text-sm font-sans font-semibold mb-4 hover:underline" style={{ color: colors.ink }} data-testid="post-back">
          <ArrowLeft size={16} /> Back to Forum
        </button>

        {/* Post */}
        <div className="rounded-3xl border p-6 shadow-sm mb-6" style={{ backgroundColor: '#FFFFFF', borderColor: t.border }} data-testid={`post-${post.id}`}>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-sans font-bold text-sm" style={{ color: colors.ink }}>
              {post.is_anonymous ? '🎭 ' : ''}{post.author_display}
            </span>
            {post.is_expert && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-sans border" style={{ backgroundColor: '#F7E4A6', borderColor: '#E6C879', color: '#6B4E00' }}>✨ EXPERT</span>
            )}
            {!post.is_expert && post.is_lm_plus && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-sans border" style={{ backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep, color: '#4B3D6B' }}>LM+</span>
            )}
            <span className="text-xs font-sans ml-auto" style={{ color: colors.mist }}>{timeAgo(post.created_at)}</span>
          </div>
          <span className="inline-block mt-2 px-2 py-0.5 rounded-full border text-[10px] font-serif font-bold" style={{ backgroundColor: t.base, borderColor: t.deep, color: colors.ink }}>
            {categoryLabel(post.category)}
          </span>
          <h2 className="font-serif font-bold text-xl mt-3" style={{ color: colors.ink }}>{post.title}</h2>
          <p className="text-sm font-serif mt-2 leading-relaxed" style={{ color: colors.ink }}>{post.body}</p>
          <div className="flex items-center gap-1 mt-3">
            <MessageCircle size={14} style={{ color: colors.mist }} />
            <span className="text-xs font-sans font-bold" style={{ color: colors.mist }}>{replies.length} replies</span>
          </div>
        </div>

        {/* Reply composer */}
        <div className="rounded-2xl border p-4 mb-4" style={{ backgroundColor: '#FFFFFF', borderColor: tones.sky.border }} data-testid="reply-composer">
          <textarea
            data-testid="reply-body"
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            placeholder="Write a reply..."
            className="w-full px-3 py-2 rounded-xl border text-sm font-serif resize-none min-h-[60px] focus:outline-none focus:ring-2"
            style={{ backgroundColor: tones.cream.wash, borderColor: tones.sky.border, color: colors.ink }}
          />
          <div className="flex items-center justify-between mt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-xs font-sans font-semibold" style={{ color: colors.ink }}>Anonymous 🔒</span>
              <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} className="w-4 h-4 rounded" data-testid="reply-anon" />
            </label>
            <button
              data-testid="reply-submit"
              onClick={submitReply}
              disabled={submitting || !replyBody.trim()}
              className="px-4 py-1.5 rounded-full border text-xs font-bold font-sans disabled:opacity-50"
              style={{ backgroundColor: tones.sky.deep, borderColor: tones.sky.deep, color: '#1E3D5B' }}
            >
              {submitting ? 'Replying…' : 'Reply'}
            </button>
          </div>
        </div>

        {/* Replies */}
        <div className="flex flex-col gap-3">
          {replies.map((r) => (
            <div key={r.id} className="rounded-2xl border p-4" style={{ backgroundColor: '#FFFFFF', borderColor: tones.sky.border }} data-testid={`reply-${r.id}`}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-sans font-bold text-xs" style={{ color: colors.ink }}>
                  {r.is_anonymous ? '🎭 ' : ''}{r.author_display}
                </span>
                {r.is_expert && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-sans border" style={{ backgroundColor: '#F7E4A6', borderColor: '#E6C879', color: '#6B4E00' }}>✨ EXPERT</span>
                )}
                {!r.is_expert && r.is_lm_plus && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-sans border" style={{ backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep, color: '#4B3D6B' }}>LM+</span>
                )}
                <span className="text-xs font-sans ml-auto" style={{ color: colors.mist }}>{timeAgo(r.created_at)}</span>
              </div>
              <p className="text-sm font-serif mt-2 leading-relaxed" style={{ color: colors.ink }}>{r.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
