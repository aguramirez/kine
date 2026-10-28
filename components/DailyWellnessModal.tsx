"use client";

import { useState } from "react";
import Logo from "@/components/Logo";


interface DailyWellnessModalProps {
  pacienteId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (testData: any) => void;
  initialResponses?: Record<string, any>;
  isReadOnly?: boolean;
}

interface WellnessVariable {
  key: string;
  title: string;
  icon: string;
  options: { value: number; label: string }[];
}

const VARIABLES: WellnessVariable[] = [
  {
    key: "sleep",
    title: "Sueño",
    icon: "bedtime",
    options: [
      { value: 1, label: "Muy malo" },
      { value: 2, label: "Malo" },
      { value: 3, label: "Regular" },
      { value: 4, label: "Bueno" },
      { value: 5, label: "Excelente" },
    ],
  },
  {
    key: "fatigue",
    title: "Fatiga",
    icon: "battery_alert",
    options: [
      { value: 1, label: "Muy fatigado" },
      { value: 2, label: "Fatigado" },
      { value: 3, label: "Moderado" },
      { value: 4, label: "Poco fatigado" },
      { value: 5, label: "Fresco" },
    ],
  },
  {
    key: "soreness",
    title: "Dolor Muscular",
    icon: "vital_signs",
    options: [
      { value: 1, label: "Muy alto" },
      { value: 2, label: "Alto" },
      { value: 3, label: "Moderado" },
      { value: 4, label: "Bajo" },
      { value: 5, label: "Sin dolor" },
    ],
  },
  {
    key: "stress",
    title: "Estrés",
    icon: "neurology",
    options: [
      { value: 1, label: "Muy alto" },
      { value: 2, label: "Alto" },
      { value: 3, label: "Moderado" },
      { value: 4, label: "Bajo" },
      { value: 5, label: "Muy bajo" },
    ],
  },
  {
    key: "mood",
    title: "Estado de Ánimo",
    icon: "sentiment_satisfied",
    options: [
      { value: 1, label: "Muy malo" },
      { value: 2, label: "Malo" },
      { value: 3, label: "Regular" },
      { value: 4, label: "Bueno" },
      { value: 5, label: "Excelente" },
    ],
  },
];

// Color styling by level 1-5
const COLOR_MAP: Record<number, { active: string; ring: string; badge: string; text: string }> = {
  1: {
    active: "bg-red-500 text-white shadow-lg shadow-red-500/25",
    ring: "border-red-500",
    badge: "bg-red-500/15 text-red-400 border-red-500/30",
    text: "text-red-400",
  },
  2: {
    active: "bg-orange-500 text-white shadow-lg shadow-orange-500/25",
    ring: "border-orange-500",
    badge: "bg-orange-500/15 text-orange-400 border-orange-500/30",
    text: "text-orange-400",
  },
  3: {
    active: "bg-amber-500 text-slate-950 font-black shadow-lg shadow-amber-500/25",
    ring: "border-amber-500",
    badge: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    text: "text-amber-400",
  },
  4: {
    active: "bg-lime-500 text-slate-950 font-black shadow-lg shadow-lime-500/25",
    ring: "border-lime-500",
    badge: "bg-lime-500/15 text-lime-400 border-lime-500/30",
    text: "text-lime-400",
  },
  5: {
    active: "bg-emerald-500 text-white shadow-lg shadow-emerald-500/25",
    ring: "border-emerald-500",
    badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    text: "text-emerald-400",
  },
};

export default function DailyWellnessModal({
  pacienteId,
  isOpen,
  onClose,
  onSuccess,
  initialResponses,
  isReadOnly = false,
}: DailyWellnessModalProps) {
  const [responses, setResponses] = useState<Record<string, number>>(() => ({
    sleep: initialResponses?.sleep ?? 3,
    fatigue: initialResponses?.fatigue ?? 3,
    soreness: initialResponses?.soreness ?? 3,
    stress: initialResponses?.stress ?? 3,
    mood: initialResponses?.mood ?? 3,
  }));

  const [notes, setNotes] = useState<string>(initialResponses?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleSelect = (key: string, value: number) => {
    if (isReadOnly) return;
    setResponses((prev) => ({ ...prev, [key]: value }));
  };

  const calculateSum = () => {
    return (
      (responses.sleep || 1) +
      (responses.fatigue || 1) +
      (responses.soreness || 1) +
      (responses.stress || 1) +
      (responses.mood || 1)
    );
  };

  const sum = calculateSum();
  const percentage = Math.round(((sum - 5) / 20) * 100);

  const handleSubmit = async () => {
    if (isReadOnly) {
      onClose();
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const payloadResponses = {
        ...responses,
        notes: notes.trim(),
      };

      const res = await fetch(`/api/pacientes/${pacienteId}/tests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testType: "WELLNESS",
          responses: payloadResponses,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Error al guardar el cuestionario");
      }

      const createdTest = await res.json();
      onSuccess(createdTest);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de conexión");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-md animate-[fadeIn_0.2s_ease-out]">
      <div
        className="w-full max-w-lg bg-card-dark border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-[slideUp_0.3s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-4 border-b border-slate-800/80 bg-slate-900/60 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-orange-500 flex items-center justify-center text-white shadow-lg shadow-primary/20 flex-shrink-0">
              <span className="material-symbols-outlined text-xl">self_improvement</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white">Cuestionario Wellness</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  Diario
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isReadOnly ? "Respuestas registradas hoy" : "¿Cómo te sentís antes de empezar a entrenar?"}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Legend / Info bar */}
        <div className="px-5 py-2.5 bg-slate-950/40 border-b border-slate-800/50 flex items-center justify-between text-[11px] text-slate-400 flex-shrink-0">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-red-500" /> 1: Muy malo
          </span>
          <span className="font-bold text-slate-500">Escala 1 a 5</span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> 5: Excelente
          </span>
        </div>

        {/* Scrollable Questions List */}
        <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
          {VARIABLES.map((v) => {
            const currentVal = responses[v.key] ?? 3;
            const currentOpt = v.options.find((o) => o.value === currentVal);
            const color = COLOR_MAP[currentVal];

            return (
              <div
                key={v.key}
                className="p-3.5 bg-background-dark/60 rounded-2xl border border-slate-800/80 space-y-2.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">{v.icon}</span>
                    <span className="text-xs font-bold text-white uppercase tracking-wider">{v.title}</span>
                  </div>
                  {currentOpt && (
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${color.badge}`}>
                      {currentOpt.label}
                    </span>
                  )}
                </div>

                {/* 1-5 selector */}
                <div className="grid grid-cols-5 gap-2">
                  {v.options.map((opt) => {
                    const isSelected = currentVal === opt.value;
                    const optColor = COLOR_MAP[opt.value];

                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => handleSelect(v.key, opt.value)}
                        className={`h-11 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-0.5 ${
                          isSelected
                            ? `${optColor.active} scale-105 ring-2 ring-white/20 z-10`
                            : "bg-slate-800/60 hover:bg-slate-800 text-slate-400 border border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        <span className="text-sm leading-none">{opt.value}</span>
                        <span className="text-[8px] opacity-70 truncate px-1 max-w-full font-medium">
                          {opt.label.split(" ")[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Observations */}
          <div className="p-3.5 bg-background-dark/60 rounded-2xl border border-slate-800/80 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-slate-400 text-base">edit_note</span>
              <label className="text-xs font-bold text-slate-300">
                Observaciones o molestias para el kinesiólogo (opcional)
              </label>
            </div>
            <textarea
              disabled={isReadOnly}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Siento una molestia leve en la rodilla al subir escaleras..."
              rows={2}
              className="w-full bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-primary transition-colors resize-none disabled:opacity-60"
            />
          </div>

          {error && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl text-center font-bold">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/60 flex items-center gap-3 flex-shrink-0">
          <div className="hidden sm:flex flex-col">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Score Total</span>
            <span className="text-sm font-black text-primary">{percentage}% ({sum}/25 pts)</span>
          </div>

          <div className="flex-1 flex gap-2 justify-end">
            {!isReadOnly && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors"
              >
                Omitir
              </button>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="flex-1 sm:flex-initial px-6 py-3 bg-gradient-to-r from-primary to-orange-600 hover:opacity-95 text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/25 flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Logo animate className="w-4 h-4 text-white" />
                  <span>Guardando...</span>
                </>
              ) : isReadOnly ? (
                <span>Cerrar</span>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">check_circle</span>
                  <span>Guardar y Comenzar a Entrenar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
