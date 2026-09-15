import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, fullUrl } from '../api';
import { useAuth } from '../auth';

export default function PlusPlayer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [item, setItem] = useState(null);
  const [streamUrl, setStreamUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const intervalRef = useRef(null);

  useEffect(() => {
    api.lmPlusContentItem(id).then(r => {
      setItem(r.item || r);
      if (r.item?.is_premium && !r.has_access) { setLocked(true); setLoading(false); return; }
      return api.lmPlusStreamToken(id).then(sr => setStreamUrl(sr.url || fullUrl(sr.file_url || r.item?.file_url))).catch(() => {});
    }).catch(() => {}).finally(() => setLoading(false));
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [id]);

  // Progress tracking
  const trackProgress = (val, total) => {
    if (!signedIn) return;
    api.lmPlusProgressSave(id, { progress_value: Math.round(val), progress_total: Math.round(total) }).catch(() => {});
  };

  if (loading) return <p className="text-mist text-center mt-12">Loading…</p>;
  if (!item) return <p className="text-red-600 text-center mt-12">Content not found</p>;

  if (locked) return (
    <div className="max-w-md mx-auto text-center anim-fade-up py-12" data-testid="plus-locked">
      <span className="text-5xl block mb-3">🔒</span>
      <h1 className="font-display text-xl font-bold mb-2">Premium Content</h1>
      <p className="text-sm text-mist mb-5">Subscribe to LM Plus to unlock this content.</p>
      <Link to="/subscription" className="px-6 py-2.5 rounded-full bg-lilac-deep font-bold text-sm hover:bg-lilac-base">Get LM Plus</Link>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto anim-fade-up" data-testid="plus-player-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-xl font-bold mb-4" data-testid="player-title">{item.title}</h1>

      {item.content_type === 'video' && streamUrl && (
        <video controls className="w-full rounded-card bg-black" data-testid="player-video"
          onTimeUpdate={e => { const v = e.target; if (Math.round(v.currentTime) % 8 === 0) trackProgress(v.currentTime, v.duration); }}>
          <source src={streamUrl} />
        </video>
      )}
      {item.content_type === 'audio' && streamUrl && (
        <div className="bg-lilac-wash border border-lilac-border rounded-card p-8 text-center">
          <span className="text-5xl block mb-4">🎧</span>
          <audio controls className="w-full" data-testid="player-audio"
            onTimeUpdate={e => { const v = e.target; if (Math.round(v.currentTime) % 8 === 0) trackProgress(v.currentTime, v.duration); }}>
            <source src={streamUrl} />
          </audio>
        </div>
      )}
      {item.content_type === 'pdf' && streamUrl && (
        <iframe src={`https://docs.google.com/viewer?url=${encodeURIComponent(streamUrl)}&embedded=true`} className="w-full h-[600px] rounded-card border" title="PDF" data-testid="player-pdf" />
      )}
      {item.content_type === 'text' && (
        <div className="bg-white border border-lilac-border/40 rounded-card p-6 prose prose-sm max-w-none leading-relaxed" data-testid="player-text"
          dangerouslySetInnerHTML={{ __html: (item.body || item.text_content || '').replace(/\n/g, '<br/>') }}
          onScroll={e => { const el = e.target; trackProgress(el.scrollTop, el.scrollHeight - el.clientHeight); }} />
      )}

      {item.description && <p className="text-sm text-mist mt-4">{item.description}</p>}
    </div>
  );
}
