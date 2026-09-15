import React from 'react';
import { Link } from 'react-router-dom';

const TOOLS = [
  { key: 'journal', emoji: '💛', title: 'Gratitude Journal', sub: "Note down what you're grateful for today.", tone: 'butter', route: '/selfcare/journal' },
  { key: 'breathing', emoji: '🌬️', title: 'Guided Breathing', sub: 'A calming 3-minute box breathing exercise.', tone: 'sky', route: '/selfcare/breathing' },
  { key: 'grounding', emoji: '🌿', title: '5-4-3-2-1 Grounding', sub: 'A quick grounding technique for anxious moments.', tone: 'sage', route: '/selfcare/grounding' },
  { key: 'affirmation', emoji: '🤍', title: 'Affirmation Practice', sub: 'Write and repeat a personal affirmation today.', tone: 'lilac', route: '/selfcare/affirmation' },
  { key: 'kindness', emoji: '💗', title: 'Kindness Prompts', sub: 'A small act of kindness for today.', tone: 'apricot', route: '/selfcare/kindness' },
  { key: 'learning', emoji: '📚', title: 'Learning Nuggets', sub: 'A bite-sized insight for a curious mind.', tone: 'mint', route: '/selfcare/learning' },
];

export default function SelfCare() {
  return (
    <div className="anim-fade-up" data-testid="selfcare-screen">
      <h1 className="font-display text-2xl font-bold tracking-wider mb-5">LM SELF CARE</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map(t => (
          <Link key={t.key} to={t.route} data-testid={`selfcare-card-${t.key}`}
            className={`block bg-${t.tone}-base border border-${t.tone}-deep rounded-card p-5 hover:shadow-md hover:-translate-y-0.5 transition-all`}>
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-full bg-${t.tone}-deep flex items-center justify-center`}>
                <span className="text-2xl">{t.emoji}</span>
              </div>
              <div className="flex-1">
                <p className="font-extrabold text-base">{t.title}</p>
                <p className="text-xs text-ink/70 mt-0.5">{t.sub}</p>
              </div>
            </div>
            <div className="flex justify-end mt-3">
              <span className={`px-3 py-1.5 rounded-full bg-${t.tone}-deep border border-${t.tone}-deep text-xs font-bold`}>Begin →</span>
            </div>
          </Link>
        ))}
      </div>
      <p className="text-center text-xs text-mist italic mt-8">You're allowed to slow down. That's a form of self-respect.</p>
    </div>
  );
}
