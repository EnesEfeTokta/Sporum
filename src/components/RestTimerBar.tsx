import React, { useEffect, useState } from 'react';
import { Timer, Play, Pause, RotateCcw, X, Plus, Minus } from 'lucide-react';
import { playTimerFinishedAlert } from '../utils/sound';

interface RestTimerBarProps {
  durationSeconds: number;
  triggerKey: number; // Incrementing this starts/restarts timer
  onChangeDefaultDuration: (sec: number) => void;
}

const PRESETS = [60, 90, 120, 180];

export const RestTimerBar: React.FC<RestTimerBarProps> = ({
  durationSeconds,
  triggerKey,
  onChangeDefaultDuration,
}) => {
  const [visible, setVisible] = useState(false);
  const [remaining, setRemaining] = useState(durationSeconds);
  const [total, setTotal] = useState(durationSeconds);
  const [running, setRunning] = useState(false);
  const [finishedFlash, setFinishedFlash] = useState(false);

  // Trigger start whenever triggerKey increments (> 0)
  useEffect(() => {
    if (triggerKey === 0) return;
    setTotal(durationSeconds);
    setRemaining(durationSeconds);
    setRunning(true);
    setVisible(true);
    setFinishedFlash(false);
  }, [triggerKey, durationSeconds]);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setRunning(false);
          setFinishedFlash(true);
          playTimerFinishedAlert();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  if (!visible) return null;

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const formatted = `${mins}:${String(secs).padStart(2, '0')}`;
  const progress = total > 0 ? Math.max(0, Math.min(100, ((total - remaining) / total) * 100)) : 100;

  const adjustTime = (delta: number) => {
    setRemaining((prev) => Math.max(0, prev + delta));
    setTotal((prev) => Math.max(10, prev + delta));
  };

  return (
    <div
      className={`fixed bottom-[4.75rem] md:bottom-5 left-3 right-3 md:left-auto md:right-6 md:w-[420px] z-30 rounded-2xl border shadow-2xl transition-colors overflow-hidden ${
        finishedFlash
          ? 'bg-emerald-950/95 border-emerald-400/80 text-emerald-100 backdrop-blur-2xl'
          : 'bg-zinc-900/90 border-white/15 text-zinc-100 backdrop-blur-2xl'
      }`}
    >
      {/* Progress bar */}
      <div className="h-1 w-full bg-zinc-800">
        <div
          className={`h-full transition-all duration-500 ${
            finishedFlash ? 'bg-emerald-400' : 'bg-sky-400'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                finishedFlash
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'bg-sky-500/15 text-sky-400'
              }`}
            >
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-medium">
                {finishedFlash ? 'Dinlenme Bitti!' : 'Dinlenme Sayacı'}
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums leading-none mt-0.5">{formatted}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustTime(-15)}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center text-xs font-semibold text-zinc-200"
              title="-15 sn"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => adjustTime(15)}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center text-xs font-semibold text-zinc-200"
              title="+15 sn"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFinishedFlash(false);
                setRunning((r) => !r);
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 flex items-center justify-center"
              title={running ? 'Duraklat' : 'Başlat'}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setFinishedFlash(false);
                setRemaining(durationSeconds);
                setTotal(durationSeconds);
                setRunning(true);
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center"
              title="Sıfırla"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setVisible(false);
              }}
              className="min-h-[44px] min-w-[40px] rounded-xl text-zinc-400 hover:text-white flex items-center justify-center"
              title="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preset pills */}
        <div className="flex items-center gap-1.5">
          {PRESETS.map((sec) => {
            const active = durationSeconds === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  onChangeDefaultDuration(sec);
                  setTotal(sec);
                  setRemaining(sec);
                  setFinishedFlash(false);
                  setRunning(true);
                }}
                className={`flex-1 min-h-[34px] rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {sec}s
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
