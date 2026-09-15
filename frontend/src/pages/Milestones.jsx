import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';

export default function Milestones() {
  const navigate = useNavigate();
  const { signedIn } = useAuth();
  const [brackets, setBrackets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showSuggestion, setShowSuggestion] = useState(false);

  useEffect(() => { api.milestonesBrackets().then(r => setBrackets(r.brackets || [])).catch(() => {}); }, []);
  useEffect(() => {
    if (!selected) return;
    setLoading(true);
    api.milestones(selected).then(r => setItems(r.milestones || [])).catch(() => {}).finally(() => setLoading(false));
  }, [selected]);

  const toggle = async (id) => {
    if (!signedIn) { navigate('/auth/signin'); return; }
    try {
      const r = await api.milestonesToggle(id);
      setItems(prev => prev.map(m => m.id === id ? { ...m, is_checked: r.is_checked } : m));
      if (!showSuggestion) setShowSuggestion(true);
    } catch {}
  };

  const cats = [...new Set(items.map(m => m.category))].filter(Boolean);

  return (
    <div className="max-w-xl mx-auto anim-fade-up" data-testid="milestones-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-5">📈 Milestone Checklist</h1>
      <div className="flex gap-2 flex-wrap mb-5">
        {brackets.map(b => (
          <button key={b} onClick={() => { setSelected(b); setShowSuggestion(false); }} data-testid={`milestone-bracket-${b}`}
            className={`px-3 py-1.5 rounded-full border text-xs font-bold ${selected === b ? 'bg-sage-deep border-sage-deep' : 'bg-white border-sage-border hover:bg-sage-wash'}`}>
            {b}
          </button>
        ))}
      </div>
      {loading ? <p className="text-mist text-sm">Loading…</p> : !selected ? <p className="text-mist text-sm italic">Choose a bracket above.</p> : items.length === 0 ? <p className="text-mist text-sm italic">No milestones yet.</p> : (
        <>
          {cats.map(cat => (
            <div key={cat} className="mb-5">
              <h3 className="text-xs font-bold text-mist tracking-wider mb-2 uppercase">{cat}</h3>
              {items.filter(m => m.category === cat).map(m => (
                <button key={m.id} onClick={() => toggle(m.id)} data-testid={`milestone-${m.id}`}
                  className={`flex items-center gap-3 w-full text-left px-4 py-3 rounded-xl border mb-2 transition-colors ${m.is_checked ? 'bg-sage-wash border-sage-deep' : 'bg-white border-sage-border/40 hover:bg-sage-wash/50'}`}>
                  <div className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 ${m.is_checked ? 'bg-sage-deep border-sage-deep text-white' : 'border-sage-border'}`}>
                    {m.is_checked && <Check className="w-3 h-3" />}
                  </div>
                  <span className="text-sm font-semibold">{m.title}</span>
                </button>
              ))}
            </div>
          ))}
          {showSuggestion && (
            <div className="bg-lilac-wash border border-lilac-border rounded-xl p-4 text-sm text-ink/80 mt-2" data-testid="milestone-suggestion">
              💡 Great progress! Consider exploring age-appropriate activities that support your child's next developmental steps.
            </div>
          )}
        </>
      )}
    </div>
  );
}
