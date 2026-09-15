import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Download, Check, Trash2, Loader2 } from 'lucide-react';
import { api, fullUrl } from '../api';
import { useAuth } from '../auth';
import { saveOffline, isOffline, removeOffline, getOfflineUrl } from '../lib/offlineStore';

export default function PlusPlayer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [item, setItem] = useState(null);
  const [streamUrl, setStreamUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const intervalRef = useRef(null);
  const blobUrlRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Check if we have offline version first
      const offlineAvail = await isOffline(id);
      if (!cancelled) setDownloaded(offlineAvail);

      try {
        const r = await api.lmPlusContentItem(id);
        const contentItem = r.item || r;
        if (!cancelled) setItem(contentItem);

        if (contentItem.is_premium && !r.has_access) {
          if (!cancelled) { setLocked(true); setLoading(false); }
          return;
        }

        // Try offline blob first, then network stream
        if (offlineAvail) {
          const url = await getOfflineUrl(id);
          if (!cancelled && url) {
            blobUrlRef.current = url;
            setStreamUrl(url);
            setLoading(false);
            return;
          }
        }

        try {
          const sr = await api.lmPlusStreamToken(id);
          if (!cancelled) setStreamUrl(sr.url || fullUrl(sr.file_url || contentItem.file_url));
        } catch { /* fallback: no stream */ }
      } catch { /* content fetch failed */ }

      if (!cancelled) setLoading(false);
    }

    load();

    return () => {
      cancelled = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, [id]);

  // Progress tracking
  const trackProgress = (val, total) => {
    if (!signedIn) return;
    api.lmPlusProgressSave(id, { progress_value: Math.round(val), progress_total: Math.round(total) }).catch(() => {});
  };

  const handleDownload = useCallback(async () => {
    if (!streamUrl || downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(streamUrl);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      await saveOffline(id, blob, {
        title: item?.title || '',
        content_type: item?.content_type || '',
        description: item?.description || '',
      });
      setDownloaded(true);
      // Notify backend (best-effort)
      api.lmPlusDownloadSave(id).catch(() => {});
    } catch (err) {
      console.error('Download failed:', err);
    } finally {
      setDownloading(false);
    }
  }, [streamUrl, downloading, id, item]);

  const handleRemoveDownload = useCallback(async () => {
    setRemoving(true);
    try {
      await removeOffline(id);
      setDownloaded(false);
    } catch { /* ignore */ }
    finally { setRemoving(false); }
  }, [id]);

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

  const canDownload = streamUrl && (item.content_type === 'video' || item.content_type === 'audio' || item.content_type === 'pdf');

  return (
    <div className="max-w-3xl mx-auto anim-fade-up" data-testid="plus-player-screen">
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm font-semibold text-mist hover:text-ink" data-testid="player-back">
          <ArrowLeft className="w-4 h-4" />Back
        </button>

        {/* Download controls */}
        {canDownload && (
          <div className="flex items-center gap-2">
            {downloaded ? (
              <>
                <span className="text-xs font-semibold text-sage-deep flex items-center gap-1" data-testid="player-downloaded-badge">
                  <Check className="w-3.5 h-3.5" /> Downloaded
                </span>
                <button onClick={handleRemoveDownload} disabled={removing} data-testid="player-remove-download"
                  className="p-1.5 rounded-full hover:bg-red-50 transition-colors text-mist hover:text-red-500"
                  title="Remove download">
                  {removing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </>
            ) : (
              <button onClick={handleDownload} disabled={downloading} data-testid="player-download-btn"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-lilac-base border border-lilac-deep text-xs font-bold hover:bg-lilac-wash transition-colors disabled:opacity-50">
                {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                {downloading ? 'Saving…' : 'Download'}
              </button>
            )}
          </div>
        )}
      </div>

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
