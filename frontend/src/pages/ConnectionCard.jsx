import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function ConnectionCard() {
  const navigate = useNavigate();
  const [card, setCard] = useState(null);
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    api.connectionCardToday({ date: today }).then(r => setCard(r.card || r)).catch(() => api.connectionCardRandom().then(r => setCard(r.card || r)).catch(() => {}));
  }, []);

  return (
    <div className="max-w-xl mx-auto anim-fade-up" data-testid="connection-card-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-5">✨ Connection Card</h1>
      {card ? (
        <div className="bg-lilac-wash border border-lilac-border rounded-card p-8 text-center">
          <span className="text-5xl block mb-4">💕</span>
          <p className="font-bold text-lg leading-relaxed" data-testid="connection-prompt">{card.prompt || card.text || 'Take a moment to connect with your family today.'}</p>
          {card.follow_up && <p className="text-sm text-mist mt-3 italic">{card.follow_up}</p>}
        </div>
      ) : <p className="text-mist text-center">Loading…</p>}
    </div>
  );
}
