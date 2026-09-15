import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Edit, Trash2 } from 'lucide-react';
import { api, FORUM_CATEGORIES } from '../api';
import { useAuth } from '../auth';

function timeAgo(iso) { const d=(Date.now()-new Date(iso).getTime())/1000; if(d<60)return 'just now';if(d<3600)return `${Math.floor(d/60)}m ago`;if(d<86400)return `${Math.floor(d/3600)}h ago`;return `${Math.floor(d/86400)}d ago`; }

export default function PostDetail() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { user, signedIn, isAdmin } = useAuth();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [replyBody, setReplyBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [editingReply, setEditingReply] = useState(null);

  const load = useCallback(() => {
    api.forumGet(postId).then(r => setPost(r)).catch(() => {}).finally(() => setLoading(false));
  }, [postId]);
  useEffect(() => { load(); }, [load]);

  const submitReply = async () => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    if (!replyBody.trim()) return;
    setSubmitting(true);
    try { await api.forumCreateReply(postId, { body: replyBody.trim() }); setReplyBody(''); load(); } catch {} finally { setSubmitting(false); }
  };

  const saveEditPost = async (body) => {
    try { await api.forumEditPost(postId, { body }); setEditingPost(null); load(); } catch {}
  };
  const saveEditReply = async (rid, body) => {
    try { await api.forumEditReply(rid, { body }); setEditingReply(null); load(); } catch {}
  };
  const deletePost = async () => { if (confirm('Delete this post?')) { try { await api.forumDeletePost(postId); navigate('/forum'); } catch {} } };
  const deleteReply = async (rid) => { if (confirm('Delete reply?')) { try { await api.forumDeleteReply(rid); load(); } catch {} } };

  const canEditPost = post && (post.post?.author_id === user?.id || isAdmin);

  if (loading) return <p className="text-mist text-center mt-12">Loading…</p>;
  if (!post) return <p className="text-red-600 text-center mt-12">Post not found</p>;
  const p = post.post;
  const replies = post.replies || [];

  return (
    <div className="max-w-2xl mx-auto anim-fade-up" data-testid="post-detail-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink" data-testid="post-detail-back"><ArrowLeft className="w-4 h-4" />Back</button>

      <div className="bg-white border border-sky-border rounded-card p-5 shadow-sm">
        <div className="flex items-center gap-2 text-xs mb-2 flex-wrap">
          <span className="font-bold">{p.is_anonymous ? '🎭 ' : ''}{p.author_display}</span>
          {p.is_expert && <span className="px-1.5 py-0.5 rounded bg-yellow-100 border border-yellow-300 font-extrabold text-[9px]">✨ EXPERT</span>}
          <span className="ml-auto text-mist">{timeAgo(p.created_at)}</span>
        </div>
        <h1 className="font-display text-xl font-bold mb-2" data-testid="post-title">🌷 {p.title}</h1>
        {editingPost !== null ? (
          <div className="space-y-2">
            <textarea value={editingPost} onChange={e => setEditingPost(e.target.value)} className="w-full border border-sky-border rounded-xl px-3 py-2 text-sm bg-cream-wash" rows={4} />
            <div className="flex gap-2"><button onClick={() => saveEditPost(editingPost)} className="px-3 py-1 rounded-full bg-sky-deep text-xs font-bold">Save</button><button onClick={() => setEditingPost(null)} className="text-xs text-mist">Cancel</button></div>
          </div>
        ) : (
          <p className="text-sm text-ink/80 leading-relaxed whitespace-pre-wrap" data-testid="post-body">{p.body}</p>
        )}
        {p.edited_at && <p className="text-[10px] text-mist italic mt-2">edited {timeAgo(p.edited_at)}</p>}
        {canEditPost && editingPost === null && (
          <div className="flex gap-2 mt-3">
            <button onClick={() => setEditingPost(p.body)} data-testid="edit-post-btn" className="flex items-center gap-1 px-2 py-1 rounded-full border border-sky-border text-xs font-bold hover:bg-sky-wash"><Edit className="w-3 h-3" />Edit</button>
            <button onClick={deletePost} data-testid="delete-post-btn" className="flex items-center gap-1 px-2 py-1 rounded-full border border-rose-border text-xs font-bold hover:bg-rose-wash text-rose-deep"><Trash2 className="w-3 h-3" />Delete</button>
          </div>
        )}
      </div>

      {/* Replies */}
      <h2 className="font-bold text-sm text-mist tracking-wider mt-6 mb-3">REPLIES ({replies.length})</h2>
      <div className="space-y-3">
        {replies.map(r => {
          const canEdit = r.author_id === user?.id || isAdmin;
          return (
            <div key={r.id} className="bg-white/80 border border-lavender-border/40 rounded-xl p-4" data-testid={`reply-${r.id}`}>
              <div className="flex items-center gap-2 text-xs mb-1">
                <span className="font-bold">{r.author_display}</span>
                {r.is_expert && <span className="text-[9px] font-extrabold text-yellow-800 bg-yellow-100 px-1 rounded">✨</span>}
                <span className="ml-auto text-mist">{timeAgo(r.created_at)}</span>
              </div>
              {editingReply === r.id ? (
                <div className="space-y-2">
                  <textarea defaultValue={r.body} id={`edit-reply-${r.id}`} className="w-full border border-sky-border rounded-xl px-3 py-2 text-sm bg-cream-wash" rows={3} />
                  <div className="flex gap-2"><button onClick={() => saveEditReply(r.id, document.getElementById(`edit-reply-${r.id}`).value)} className="px-3 py-1 rounded-full bg-sky-deep text-xs font-bold">Save</button><button onClick={() => setEditingReply(null)} className="text-xs text-mist">Cancel</button></div>
                </div>
              ) : (
                <p className="text-sm text-ink/80 whitespace-pre-wrap">{r.body}</p>
              )}
              {r.edited_at && <p className="text-[10px] text-mist italic mt-1">edited {timeAgo(r.edited_at)}</p>}
              {canEdit && editingReply !== r.id && (
                <div className="flex gap-2 mt-2">
                  <button onClick={() => setEditingReply(r.id)} className="text-xs font-bold text-mist hover:text-ink"><Edit className="w-3 h-3 inline" /> Edit</button>
                  <button onClick={() => deleteReply(r.id)} className="text-xs font-bold text-rose-deep hover:text-red-700"><Trash2 className="w-3 h-3 inline" /> Delete</button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Reply composer */}
      <div className="mt-4 flex gap-2" data-testid="reply-composer">
        <input value={replyBody} onChange={e => setReplyBody(e.target.value)} placeholder="Write a reply…" data-testid="reply-input"
          className="flex-1 bg-white border border-sky-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-deep"
          onKeyDown={e => e.key === 'Enter' && submitReply()} />
        <button onClick={submitReply} disabled={submitting || !replyBody.trim()} data-testid="reply-submit"
          className="px-5 py-2.5 rounded-full bg-sky-deep font-bold text-xs disabled:opacity-50 hover:bg-sky-base transition-colors">
          {submitting ? '…' : 'Reply'}
        </button>
      </div>
    </div>
  );
}
