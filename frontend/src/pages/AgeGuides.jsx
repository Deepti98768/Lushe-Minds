import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function AgeGuides() {
  const navigate = useNavigate();
  const [brackets, setBrackets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api.ageGuideBrackets().then(r => setBrackets(r.brackets || [])).catch(() => {}); }, []);

  useEffect(() => {
    if (!selected) return;
    setLoading(true);
    api.ageGuides(selected).then(r => setGuides(r.guides || [])).catch(() => {}).finally(() => setLoading(false));
  }, [selected]);

  return (
    <div className="max-w-xl mx-auto anim-fade-up" data-testid="age-guides-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-5">🧩 Age-Based Guides</h1>

      <div className="flex gap-2 flex-wrap mb-5">
        {brackets.map(b => (
          <button key={b} onClick={() => setSelected(b)} data-testid={`bracket-${b}`}
            className={`px-3 py-1.5 rounded-full border text-xs font-bold transition-colors ${selected === b ? 'bg-sky-deep border-sky-deep' : 'bg-white border-sky-border hover:bg-sky-wash'}`}>
            {b}
          </button>
        ))}
      </div>

      {loading ? <p className="text-mist text-sm">Loading…</p> : !selected ? <p className="text-mist text-sm italic">Select an age bracket above.</p> : guides.length === 0 ? <p className="text-mist text-sm italic">No guides for this bracket yet.</p> : (
        <div className="space-y-4">
          {guides.map(g => (
            <div key={g.id} className="bg-white border border-sky-border/40 rounded-xl p-5" data-testid={`guide-${g.id}`}>
              <h3 className="font-bold text-sm mb-2">{g.title}</h3>
              <p className="text-sm text-ink/75 leading-relaxed whitespace-pre-wrap">{g.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
