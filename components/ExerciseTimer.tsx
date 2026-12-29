"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { parseExerciseDuration, formatCountdown } from "@/lib/parse-duration";

interface ExerciseTimerProps {
  timeString: string | null | undefined;
  compact?: boolean;
  onComplete?: () => void;
}

/**
 * Cronómetro de cuenta atrás para ejercicios basados en tiempo.
 * - Desbloquea Web Audio API al tocar "Iniciar" (necesario en iOS Safari / Android Chrome).
 * - Calcula el tiempo restante usando Date.now() para no atrasarse en segundo plano.
 * - Emite un sonido suave (chime de 2 notas) al llegar a 0.
 */
export default function ExerciseTimer({
  timeString,
  compact = false,
  onComplete,
}: ExerciseTimerProps) {
  const parsed = parseExerciseDuration(timeString);
  const totalSeconds = parsed?.seconds ?? 0;

  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);
  const [status, setStatus] = useState<"idle" | "running" | "paused" | "finished">("idle");
  const [muted, setMuted] = useState(false);

  const endTimeRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Reset when exercise time changes
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    endTimeRef.current = null;
    setRemainingSeconds(totalSeconds);
    setStatus("idle");
  }, [totalSeconds, timeString]);

  const unlockAudio = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Silencioso si el dispositivo no soporta Web Audio API
    }
  }, []);

  const playSoftChime = useCallback(() => {
    if (muted || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = audioCtxRef.current || new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const notes = [
        { freq: 523.25, start: 0, duration: 0.7 }, // C5
        { freq: 659.25, start: 0.22, duration: 0.9 }, // E5
      ];

      notes.forEach(({ freq, start, duration }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + start);

        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.exponentialRampToValueAtTime(0.18, now + start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + duration + 0.05);
      });
    } catch {
      // Ignorar errores de audio
    }

    try {
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate([120, 70, 120]);
      }
    } catch {
      // Ignorar si vibrate no está disponible
    }
  }, [muted]);

  const finishTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    endTimeRef.current = null;
    setRemainingSeconds(0);
    setStatus("finished");
    playSoftChime();
    onComplete?.();
  }, [onComplete, playSoftChime]);

  useEffect(() => {
    if (status !== "running") return;

    const tick = () => {
      if (!endTimeRef.current) return;
      const leftMs = endTimeRef.current - Date.now();
      if (leftMs <= 0) {
        finishTimer();
      } else {
        setRemainingSeconds(leftMs / 1000);
      }
    };

    tick();
    intervalRef.current = setInterval(tick, 100);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [status, finishTimer]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  if (!parsed || totalSeconds <= 0) return null;

  const handleStart = () => {
    unlockAudio();
    const startFrom = status === "finished" || remainingSeconds <= 0 ? totalSeconds : remainingSeconds;
    endTimeRef.current = Date.now() + startFrom * 1000;
    setRemainingSeconds(startFrom);
    setStatus("running");
  };

  const handlePause = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (endTimeRef.current) {
      setRemainingSeconds(Math.max(0, (endTimeRef.current - Date.now()) / 1000));
    }
    endTimeRef.current = null;
    setStatus("paused");
  };

  const handleReset = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    endTimeRef.current = null;
    setRemainingSeconds(totalSeconds);
    setStatus("idle");
  };

  const progress = totalSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / totalSeconds)) : 0;

  if (compact) {
    return (
      <div
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all ${
          status === "finished"
            ? "bg-emerald-500/15 border-emerald-500/40"
            : status === "running"
            ? "bg-primary/15 border-primary/40"
            : "bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <span
          className={`material-symbols-outlined text-base ${
            status === "finished" ? "text-emerald-500" : status === "running" ? "text-primary" : "text-slate-500 dark:text-slate-400"
          }`}
        >
          {status === "finished" ? "check_circle" : "timer"}
        </span>
        <span
          className={`font-mono text-xs font-black tabular-nums ${
            status === "finished" ? "text-emerald-500" : "text-slate-900 dark:text-white"
          }`}
        >
          {formatCountdown(remainingSeconds)}
        </span>
        <button
          type="button"
          onClick={status === "running" ? handlePause : handleStart}
          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
            status === "running"
              ? "bg-amber-500/20 text-amber-500 hover:bg-amber-500/30"
              : "bg-primary text-white hover:bg-primary/90"
          }`}
          title={status === "running" ? "Pausar" : "Iniciar"}
        >
          <span className="material-symbols-outlined text-sm">
            {status === "running" ? "pause" : "play_arrow"}
          </span>
        </button>
        {(status === "paused" || status === "finished" || (status === "running" && remainingSeconds < totalSeconds)) && (
          <button
            type="button"
            onClick={handleReset}
            className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-white/20 flex items-center justify-center transition-all cursor-pointer"
            title="Reiniciar"
          >
            <span className="material-symbols-outlined text-sm">replay</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
          title={muted ? "Activar sonido" : "Silenciar"}
        >
          <span className="material-symbols-outlined text-sm">
            {muted ? "volume_off" : "volume_up"}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        status === "finished"
          ? "bg-emerald-500/10 border-emerald-500/30"
          : status === "running"
          ? "bg-primary/10 border-primary/30"
          : "bg-slate-800/30 border-slate-800"
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span
            className={`material-symbols-outlined text-lg ${
              status === "finished" ? "text-emerald-400" : "text-primary"
            }`}
          >
            {status === "finished" ? "notifications_active" : "timer"}
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Temporizador
          </span>
          {parsed.perSide && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/20">
              Por lado
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
          title={muted ? "Activar sonido" : "Silenciar"}
        >
          <span className="material-symbols-outlined text-base">
            {muted ? "volume_off" : "volume_up"}
          </span>
        </button>
      </div>

      {/* Countdown readout + progress bar */}
      <div className="text-center mb-3">
        <p
          className={`font-mono text-4xl font-black tabular-nums tracking-tight ${
            status === "finished" ? "text-emerald-400" : "text-white"
          }`}
        >
          {formatCountdown(remainingSeconds)}
        </p>
        <p className="text-[11px] text-slate-400 mt-1">
          {status === "finished"
            ? "¡Tiempo completado!"
            : status === "running"
            ? "En curso..."
            : status === "paused"
            ? "En pausa"
            : `Objetivo: ${parsed.raw}`}
        </p>
      </div>

      <div className="w-full h-2 bg-slate-900/70 rounded-full overflow-hidden mb-4">
        <div
          className={`h-full rounded-full transition-all duration-100 ${
            status === "finished" ? "bg-emerald-500" : "bg-primary"
          }`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <div className="flex gap-2">
        {status === "running" ? (
          <button
            type="button"
            onClick={handlePause}
            className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">pause</span>
            Pausar
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStart}
            className="flex-1 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">
              {status === "finished" ? "replay" : "play_arrow"}
            </span>
            {status === "paused"
              ? "Reanudar"
              : status === "finished"
              ? "Repetir"
              : "Iniciar"}
          </button>
        )}

        <button
          type="button"
          onClick={handleReset}
          disabled={status === "idle" && remainingSeconds === totalSeconds}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-40 cursor-pointer"
          title="Reiniciar temporizador"
        >
          <span className="material-symbols-outlined text-lg">restart_alt</span>
        </button>
      </div>
    </div>
  );
}
