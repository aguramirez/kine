"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import DailyWellnessModal from "@/components/DailyWellnessModal";
import VideoThumbnail from "@/components/VideoThumbnail";
import ExerciseVideoPlayer from "@/components/ExerciseVideoPlayer";
import WeightTracker from "@/components/WeightTracker";
import ExerciseTimer from "@/components/ExerciseTimer";

interface Exercise {
  id: string;
  name: string;
  description: string;
  videoUrl: string | null;
}

interface EjercicioEnDia {
  id: string;
  sets: number;
  reps: number;
  time: string | null;
  exercise: Exercise | null;
  bloque?: string | null;
  peso?: string | null;
  rir?: string | null;
  descanso?: string | null;
  anotaciones?: string | null;
  isEditable?: boolean;
  completedToday?: boolean;
}

interface Dia {
  id: string;
  name: string;
  ejercicios: EjercicioEnDia[];
}

interface Rutina {
  id: string;
  name: string;
  description: string;
  dias: Dia[];
}

interface PacienteData {
  id: string;
  fullName: string;
  dni: string;
  weight?: number | null;
  sessionsCount: number;
  totalSessions: number;
  lastSessionDate: string | null;
  isActive: boolean;
  wellnessDoneToday?: boolean;
  todayWellness?: {
    id: string;
    responses: Record<string, any>;
    totalScore: number;
    createdAt: string;
  } | null;
}


export default function PacienteHomePage() {
  const router = useRouter();
  const [paciente, setPaciente] = useState<PacienteData | null>(null);
  const [rutinas, setRutinas] = useState<Rutina[]>([]);
  const [loading, setLoading] = useState(true);
  const [openRutinaId, setOpenRutinaId] = useState<string | null>(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState<Record<string, number>>({});
  const [sessionLoading, setSessionLoading] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [viewingExercise, setViewingExercise] = useState<EjercicioEnDia | null>(null);
  const [editingField, setEditingField] = useState<"peso" | "rir" | "descanso" | "anotaciones" | null>(null);
  const [tempValue, setTempValue] = useState("");

  // Daily Wellness states
  const [isWellnessOpen, setIsWellnessOpen] = useState(false);
  const [wellnessDone, setWellnessDone] = useState(false);
  const [todayWellnessData, setTodayWellnessData] = useState<any>(null);
  const [isWellnessReadOnly, setIsWellnessReadOnly] = useState(false);

  // Weight tracker collapse state
  const [showWeightSection, setShowWeightSection] = useState(false);
  const [togglingExerciseId, setTogglingExerciseId] = useState<string | null>(null);

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleWellnessSuccess = (createdTest: any) => {
    setWellnessDone(true);
    setTodayWellnessData(createdTest);
    showToast("¡Cuestionario guardado! Buen entrenamiento 💪", "success");
  };

  const fetchProfile = useCallback(async () => {
    try {
      const stored = localStorage.getItem("paciente");
      if (!stored) { router.push("/"); return; }
      const { id } = JSON.parse(stored);

      const res = await fetch(`/api/pacientes/${id}/profile`);
      if (!res.ok) { router.push("/"); return; }

      const data = await res.json();
      setPaciente(data.paciente);
      setRutinas(data.rutinas);

      // Check if session was already done today
      if (data.paciente.lastSessionDate) {
        const last = new Date(data.paciente.lastSessionDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (last >= today) setSessionDone(true);
      }

      // Check daily wellness
      const hasWellness = !!data.paciente.wellnessDoneToday;
      setWellnessDone(hasWellness);
      setTodayWellnessData(data.paciente.todayWellness || null);

      // Auto-open wellness questionnaire before starting training if not done today
      if (!hasWellness) {
        setIsWellnessReadOnly(false);
        setIsWellnessOpen(true);
      }

      // Auto-open first routine
      if (data.rutinas.length > 0) {
        setOpenRutinaId(data.rutinas[0].id);
      }
    } catch {
      router.push("/");
    } finally {
      setLoading(false);
    }
  }, [router]);


  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  useEffect(() => {
    const handlePopState = () => {
      setViewingExercise((prev) => {
        if (prev) return null;
        return prev;
      });
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const openExerciseDetail = (ej: EjercicioEnDia) => {
    window.history.pushState({ exerciseModal: true }, "");
    setViewingExercise(ej);
    setEditingField(null);
    setTempValue("");
  };

  const closeExerciseDetail = () => {
    if (window.history.state?.exerciseModal) {
      window.history.back(); // Triggers popstate
    } else {
      setViewingExercise(null);
    }
  };

  const handleToggleComplete = async (ejId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (togglingExerciseId === ejId) return;
    setTogglingExerciseId(ejId);

    // Determinar estado actual
    let prevCompleted = false;
    for (const r of rutinas) {
      for (const d of r.dias) {
        const found = d.ejercicios.find((x) => x.id === ejId);
        if (found) prevCompleted = !!found.completedToday;
      }
    }
    const nextCompleted = !prevCompleted;

    const applyLocal = (val: boolean) => {
      setRutinas((prev) =>
        prev.map((r) => ({
          ...r,
          dias: r.dias.map((d) => ({
            ...d,
            ejercicios: d.ejercicios.map((item) =>
              item.id === ejId ? { ...item, completedToday: val } : item
            ),
          })),
        }))
      );
      setViewingExercise((prev) =>
        prev && prev.id === ejId ? { ...prev, completedToday: val } : prev
      );
    };

    applyLocal(nextCompleted);

    try {
      const res = await fetch(`/api/rutinas/ejercicios-en-dia/${ejId}/toggle-complete`, {
        method: "POST",
      });
      if (!res.ok) {
        applyLocal(prevCompleted);
        showToast("No se pudo actualizar el ejercicio", "error");
        return;
      }
      const data = await res.json();
      applyLocal(!!data.completed);
    } catch {
      applyLocal(prevCompleted);
      showToast("Error de conexión", "error");
    } finally {
      setTogglingExerciseId(null);
    }
  };

  const handleSaveField = async (field: "peso" | "rir" | "descanso" | "anotaciones") => {
    if (!viewingExercise) return;
    try {
      const updatedFields = {
        peso: field === "peso" ? tempValue.trim() : (viewingExercise.peso || ""),
        rir: field === "rir" ? tempValue.trim() : (viewingExercise.rir || ""),
        descanso: field === "descanso" ? tempValue.trim() : (viewingExercise.descanso || ""),
        anotaciones: field === "anotaciones" ? tempValue.trim() : (viewingExercise.anotaciones || ""),
      };

      const res = await fetch(`/api/rutinas/ejercicios-en-dia/${viewingExercise.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedFields),
      });

      if (res.ok) {
        const updated = await res.json();
        setRutinas((prevRutinas) =>
          prevRutinas.map((r) => ({
            ...r,
            dias: r.dias.map((d) => ({
              ...d,
              ejercicios: d.ejercicios.map((ej) =>
                ej.id === viewingExercise.id
                  ? {
                      ...ej,
                      [field]: updated[field],
                    }
                  : ej
              ),
            })),
          }))
        );
        setViewingExercise((prev) =>
          prev
            ? {
                ...prev,
                [field]: updated[field],
              }
            : null
        );
        setEditingField(null);
        showToast("Campo actualizado ✓", "success");
      } else {
        const data = await res.json();
        showToast(data.error || "Error al guardar cambios", "error");
      }
    } catch {
      showToast("Error de conexión", "error");
    }
  };

  const handleFinishSession = async () => {
    if (!paciente || sessionDone) return;
    setSessionLoading(true);
    try {
      const res = await fetch(`/api/pacientes/${paciente.id}/session`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Error al registrar sesión", "error");
        return;
      }
      setPaciente((prev) =>
        prev ? { ...prev, sessionsCount: data.sessionsCount } : prev
      );
      setSessionDone(true);
      showToast("¡Sesión finalizada! 💪", "success");
    } catch {
      showToast("Error de conexión", "error");
    } finally {
      setSessionLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("paciente");
    router.push("/");
  };

  const getFirstName = (fullName: string) => fullName.split(" ")[0];

  const sessionProgress =
    paciente && paciente.totalSessions > 0
      ? Math.min(Math.round((paciente.sessionsCount / paciente.totalSessions) * 100), 100)
      : 0;

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Logo animate className="w-12 h-12 text-primary" />
          <p className="text-sm text-slate-400 font-medium">Cargando tu rutina...</p>
        </div>
      </div>
    );
  }

  if (!paciente) return null;

  return (
    <>
      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Greeting & Session Progress */}
        <section className="px-4 pt-6 pb-5">
          <h1 className="text-white text-2xl font-black mb-1">
            Hola, {getFirstName(paciente.fullName)} 👋
          </h1>
          <p className="text-slate-400 text-sm mb-5">
            {sessionDone
              ? "¡Ya completaste tu sesión de hoy!"
              : "Revisá tu rutina y completá tu sesión"}
          </p>

          {/* Session Progress Card */}
          <div className="bg-card-dark p-4 rounded-2xl border border-slate-800">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">
                  trending_up
                </span>
                <span className="text-sm font-bold text-white">
                  Progreso de Sesiones
                </span>
              </div>
              <span className="text-sm font-bold text-primary">
                {paciente.sessionsCount}
                {paciente.totalSessions > 0
                  ? ` / ${paciente.totalSessions}`
                  : ""}
              </span>
            </div>
            <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-primary to-orange-500 h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: `${sessionProgress}%` }}
              />
            </div>
            {paciente.totalSessions > 0 && (
              <p className="text-xs text-slate-500 mt-2">
                {paciente.totalSessions - paciente.sessionsCount > 0
                  ? `Te faltan ${paciente.totalSessions - paciente.sessionsCount} sesiones`
                  : "🎉 ¡Completaste todas las sesiones!"}
              </p>
            )}
            {paciente.totalSessions === 0 && (
              <p className="text-xs text-slate-500 mt-2">
                Tu kinesiólogo no definió un total de sesiones aún
              </p>
            )}
          </div>

          {/* Daily Wellness Card / Banner */}
          {!wellnessDone ? (
            <div
              onClick={() => {
                setIsWellnessReadOnly(false);
                setIsWellnessOpen(true);
              }}
              className="mt-3.5 p-4 bg-gradient-to-r from-orange-500/15 via-primary/10 to-amber-500/10 border border-primary/30 rounded-2xl cursor-pointer hover:border-primary/50 transition-all flex items-center justify-between group shadow-lg shadow-primary/5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary/20 text-primary flex items-center justify-center font-bold flex-shrink-0 animate-pulse">
                  <span className="material-symbols-outlined text-xl">self_improvement</span>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-white group-hover:text-primary transition-colors flex items-center gap-1.5">
                    Wellness Diario Pendiente
                    <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    Completá cómo te sentís hoy antes de entrenar
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-white text-[11px] font-bold rounded-xl shadow-md shadow-primary/20 flex-shrink-0 transition-transform group-hover:scale-105">
                Responder
              </span>
            </div>
          ) : (
            <div
              onClick={() => {
                setIsWellnessReadOnly(true);
                setIsWellnessOpen(true);
              }}
              className="mt-3.5 p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl cursor-pointer hover:bg-emerald-500/15 transition-all flex items-center justify-between group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-lg">check_circle</span>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white group-hover:text-emerald-400 transition-colors">
                    Wellness de Hoy Registrado
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Puntaje: <span className="text-emerald-400 font-bold">{todayWellnessData?.totalScore ?? 100}%</span> · Toca para ver respuestas
                  </p>
                </div>
              </div>
              <span className="material-symbols-outlined text-slate-500 group-hover:text-emerald-400 text-lg transition-colors">
                chevron_right
              </span>
            </div>
          )}

          {/* Body Weight Tracker Card (collapsible) */}
          <div className="mt-3.5 bg-card-dark border border-slate-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowWeightSection((prev) => !prev)}
              className="w-full p-3.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-xl">monitor_weight</span>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white flex items-center gap-2">
                    Mi Peso Corporal
                    {paciente.weight != null && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400">
                        {paciente.weight} kg
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {showWeightSection ? "Ocultar gráfico y registro" : "Registrar peso y ver evolución"}
                  </p>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-slate-400 transition-transform duration-200 ${
                  showWeightSection ? "rotate-180" : ""
                }`}
              >
                expand_more
              </span>
            </button>
            {showWeightSection && (
              <div className="px-3.5 pb-4 pt-1 border-t border-slate-800">
                <WeightTracker
                  pacienteId={paciente.id}
                  role="PACIENTE"
                  compact
                  onWeightUpdated={(latest) =>
                    setPaciente((prev) =>
                      prev && prev.weight !== latest ? { ...prev, weight: latest } : prev
                    )
                  }
                />
              </div>
            )}
          </div>
        </section>

        {/* Routine Section */}
        <section className="px-4 pb-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-white">Tu Plan Actual</h3>
            {rutinas.length > 0 && (
              <span className="text-[10px] font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-lg uppercase tracking-wider">
                {rutinas.length} {rutinas.length === 1 ? "rutina" : "rutinas"}
              </span>
            )}
          </div>

          {rutinas.length === 0 ? (
            <div className="bg-card-dark rounded-2xl border border-slate-800 p-8 text-center">
              <span className="material-symbols-outlined text-4xl text-slate-600 mb-3 block">
                fitness_center
              </span>
              <p className="text-sm text-slate-400 font-medium">
                Aún no tenés una rutina asignada
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Tu kinesiólogo te asignará una pronto
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {rutinas.map((rutina) => {
                const isOpen = openRutinaId === rutina.id;
                const dayIdx = selectedDayIndex[rutina.id] || 0;
                const currentDay = rutina.dias[dayIdx];

                return (
                  <div
                    key={rutina.id}
                    className={`bg-card-dark rounded-2xl border overflow-hidden transition-all duration-300 ${
                      isOpen
                        ? "border-primary/30"
                        : "border-slate-800"
                    }`}
                  >
                    {/* Routine header */}
                    <button
                      onClick={() =>
                        setOpenRutinaId(isOpen ? null : rutina.id)
                      }
                      className="w-full flex items-center justify-between p-4 text-left"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-primary text-lg">
                            fitness_center
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">
                            {rutina.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {rutina.dias.length}{" "}
                            {rutina.dias.length === 1 ? "día" : "días"} ·{" "}
                            {rutina.dias.reduce(
                              (acc, d) => acc + d.ejercicios.length,
                              0
                            )}{" "}
                            ejercicios
                          </p>
                        </div>
                      </div>
                      <span
                        className={`material-symbols-outlined text-slate-500 transition-transform duration-300 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      >
                        expand_more
                      </span>
                    </button>

                    {/* Expanded content */}
                    {isOpen && (
                      <div className="px-4 pb-4 pt-0 animate-[fadeIn_0.2s_ease-out]">
                        {/* Day tabs */}
                        {rutina.dias.length > 0 && (
                          <div className="flex gap-2 overflow-x-auto pb-3 no-scrollbar -mx-1 px-1">
                            {rutina.dias.map((dia, idx) => (
                              <button
                                key={dia.id}
                                onClick={() =>
                                  setSelectedDayIndex({
                                    ...selectedDayIndex,
                                    [rutina.id]: idx,
                                  })
                                }
                                className={`whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex-shrink-0 ${
                                  dayIdx === idx
                                    ? "bg-primary text-white shadow-lg shadow-primary/20"
                                    : "bg-slate-800 text-slate-400 hover:text-slate-300"
                                }`}
                              >
                                {dia.name}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Exercises */}
                        {currentDay ? (
                          <div className="space-y-2.5">
                            {currentDay.ejercicios.length === 0 ? (
                              <p className="text-xs text-slate-500 text-center py-4">
                                No hay ejercicios para este día
                              </p>
                            ) : (
                              currentDay.ejercicios.map((ej) => {
                                const isDone = !!ej.completedToday;
                                return (
                                  <div
                                    key={ej.id}
                                    className={`w-full flex items-center gap-2.5 p-3 transition-all border rounded-xl text-left group ${
                                      isDone
                                        ? "bg-emerald-500/[0.06] border-emerald-500/30"
                                        : "bg-background-dark/50 hover:bg-white/[0.03] border-slate-800"
                                    }`}
                                  >
                                    {/* Checkbox independiente (evita <button> anidado) */}
                                    <button
                                      type="button"
                                      onClick={(e) => handleToggleComplete(ej.id, e)}
                                      disabled={togglingExerciseId === ej.id}
                                      aria-label={isDone ? "Desmarcar ejercicio" : "Marcar ejercicio como realizado"}
                                      className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center flex-shrink-0 transition-all cursor-pointer ${
                                        isDone
                                          ? "bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                                          : "border-slate-600 hover:border-primary text-transparent"
                                      }`}
                                    >
                                      <span className="material-symbols-outlined text-base font-bold">check</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => openExerciseDetail(ej)}
                                      className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                                    >
                                      {/* Video thumbnail or icon */}
                                      <div className="w-12 h-12 rounded-xl bg-slate-800 flex-shrink-0 flex items-center justify-center overflow-hidden relative border border-slate-700">
                                        {ej.exercise?.videoUrl ? (
                                          <VideoThumbnail
                                            videoUrl={ej.exercise.videoUrl}
                                            alt={ej.exercise.name || "Ejercicio"}
                                            imgClassName={`w-full h-full object-cover transition-opacity ${
                                              isDone ? "opacity-40" : "opacity-60 group-hover:opacity-80"
                                            }`}
                                            playButtonSize="sm"
                                          />
                                        ) : (
                                          <span className="material-symbols-outlined text-slate-500 text-xl">
                                            fitness_center
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <h4
                                          className={`text-sm font-bold truncate transition-colors ${
                                            isDone
                                              ? "text-emerald-300 line-through decoration-emerald-500/60"
                                              : "text-white group-hover:text-primary"
                                          }`}
                                        >
                                          {ej.exercise?.name || "Ejercicio"}
                                        </h4>
                                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                          {ej.bloque && (
                                            <span className="text-[10px] text-orange-400 font-bold bg-orange-500/10 px-1.5 py-0.5 rounded">
                                              {ej.bloque}
                                            </span>
                                          )}
                                          <span className="text-[11px] text-slate-400 font-medium bg-slate-800/50 px-1.5 py-0.5 rounded">
                                            {ej.sets} <span className="text-slate-500">sets</span>
                                          </span>
                                          <span className="text-[11px] text-slate-400 font-medium bg-slate-800/50 px-1.5 py-0.5 rounded">
                                            {ej.reps} <span className="text-slate-500">reps</span>
                                          </span>
                                          {ej.time && (
                                            <span className="text-[11px] text-primary font-bold bg-primary/10 px-1.5 py-0.5 rounded">
                                              {ej.time}
                                            </span>
                                          )}
                                          {ej.peso && (
                                            <span className="text-[11px] text-blue-400 font-bold bg-blue-500/10 px-1.5 py-0.5 rounded">
                                              🏋️ {ej.peso}
                                            </span>
                                          )}
                                          {ej.rir && (
                                            <span className="text-[11px] text-purple-400 font-bold bg-purple-500/10 px-1.5 py-0.5 rounded">
                                              🎯 RIR {ej.rir}
                                            </span>
                                          )}
                                          {ej.descanso && (
                                            <span className="text-[11px] text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                              ⏱️ {ej.descanso}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-slate-600 group-hover:text-primary transition-colors">
                                        <span className="material-symbols-outlined text-lg">chevron_right</span>
                                      </div>
                                    </button>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 text-center py-4">
                            Seleccioná un día
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Actions — sticky */}
      <div className="p-4 border-t border-slate-800/50 bg-background-dark/80 backdrop-blur-md space-y-3 flex-shrink-0">
        {/* Finish Session Button */}
        <button
          onClick={handleFinishSession}
          disabled={sessionLoading || sessionDone}
          className={`w-full py-4 font-bold rounded-2xl flex items-center justify-center gap-2.5 text-sm transition-all duration-300 ${
            sessionDone
              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 cursor-default"
              : "bg-gradient-to-r from-primary to-orange-600 text-white shadow-xl shadow-primary/25 hover:shadow-primary/40 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
          }`}
        >
          {sessionLoading ? (
            <>
              <Logo animate className="w-5 h-5 text-current" />
              <span>Registrando...</span>
            </>
          ) : sessionDone ? (
            <>
              <span className="material-symbols-outlined text-lg">
                check_circle
              </span>
              <span>Sesión de Hoy Completada ✓</span>
            </>
          ) : (
            <>
              <span className="material-symbols-outlined text-lg">
                task_alt
              </span>
              <span>Terminar Sesión de Hoy</span>
            </>
          )}
        </button>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="w-full py-3 bg-red-950/50 hover:bg-red-900/50 text-red-400 font-bold rounded-2xl flex items-center justify-center gap-2 text-sm transition-all border border-red-900/30"
        >
          <span className="material-symbols-outlined text-sm">logout</span>
          <span>Cerrar Sesión</span>
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-5 py-3.5 rounded-2xl text-sm font-bold shadow-2xl animate-[slideDown_0.3s_ease-out] ${
            toast.type === "success"
              ? "bg-emerald-500 text-white shadow-emerald-500/30"
              : "bg-red-500 text-white shadow-red-500/30"
          }`}
        >
          <span className="material-symbols-outlined text-lg">
            {toast.type === "success" ? "check_circle" : "error"}
          </span>
          {toast.message}
        </div>
      )}

      {/* Exercise Modal */}
      {viewingExercise && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-card-dark animate-[fadeIn_0.2s_ease-out]">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-background-dark shrink-0 shadow-sm z-10 relative">
            <h3 className="text-white font-bold text-lg truncate pr-4">{viewingExercise.exercise?.name || "Detalle"}</h3>
            <button 
              onClick={closeExerciseDetail} 
              className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition-colors shrink-0"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto">
            {/* Video or Icon */}
            {viewingExercise.exercise?.videoUrl ? (
              <div className="w-full aspect-video bg-black flex items-center justify-center">
                <ExerciseVideoPlayer
                  videoUrl={viewingExercise.exercise.videoUrl}
                  autoPlay
                  controlsList="nodownload"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-full aspect-video bg-slate-800/50 flex flex-col items-center justify-center gap-3 border-b border-slate-800">
                <div className="w-16 h-16 rounded-2xl bg-slate-800 flex items-center justify-center">
                  <span className="material-symbols-outlined text-4xl text-slate-500">fitness_center</span>
                </div>
                <p className="text-slate-500 font-medium text-sm">Sin video demostrativo</p>
              </div>
            )}

            {/* Bloque badge */}
            {viewingExercise.bloque && (
              <div className="px-5 pt-5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/10 text-orange-400 font-extrabold text-xs uppercase tracking-wider">
                  <span className="material-symbols-outlined text-xs">grid_view</span>
                  Bloque: {viewingExercise.bloque}
                </span>
              </div>
            )}

            {/* Content */}
            <div className="p-5 space-y-6">
              {/* Mark completed toggle */}
              <button
                type="button"
                onClick={(e) => handleToggleComplete(viewingExercise.id, e)}
                disabled={togglingExerciseId === viewingExercise.id}
                className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  viewingExercise.completedToday
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                    : "bg-slate-800/60 border-slate-700 text-white hover:border-primary/50"
                }`}
              >
                <span className="material-symbols-outlined text-lg">
                  {viewingExercise.completedToday ? "check_box" : "check_box_outline_blank"}
                </span>
                {viewingExercise.completedToday
                  ? "Ejercicio realizado hoy ✓"
                  : "Marcar ejercicio como realizado"}
              </button>

              {/* Countdown Timer (si el ejercicio tiene un tiempo parseable) */}
              <ExerciseTimer timeString={viewingExercise.time} />

              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-800/30 rounded-xl p-3 flex flex-col items-center justify-center text-center border border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-500 mb-1">Series</span>
                  <span className="text-xl font-black text-white">{viewingExercise.sets}</span>
                </div>
                <div className="bg-slate-800/30 rounded-xl p-3 flex flex-col items-center justify-center text-center border border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-500 mb-1">Repeticiones</span>
                  <span className="text-xl font-black text-white">{viewingExercise.reps}</span>
                </div>
                <div className="bg-primary/5 rounded-xl p-3 flex flex-col items-center justify-center text-center border border-primary/20">
                  <span className="text-[10px] uppercase font-bold text-primary/80 mb-1">Tiempo</span>
                  <span className="text-xl font-black text-primary">{viewingExercise.time || "—"}</span>
                </div>
              </div>

              {/* Session parameters (Peso, RIR, Descanso) */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">tune</span>
                  Parámetros de ejecución
                </h4>
                <div className="bg-slate-800/30 rounded-xl divide-y divide-slate-800 border border-slate-800 overflow-hidden">
                  {/* PESO ROW */}
                  <div className="p-4 flex items-center justify-between min-h-[56px]">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-slate-500 text-lg">weight</span>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-500 block leading-tight">Peso</span>
                        {editingField === "peso" ? (
                          <div className="flex items-center gap-2 mt-1">
                            <input
                              type="text"
                              value={tempValue}
                              onChange={(e) => setTempValue(e.target.value)}
                              className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white font-semibold outline-none focus:ring-1 focus:ring-primary w-28"
                              placeholder="Ej: 2kg"
                              autoFocus
                            />
                            <button 
                              onClick={() => handleSaveField("peso")} 
                              className="p-1 bg-primary text-white rounded-md hover:bg-primary/90 flex items-center justify-center"
                              title="Guardar"
                            >
                              <span className="material-symbols-outlined text-sm">check</span>
                            </button>
                            <button 
                              onClick={() => setEditingField(null)} 
                              className="p-1 bg-slate-800 text-slate-400 rounded-md hover:bg-slate-700 flex items-center justify-center"
                              title="Cancelar"
                            >
                              <span className="material-symbols-outlined text-sm">close</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm font-bold text-white mt-0.5 block">{viewingExercise.peso || "—"}</span>
                        )}
                      </div>
                    </div>
                    {viewingExercise.isEditable && editingField !== "peso" && (
                      <button
                        onClick={() => { setEditingField("peso"); setTempValue(viewingExercise.peso || ""); }}
                        className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                        title="Editar Peso"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>
                    )}
                  </div>

                  {/* RIR ROW */}
                  <div className="p-4 flex items-center justify-between min-h-[56px]">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-slate-500 text-lg">track_changes</span>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-500 block leading-tight">RIR</span>
                        {editingField === "rir" ? (
                          <div className="flex items-center gap-2 mt-1">
                            <input
                              type="text"
                              value={tempValue}
                              onChange={(e) => setTempValue(e.target.value)}
                              className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white font-semibold outline-none focus:ring-1 focus:ring-primary w-28"
                              placeholder="Ej: 2"
                              autoFocus
                            />
                            <button 
                              onClick={() => handleSaveField("rir")} 
                              className="p-1 bg-primary text-white rounded-md hover:bg-primary/90 flex items-center justify-center"
                              title="Guardar"
                            >
                              <span className="material-symbols-outlined text-sm">check</span>
                            </button>
                            <button 
                              onClick={() => setEditingField(null)} 
                              className="p-1 bg-slate-800 text-slate-400 rounded-md hover:bg-slate-700 flex items-center justify-center"
                              title="Cancelar"
                            >
                              <span className="material-symbols-outlined text-sm">close</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm font-bold text-white mt-0.5 block">{viewingExercise.rir || "—"}</span>
                        )}
                      </div>
                    </div>
                    {viewingExercise.isEditable && editingField !== "rir" && (
                      <button
                        onClick={() => { setEditingField("rir"); setTempValue(viewingExercise.rir || ""); }}
                        className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                        title="Editar RIR"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>
                    )}
                  </div>

                  {/* DESCANSO ROW */}
                  <div className="p-4 flex items-center justify-between min-h-[56px]">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-slate-500 text-lg">hourglass_empty</span>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-500 block leading-tight">Descanso</span>
                        {editingField === "descanso" ? (
                          <div className="flex items-center gap-2 mt-1">
                            <input
                              type="text"
                              value={tempValue}
                              onChange={(e) => setTempValue(e.target.value)}
                              className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white font-semibold outline-none focus:ring-1 focus:ring-primary w-28"
                              placeholder="Ej: 2min"
                              autoFocus
                            />
                            <button 
                              onClick={() => handleSaveField("descanso")} 
                              className="p-1 bg-primary text-white rounded-md hover:bg-primary/90 flex items-center justify-center"
                              title="Guardar"
                            >
                              <span className="material-symbols-outlined text-sm">check</span>
                            </button>
                            <button 
                              onClick={() => setEditingField(null)} 
                              className="p-1 bg-slate-800 text-slate-400 rounded-md hover:bg-slate-700 flex items-center justify-center"
                              title="Cancelar"
                            >
                              <span className="material-symbols-outlined text-sm">close</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm font-bold text-white mt-0.5 block">{viewingExercise.descanso || "—"}</span>
                        )}
                      </div>
                    </div>
                    {viewingExercise.isEditable && editingField !== "descanso" && (
                      <button
                        onClick={() => { setEditingField("descanso"); setTempValue(viewingExercise.descanso || ""); }}
                        className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                        title="Editar Descanso"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Anotaciones / Indicaciones */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">sticky_note_2</span>
                    Anotaciones / Indicaciones
                  </h4>
                  {viewingExercise.isEditable && editingField !== "anotaciones" && (
                    <button
                      onClick={() => { setEditingField("anotaciones"); setTempValue(viewingExercise.anotaciones || ""); }}
                      className="p-1 px-2.5 text-xs text-primary bg-primary/10 hover:bg-primary/20 rounded-lg transition-all flex items-center gap-1 font-bold"
                    >
                      <span className="material-symbols-outlined text-sm">edit</span>
                      Editar
                    </button>
                  )}
                </div>

                {editingField === "anotaciones" ? (
                  <div className="space-y-2 bg-slate-800/30 p-4 rounded-xl border border-slate-800">
                    <textarea
                      rows={3}
                      value={tempValue}
                      onChange={(e) => setTempValue(e.target.value)}
                      className="w-full p-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white outline-none focus:ring-1 focus:ring-primary resize-none"
                      placeholder="Escribí tus anotaciones de este ejercicio..."
                      autoFocus
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setEditingField(null)}
                        className="px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-lg font-bold transition-all"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={() => handleSaveField("anotaciones")}
                        className="px-3 py-1.5 text-xs bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs">check</span>
                        Guardar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-800/30 rounded-xl p-4 border border-slate-800">
                    {viewingExercise.anotaciones ? (
                      <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                        {viewingExercise.anotaciones}
                      </p>
                    ) : (
                      <p className="text-slate-500 text-sm italic text-center py-1">
                        Sin anotaciones adicionales.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Description */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">description</span>
                  Descripción del ejercicio
                </h4>
                <div className="bg-slate-800/30 rounded-xl p-4 border border-slate-800">
                  {viewingExercise.exercise?.description ? (
                    <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                      {viewingExercise.exercise.description}
                    </p>
                  ) : (
                    <p className="text-slate-500 text-sm italic text-center py-1">
                      Este ejercicio no tiene descripción detallada.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Daily Wellness Modal */}
      {paciente && (
        <DailyWellnessModal
          pacienteId={paciente.id}
          isOpen={isWellnessOpen}
          onClose={() => setIsWellnessOpen(false)}
          onSuccess={handleWellnessSuccess}
          initialResponses={todayWellnessData?.responses}
          isReadOnly={isWellnessReadOnly}
        />
      )}

      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideDown {
          from { opacity: 0; transform: translate(-50%, -16px) scale(0.97); }
          to { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </>
  );
}
