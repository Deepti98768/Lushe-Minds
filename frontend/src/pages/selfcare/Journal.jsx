import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Loader2 } from 'lucide-react';
import { api } from '../../api';

const DEVICE_ID_KEY = 'lm_device_id';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatDateHeading = (dateStr) => {
  const t = todayLocal();
  if (dateStr === t) return 'Today';
  const y = new Date(Date.now() - 86400000);
  const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  if (dateStr === yesterday) return 'Yesterday';
  const [yy, mm, dd] = dateStr.split('-').map(Number);
  const d = new Date(yy, mm - 1, dd);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export default function Journal() {
  const navigate = useNavigate();
  const dateKey = useMemo(() => todayLocal(), []);
  const deviceId = useMemo(() => getDeviceId(), []);

  const [text, setText] = useState('');
  const [savedText, setSavedText] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load from localStorage cache first
    try {
      const raw = localStorage.getItem('gratitude_entries');
      if (raw) {
        const cached = JSON.parse(raw);
        setHistory(cached);
        const todayEntry = cached.find(e => e.client_local_date === dateKey);
        if (todayEntry) { setSavedText(todayEntry.text); setText(todayEntry.text); }
      }
    } catch { /* ignore */ }

    // Then refresh from backend
    api.listGratitude(deviceId).then(remote => {
      setHistory(remote);
      localStorage.setItem('gratitude_entries', JSON.stringify(remote));
      const todayEntry = remote.find(e => e.client_local_date === dateKey);
      if (todayEntry) { setSavedText(todayEntry.text); setText(todayEntry.text); }
    }).catch(() => {}).finally(() => setLoading(false));
  }, [dateKey, deviceId]);

  const onSave = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await api.saveGratitude({ device_id: deviceId, text: trimmed, client_local_date: dateKey });
      const remote = await api.listGratitude(deviceId);
      setHistory(remote);
      localStorage.setItem('gratitude_entries', JSON.stringify(remote));
      setSavedText(trimmed);
      setEditing(false);
    } catch { /* best-effort */ }
    finally { setSaving(false); }
  }, [text, deviceId, dateKey]);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const e of history) {
      const arr = map.get(e.client_local_date) ?? [];
      arr.push(e);
      map.set(e.client_local_date, arr);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [history]);

  const showEditor = editing || savedText === null;

  return (
    <div className="anim-fade-up" data-testid="journal-screen">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <button onClick={() => navigate(-1)} data-testid="journal-back"
          className="w-10 h-10 rounded-full bg-butter-base border border-butter-deep flex items-center justify-center hover:bg-butter-wash transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <p className="text-[11px] font-bold tracking-widest text-mist">GRATITUDE JOURNAL</p>
          <h1 className="font-display text-xl font-extrabold tracking-wide">SMALL THINGS, NOTED</h1>
        </div>
      </div>

      {/* Today's editor / view */}
      <div className="bg-butter-base border border-butter-deep rounded-2xl p-5 shadow-sm" data-testid="journal-today-card">
        <div className="flex justify-between items-center mb-3">
          <span className="text-[11px] font-bold tracking-widest text-mist">TODAY</span>
          {savedText !== null && !editing && (
            <button onClick={() => setEditing(true)} data-testid="journal-edit"
              className="flex items-center gap-1 text-xs font-semibold hover:opacity-70 transition-opacity">
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          )}
        </div>

        {showEditor ? (
          <>
            <textarea
              data-testid="journal-input"
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Today, I'm grateful for…"
              className="w-full min-h-[96px] bg-white rounded-xl border border-[#F0DFB7] p-3 text-[15px] leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-butter-deep/40"
              autoFocus={editing}
            />
            <div className="flex justify-end gap-2 mt-3">
              {editing && savedText !== null && (
                <button onClick={() => { setEditing(false); setText(savedText); }} data-testid="journal-cancel"
                  className="px-4 py-2.5 rounded-full border border-[#E4E1DA] bg-white text-sm font-semibold text-mist hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
              )}
              <button onClick={onSave} disabled={!text.trim() || saving} data-testid="journal-save"
                className="px-5 py-2.5 rounded-full bg-butter-deep border border-butter-deep text-sm font-bold min-w-[100px] disabled:opacity-50 hover:brightness-95 transition-all">
                {saving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Save'}
              </button>
            </div>
          </>
        ) : (
          <p className="font-semibold italic text-base leading-relaxed" data-testid="journal-saved-today">
            🤍  {savedText}
          </p>
        )}
      </div>

      {/* History */}
      <div className="mt-8">
        <p className="text-[11px] font-bold tracking-widest text-mist">YOUR NOTES</p>
        {loading ? (
          <div className="flex justify-center mt-4"><Loader2 className="w-5 h-5 animate-spin text-mist" /></div>
        ) : grouped.length === 0 ? (
          <p className="text-sm text-mist mt-3">No entries yet. Start with one small thing today.</p>
        ) : (
          grouped.map(([date, entries]) => (
            <div key={date} className="mt-4">
              <p className="font-bold text-[13px] mb-2">{formatDateHeading(date)}</p>
              {entries.map(e => (
                <div key={e.id} data-testid={`journal-entry-${e.id}`}
                  className="bg-white rounded-xl border border-butter-deep/30 p-3 mb-2">
                  <p className="text-sm leading-relaxed">🤍  {e.text}</p>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
