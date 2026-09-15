import React from 'react';
import { Link } from 'react-router-dom';

const TOOLS = [
  { key: 'stress-check', emoji: '🧸', title: 'Parenting Overload & Stress Check', sub: 'A 5-question warmth check for how you are holding up.', tone: 'apricot', route: '/parents/stress-check' },
  { key: 'age-guides', emoji: '🧩', title: 'Age-Based Behavior Guides', sub: 'Quick psychology-backed tips for each stage of childhood.', tone: 'sky', route: '/parents/age-guides' },
  { key: 'scripts', emoji: '💬', title: '"What to Say" Script Generator', sub: 'Warm phrases you can use in tricky parenting moments.', tone: 'butter', route: '/parents/scripts' },
  { key: 'milestones', emoji: '📈', title: 'Child Milestone Checklist', sub: 'Gentle developmental markers by age bracket.', tone: 'sage', route: '/parents/milestones' },
  { key: 'sos-scripts', emoji: '🆘', title: 'Meltdown SOS Scripts', sub: 'Quick 10-second scripts for big emotions — help now.', tone: 'rose', route: '/parents/sos-scripts' },
  { key: 'connection-card', emoji: '✨', title: 'Daily Family Connection Card', sub: 'A warm prompt to spark real conversation tonight.', tone: 'lilac', route: '/parents/connection-card' },
];

export default function ParentsCorner() {
  return (
    <div className="anim-fade-up" data-testid="parents-corner-screen">
      <h1 className="font-display text-2xl font-bold tracking-wider mb-1">LM PARENTS CORNER</h1>
      <p className="text-xs text-mist mb-5">Warm, psychology-backed tools for the everyday challenges of raising kids.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map(t => (
          <Link key={t.key} to={t.route} data-testid={`parents-card-${t.key}`}
            className={`block bg-${t.tone}-base border border-${t.tone}-deep rounded-card p-5 hover:shadow-md hover:-translate-y-0.5 transition-all`}>
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-full bg-${t.tone}-deep flex items-center justify-center`}><span className="text-2xl">{t.emoji}</span></div>
              <div className="flex-1"><p className="font-extrabold text-base">{t.title}</p><p className="text-xs text-ink/70 mt-0.5">{t.sub}</p></div>
            </div>
            <div className="flex justify-end mt-3"><span className={`px-3 py-1.5 rounded-full bg-${t.tone}-deep text-xs font-bold`}>Open →</span></div>
          </Link>
        ))}
      </div>
      <p className="text-center text-xs text-mist italic mt-8">Every parent is doing their best with what they have today. You are enough.</p>
    </div>
  );
}
