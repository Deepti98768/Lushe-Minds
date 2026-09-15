import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function SosScripts() {
  const navigate = useNavigate();
  const [scripts, setScripts] = useState([]);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => { api.sosScripts().then(r => setScripts(r.scripts || [])).catch(() => {}); }, []);

  return (
    <div className="max-w-xl mx-auto anim-fade-up" data-testid="sos-scripts-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-2">🆘 Meltdown SOS Scripts</h1>
      <p className="text-xs text-mist mb-5">Quick, calming scripts for big emotional moments.</p>
      <div className="space-y-3">
        {scripts.map(s => (
          <div key={s.id} className="bg-rose-wash border border-rose-border rounded-xl overflow-hidden" data-testid={`sos-${s.id}`}>
            <button onClick={() => setExpanded(expanded === s.id ? null : s.id)} className="w-full text-left px-4 py-3 font-bold text-sm flex justify-between items-center">
              {s.title} <span className="text-mist">{expanded === s.id ? '−' : '+'}</span>
            </button>
            {expanded === s.id && <div className="px-4 pb-4 text-sm text-ink/80 leading-relaxed whitespace-pre-wrap">{s.body}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
