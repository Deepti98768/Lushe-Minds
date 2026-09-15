import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function StressCheck() {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [done, setDone] = useState(false);
  const [score, setScore] = useState(0);

  useEffect(() => { api.stressCheckQuestions().then(r => setQuestions(r.questions || [])).catch(() => {}); }, []);

  const submit = () => {
    let s = 0;
    questions.forEach(q => {
      const a = answers[q.id] ?? 0;
      s += q.is_reversed ? (4 - a) : a;
    });
    setScore(s);
    setDone(true);
  };

  const maxScore = questions.length * 4;
  const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  const level = pct <= 25 ? { label: 'Low stress', emoji: '🌿', color: 'mint' } : pct <= 50 ? { label: 'Moderate', emoji: '🌤️', color: 'butter' } : pct <= 75 ? { label: 'High stress', emoji: '🌧️', color: 'apricot' } : { label: 'Very high', emoji: '🌊', color: 'rose' };

  return (
    <div className="max-w-xl mx-auto anim-fade-up" data-testid="stress-check-screen">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 mb-4 text-sm font-semibold text-mist hover:text-ink"><ArrowLeft className="w-4 h-4" />Back</button>
      <h1 className="font-display text-2xl font-bold mb-5">🧸 Stress Check</h1>

      {done ? (
        <div className={`bg-${level.color}-wash border border-${level.color}-border rounded-card p-8 text-center`} data-testid="stress-result">
          <span className="text-5xl">{level.emoji}</span>
          <p className="font-extrabold text-xl mt-3">{level.label}</p>
          <p className="text-sm text-mist mt-2">Score: {score} / {maxScore}</p>
          <button onClick={() => { setDone(false); setAnswers({}); }} className="mt-5 px-5 py-2 rounded-full bg-white border border-apricot-border text-xs font-bold">Retake</button>
        </div>
      ) : (
        <div className="space-y-5">
          {questions.map((q, i) => (
            <div key={q.id} className="bg-white border border-apricot-border/40 rounded-xl p-4" data-testid={`stress-q-${i}`}>
              <p className="text-sm font-bold mb-3">{q.text}</p>
              <div className="flex gap-2">
                {[0,1,2,3,4].map(v => (
                  <button key={v} onClick={() => setAnswers(p => ({...p, [q.id]: v}))} data-testid={`stress-q-${i}-a-${v}`}
                    className={`flex-1 py-2 rounded-xl border text-xs font-bold transition-colors ${answers[q.id] === v ? 'bg-apricot-deep border-apricot-deep' : 'bg-cream-wash border-cream-border hover:bg-apricot-wash'}`}>
                    {v}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-[9px] text-mist mt-1"><span>Never</span><span>Always</span></div>
            </div>
          ))}
          {questions.length > 0 && (
            <button onClick={submit} disabled={Object.keys(answers).length < questions.length} data-testid="stress-submit"
              className="w-full py-3 rounded-full bg-apricot-deep font-bold text-sm disabled:opacity-40">See Results</button>
          )}
        </div>
      )}
    </div>
  );
}
