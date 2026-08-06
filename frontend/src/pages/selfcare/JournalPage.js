import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, Pencil } from 'lucide-react';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function formatDateHeading(dateStr) {
  const t = todayLocal();
  if (dateStr === t) return 'Today';
  const y = new Date(Date.now() - 86400000);
  const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  if (dateStr === yesterday) return 'Yesterday';
  const [yy, mm, dd] = dateStr.split('-').map(Number);
  return new Date(yy, mm - 1, dd).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function getDeviceId() {
  let id = localStorage.getItem('lm_device_id');
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('lm_device_id', id);
  }
  return id;
}

export default function JournalPage() {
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
    (async () => {
      try {
        const remote = await api.listGratitude(deviceId);
        setHistory(remote);
        const todayEntry = remote.find((e) => e.client_local_date === dateKey);
        if (todayEntry) { setSavedText(todayEntry.text); setText(todayEntry.text); }
      } catch {}
      setLoading(false);
    })();
  }, [dateKey, deviceId]);

  const onSave = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await api.saveGratitude({ device_id: deviceId, text: trimmed, client_local_date: dateKey });
      const remote = await api.listGratitude(deviceId);
      setHistory(remote);
      setSavedText(trimmed);
      setEditing(false);
    } catch {}
    setSaving(false);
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

  const t = tones.butter;
  const showEditor = editing || savedText === null;

  return (
    <div className="min-h-screen" style={{ backgroundColor: t.wash }} data-testid="journal-screen">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/selfcare')} className="w-10 h-10 rounded-full border flex items-center justify-center hover:shadow-sm" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="journal-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>GRATITUDE JOURNAL</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>SMALL THINGS, NOTED</h1>
          </div>
        </div>

        {/* Today's card */}
        <div className="rounded-3xl border p-6 shadow-sm" style={{ backgroundColor: t.base, borderColor: t.border }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>TODAY</span>
            {savedText !== null && !editing && (
              <button onClick={() => setEditing(true)} className="flex items-center gap-1 text-xs font-sans font-semibold" style={{ color: colors.ink }} data-testid="journal-edit">
                <Pencil size={12} /> Edit
              </button>
            )}
          </div>

          {showEditor ? (
            <>
              <textarea
                data-testid="journal-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Today, I'm grateful for…"
                className="w-full p-4 rounded-2xl border text-sm font-serif resize-none min-h-[96px] focus:outline-none focus:ring-2"
                style={{ backgroundColor: '#FFFFFF', borderColor: '#F0DFB7', color: colors.ink }}
                autoFocus={editing}
              />
              <div className="flex justify-end gap-2 mt-3">
                {editing && savedText !== null && (
                  <button onClick={() => { setEditing(false); setText(savedText); }} className="px-4 py-2.5 rounded-full border text-sm font-sans font-semibold" style={{ borderColor: '#E4E1DA', color: colors.mist }} data-testid="journal-cancel">Cancel</button>
                )}
                <button
                  data-testid="journal-save"
                  onClick={onSave}
                  disabled={!text.trim() || saving}
                  className="px-5 py-2.5 rounded-full border text-sm font-serif font-bold disabled:opacity-50"
                  style={{ backgroundColor: t.deep, borderColor: t.deep, color: colors.ink }}
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </>
          ) : (
            <p className="font-serif font-semibold italic text-base" style={{ color: colors.ink }} data-testid="journal-saved-today">
              🤍  {savedText}
            </p>
          )}
        </div>

        {/* History */}
        <div className="mt-8">
          <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>YOUR NOTES</p>
          {loading ? (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: colors.mist }} />
            </div>
          ) : grouped.length === 0 ? (
            <p className="text-sm font-serif mt-4" style={{ color: colors.mist }}>No entries yet. Start with one small thing today.</p>
          ) : (
            grouped.map(([date, entries]) => (
              <div key={date} className="mt-4">
                <p className="font-serif font-bold text-sm mb-2" style={{ color: colors.ink }}>{formatDateHeading(date)}</p>
                {entries.map((e) => (
                  <div key={e.id} className="rounded-2xl border p-4 mb-2 bg-white" style={{ borderColor: t.border }} data-testid={`journal-entry-${e.id}`}>
                    <p className="text-sm font-serif" style={{ color: colors.ink }}>🤍  {e.text}</p>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
