import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function Scripts() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState(null);
  const [scripts, setScripts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api.scriptCategories().then(r => setCategories(r.categories || [])).catch(() => {}); }, []);
  useEffect(() => {
    if (!selected) return;
    setLoading(true);
    api.scripts(selected).then(r => setScripts(r.scripts || [])).catch(() => {}).finally(() => setLoading(false));
  }, [selected]);

  return (
    <div className="max-w-xl mx-auto anim-fade-up" data-testid="scripts-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-5">💬 "What to Say" Scripts</h1>
      <div className="flex gap-2 flex-wrap mb-5">
        {categories.map(c => (
          <button key={c} onClick={() => setSelected(c)} data-testid={`script-cat-${c}`}
            className={`px-3 py-1.5 rounded-full border text-xs font-bold ${selected === c ? 'bg-butter-deep border-butter-deep' : 'bg-white border-butter-border hover:bg-butter-wash'}`}>
            {c}
          </button>
        ))}
      </div>
      {loading ? <p className="text-mist text-sm">Loading…</p> : !selected ? <p className="text-mist text-sm italic">Choose a category above.</p> : scripts.length === 0 ? <p className="text-mist text-sm italic">No scripts in this category yet.</p> : (
        <div className="space-y-3">
          {scripts.map(s => (
            <div key={s.id} className="bg-butter-wash border border-butter-border rounded-xl p-4" data-testid={`script-${s.id}`}>
              <p className="font-bold text-sm mb-1">{s.situation || s.title}</p>
              <p className="text-sm text-ink/80 leading-relaxed whitespace-pre-wrap">{s.script || s.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
