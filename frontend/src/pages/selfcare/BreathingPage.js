import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { tones, colors } from '@/lib/theme';
import { ArrowLeft, Play, Pause, RotateCcw } from 'lucide-react';

const DURATIONS = [
  { key: '1', minutes: 1 },
  { key: '3', minutes: 3 },
  { key: '5', minutes: 5 },
];

const PHASE_LABEL = { inhale: 'Inhale', hold1: 'Hold', exhale: 'Exhale', hold2: 'Hold' };
const PHASE_SEQ = ['inhale', 'hold1', 'exhale', 'hold2'];
const PHASE_SECS = 4;

export default function BreathingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const durationParam = searchParams.get('duration');
  const initialMin = durationParam === '1' || durationParam === '5' ? parseInt(durationParam) : 3;

  const [minutes, setMinutes] = useState(initialMin);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState('inhale');
  const [remainingSecs, setRemainingSecs] = useState(minutes * 60);
  const [completed, setCompleted] = useState(false);
  const [circleScale, setCircleScale] = useState(0.65);

  const tickRef = useRef(null);
  const phaseRef = useRef(null);
  const t = tones.sky;

  useEffect(() => {
    if (!running) { setRemainingSecs(minutes * 60); setCompleted(false); }
  }, [minutes, running]);

  const runPhase = useCallback((idx) => {
    const p = PHASE_SEQ[idx];
    setPhase(p);
    if (p === 'inhale') setCircleScale(1);
    else if (p === 'exhale') setCircleScale(0.65);
  }, []);

  const start = useCallback(() => {
    if (running) return;
    setRunning(true);
    setCompleted(false);
    let phaseIdx = 0;
    runPhase(phaseIdx);
    phaseRef.current = setInterval(() => {
      phaseIdx = (phaseIdx + 1) % PHASE_SEQ.length;
      runPhase(phaseIdx);
    }, PHASE_SECS * 1000);
    tickRef.current = setInterval(() => {
      setRemainingSecs((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
  }, [running, runPhase]);

  const stopTimers = useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    if (phaseRef.current) clearInterval(phaseRef.current);
    tickRef.current = null;
    phaseRef.current = null;
  }, []);

  const pause = useCallback(() => { stopTimers(); setRunning(false); }, [stopTimers]);

  const reset = useCallback(() => {
    stopTimers();
    setRunning(false);
    setCompleted(false);
    setRemainingSecs(minutes * 60);
    setPhase('inhale');
    setCircleScale(0.65);
  }, [minutes, stopTimers]);

  useEffect(() => {
    if (running && remainingSecs === 0) { stopTimers(); setRunning(false); setCompleted(true); setCircleScale(0.85); }
  }, [remainingSecs, running, stopTimers]);

  useEffect(() => () => stopTimers(), [stopTimers]);

  const mm = Math.floor(remainingSecs / 60);
  const ss = remainingSecs % 60;
  const clock = `${mm}:${ss.toString().padStart(2, '0')}`;
  const progress = 1 - remainingSecs / (minutes * 60);

  return (
    <div className="min-h-screen" style={{ background: `linear-gradient(135deg, ${tones.sky.wash}, ${tones.sage.wash})` }} data-testid="breathing-screen">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/selfcare')} className="w-10 h-10 rounded-full border flex items-center justify-center" style={{ backgroundColor: t.base, borderColor: t.deep }} data-testid="breathing-back">
            <ArrowLeft size={20} style={{ color: colors.ink }} />
          </button>
          <div>
            <p className="text-xs font-serif font-bold tracking-widest" style={{ color: colors.mist }}>GUIDED BREATHING</p>
            <h1 className="font-serif font-bold text-xl" style={{ color: colors.ink }}>BOX BREATHING 4-4-4-4</h1>
          </div>
        </div>

        {/* Duration chips */}
        <div className="flex gap-2 mb-4" data-testid="breathing-duration-chips">
          {DURATIONS.map((d) => (
            <button
              key={d.key}
              data-testid={`breathing-duration-${d.key}`}
              onClick={() => !running && setMinutes(d.minutes)}
              disabled={running}
              className="px-4 py-2 rounded-full border text-sm font-serif font-bold transition-all disabled:opacity-50"
              style={{
                backgroundColor: d.minutes === minutes ? t.deep : '#FFFFFF',
                borderColor: d.minutes === minutes ? t.deep : t.border,
                color: colors.ink,
              }}
            >
              {d.minutes} min
            </button>
          ))}
        </div>

        {/* Circle */}
        <div className="flex justify-center items-center py-8">
          <div
            data-testid="breathing-circle"
            className="w-60 h-60 rounded-full flex flex-col items-center justify-center border-2 shadow-lg"
            style={{
              backgroundColor: t.base,
              borderColor: t.deep,
              transform: `scale(${circleScale})`,
              transition: `transform ${PHASE_SECS}s ease-in-out`,
            }}
          >
            <span className="font-serif font-bold text-3xl tracking-wide" style={{ color: colors.ink }}>
              {completed ? 'Done' : PHASE_LABEL[phase]}
            </span>
            <span className="font-serif font-semibold text-sm mt-2 opacity-70" style={{ color: colors.ink }}>{clock}</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: t.wash }}>
          <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${Math.min(100, progress * 100)}%`, backgroundColor: t.deep }} />
        </div>

        {/* Controls */}
        <div className="flex justify-center gap-4 mt-6">
          {!running && !completed && (
            <button data-testid="breathing-start" onClick={start} className="flex items-center gap-2 px-5 py-3 rounded-full border text-sm font-serif font-bold" style={{ backgroundColor: t.deep, borderColor: t.deep, color: colors.ink }}>
              <Play size={16} /> {remainingSecs < minutes * 60 ? 'Resume' : 'Start'}
            </button>
          )}
          {running && (
            <button data-testid="breathing-pause" onClick={pause} className="flex items-center gap-2 px-5 py-3 rounded-full border text-sm font-serif font-bold" style={{ backgroundColor: tones.butter.deep, borderColor: tones.butter.deep, color: colors.ink }}>
              <Pause size={16} /> Pause
            </button>
          )}
          <button data-testid="breathing-reset" onClick={reset} className="flex items-center gap-2 px-4 py-3 rounded-full border text-sm font-sans font-semibold bg-white" style={{ borderColor: t.deep, color: colors.ink }}>
            <RotateCcw size={16} /> Reset
          </button>
        </div>

        {completed ? (
          <div className="mt-6 rounded-3xl border p-6 text-center" style={{ backgroundColor: tones.sage.base, borderColor: tones.sage.deep }}>
            <p className="font-serif font-bold text-sm" style={{ color: colors.ink }} data-testid="breathing-complete">
              Well done. You just gave yourself {minutes} minute{minutes === 1 ? '' : 's'} ☁️
            </p>
            <button data-testid="breathing-again" onClick={reset} className="mt-3 px-4 py-2 rounded-full border text-sm font-serif font-bold" style={{ backgroundColor: tones.sage.deep, borderColor: tones.sage.deep, color: colors.ink }}>
              Do another round
            </button>
          </div>
        ) : (
          <p className="text-center text-sm font-serif mt-6" style={{ color: colors.mist }}>
            {running ? 'Follow the circle. Breathe with it.' : 'Sit comfortably. Then press Start.'}
          </p>
        )}
      </div>
    </div>
  );
}
