import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Pause, RotateCcw } from 'lucide-react';

const DURATIONS = [
  { key: '1', minutes: 1 },
  { key: '3', minutes: 3 },
  { key: '5', minutes: 5 },
];

const PHASE_SEQ = ['inhale', 'hold1', 'exhale', 'hold2'];
const PHASE_LABEL = { inhale: 'Inhale', hold1: 'Hold', exhale: 'Exhale', hold2: 'Hold' };
const PHASE_SECS = 4;

export default function Breathing() {
  const navigate = useNavigate();
  const [minutes, setMinutes] = useState(3);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState('inhale');
  const [remainingSecs, setRemainingSecs] = useState(3 * 60);
  const [completed, setCompleted] = useState(false);
  const [circleScale, setCircleScale] = useState(0.65);

  const tickRef = useRef(null);
  const phaseRef = useRef(null);
  const phaseIdxRef = useRef(0);
  const totalSecs = minutes * 60;

  // Reset when minutes change (not running)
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
    phaseIdxRef.current = 0;
    runPhase(0);

    phaseRef.current = setInterval(() => {
      phaseIdxRef.current = (phaseIdxRef.current + 1) % PHASE_SEQ.length;
      runPhase(phaseIdxRef.current);
    }, PHASE_SECS * 1000);

    tickRef.current = setInterval(() => {
      setRemainingSecs(s => (s <= 1 ? 0 : s - 1));
    }, 1000);
  }, [running, runPhase]);

  const stopTimers = useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    if (phaseRef.current) clearInterval(phaseRef.current);
    tickRef.current = null;
    phaseRef.current = null;
  }, []);

  const pause = useCallback(() => {
    stopTimers();
    setRunning(false);
  }, [stopTimers]);

  const reset = useCallback(() => {
    stopTimers();
    setRunning(false);
    setCompleted(false);
    setRemainingSecs(minutes * 60);
    setPhase('inhale');
    setCircleScale(0.65);
  }, [minutes, stopTimers]);

  // Handle completion
  useEffect(() => {
    if (running && remainingSecs === 0) {
      stopTimers();
      setRunning(false);
      setCompleted(true);
      setCircleScale(0.85);
    }
  }, [remainingSecs, running, stopTimers]);

  // Cleanup on unmount
  useEffect(() => () => stopTimers(), [stopTimers]);

  const mm = Math.floor(remainingSecs / 60);
  const ss = remainingSecs % 60;
  const clock = `${mm}:${ss.toString().padStart(2, '0')}`;
  const progress = useMemo(() => 1 - remainingSecs / totalSecs, [remainingSecs, totalSecs]);

  return (
    <div className="anim-fade-up min-h-[80vh] bg-gradient-to-br from-sky-wash to-sage-wash rounded-2xl p-5" data-testid="breathing-screen">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <button onClick={() => navigate(-1)} data-testid="breathing-back"
          className="w-10 h-10 rounded-full bg-sky-base border border-sky-deep flex items-center justify-center hover:bg-sky-wash transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <p className="text-[11px] font-bold tracking-widest text-mist">GUIDED BREATHING</p>
          <h1 className="font-display text-xl font-extrabold tracking-wide">BOX BREATHING 4-4-4-4</h1>
        </div>
      </div>

      {/* Duration chips */}
      <div className="flex gap-2 mb-5" data-testid="breathing-duration-chips">
        {DURATIONS.map(d => {
          const active = d.minutes === minutes;
          return (
            <button key={d.key} data-testid={`breathing-duration-${d.key}`}
              onClick={() => !running && setMinutes(d.minutes)} disabled={running}
              className={`px-4 py-2 rounded-full border text-[13px] font-bold transition-all ${active ? 'bg-sky-deep border-sky-deep' : 'bg-white border-sky-deep/40'} ${running ? 'opacity-50 cursor-not-allowed' : 'hover:brightness-95'}`}>
              {d.minutes} min
            </button>
          );
        })}
      </div>

      {/* Breathing circle */}
      <div className="flex items-center justify-center h-[280px] mb-4">
        <div data-testid="breathing-circle"
          className="w-60 h-60 rounded-full bg-sky-base border-2 border-sky-deep flex flex-col items-center justify-center shadow-lg"
          style={{ transform: `scale(${circleScale})`, transition: `transform ${PHASE_SECS}s ease-in-out` }}>
          <span className="text-3xl font-extrabold tracking-wider">
            {completed ? 'Done' : PHASE_LABEL[phase]}
          </span>
          <span className="text-[15px] font-semibold opacity-70 mt-2">{clock}</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 rounded-full bg-sky-wash overflow-hidden">
        <div className="h-full rounded-full bg-sky-deep transition-all duration-1000"
          style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }} />
      </div>

      {/* Controls */}
      <div className="flex gap-3 justify-center mt-6">
        {!running && !completed && (
          <button onClick={start} data-testid="breathing-start"
            className="flex items-center gap-1.5 px-5 py-3 rounded-full bg-sky-deep border border-sky-deep font-bold text-sm hover:brightness-95 transition-all">
            <Play className="w-4 h-4" /> {remainingSecs < minutes * 60 ? 'Resume' : 'Start'}
          </button>
        )}
        {running && (
          <button onClick={pause} data-testid="breathing-pause"
            className="flex items-center gap-1.5 px-5 py-3 rounded-full bg-butter-deep border border-butter-deep font-bold text-sm hover:brightness-95 transition-all">
            <Pause className="w-4 h-4" /> Pause
          </button>
        )}
        <button onClick={reset} data-testid="breathing-reset"
          className="flex items-center gap-1.5 px-4 py-3 rounded-full bg-white border border-sky-deep font-semibold text-sm hover:bg-gray-50 transition-colors">
          <RotateCcw className="w-4 h-4" /> Reset
        </button>
      </div>

      {/* Completion / hint */}
      {completed ? (
        <div className="mt-6 bg-sage-base border border-sage-deep rounded-2xl p-5 text-center" data-testid="breathing-complete">
          <p className="font-bold text-[15px]">
            Well done. You just gave yourself {minutes} minute{minutes === 1 ? '' : 's'} ☁️
          </p>
          <button onClick={reset} data-testid="breathing-again"
            className="mt-3 px-4 py-2.5 rounded-full bg-sage-deep border border-sage-deep text-[13px] font-bold hover:brightness-95 transition-all">
            Do another round
          </button>
        </div>
      ) : (
        <p className="text-center text-[13px] text-mist mt-5">
          {running ? 'Follow the circle. Breathe with it.' : 'Sit comfortably. Then press Start.'}
        </p>
      )}
    </div>
  );
}
