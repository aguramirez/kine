"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import Logo from "@/components/Logo";

interface PesoRegistro {
  id: string;
  pacienteId: string;
  weight: number;
  recordedAt: string;
  notes: string | null;
  recordedBy: string | null;
  createdAt: string;
}

interface WeightTrackerProps {
  pacienteId: string;
  role: "ADMIN" | "PACIENTE";
  onWeightUpdated?: (latestWeight: number | null) => void;
  compact?: boolean;
}

function getTodayDateInputAR(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${d}`;
}

function formatDateShort(dateString: string): string {
  const d = new Date(dateString);
  return d.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

function formatDateFull(dateString: string): string {
  const d = new Date(dateString);
  return d.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

export default function WeightTracker({
  pacienteId,
  role,
  onWeightUpdated,
  compact = false,
}: WeightTrackerProps) {
  const [registros, setRegistros] = useState<PesoRegistro[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [weightInput, setWeightInput] = useState("");
  const [dateInput, setDateInput] = useState(getTodayDateInputAR);
  const [notesInput, setNotesInput] = useState("");

  const onWeightUpdatedRef = useRef(onWeightUpdated);
  useEffect(() => {
    onWeightUpdatedRef.current = onWeightUpdated;
  }, [onWeightUpdated]);

  const fetchPesos = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/pesos`);
      if (res.ok) {
        const data: PesoRegistro[] = await res.json();
        setRegistros(data);
        const latest = data.length > 0 ? data[data.length - 1].weight : null;
        onWeightUpdatedRef.current?.(latest);
      }
    } catch {
      setError("Error al cargar el historial de peso.");
    } finally {
      setLoading(false);
    }
  }, [pacienteId]);

  useEffect(() => {
    fetchPesos(true);
  }, [fetchPesos]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const normalized = weightInput.replace(",", ".").trim();
    const numericWeight = Number(normalized);
    if (!Number.isFinite(numericWeight) || numericWeight <= 0 || numericWeight > 400) {
      setError("Ingresá un peso válido en kg (ej: 74.5).");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/pesos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weight: numericWeight,
          recordedAt: dateInput || getTodayDateInputAR(),
          notes: notesInput.trim() || null,
          recordedBy: role,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el peso.");
        return;
      }

      setWeightInput("");
      setNotesInput("");
      setDateInput(getTodayDateInputAR());
      setSuccessMsg("Peso registrado correctamente ✓");
      setTimeout(() => setSuccessMsg(""), 3000);
      await fetchPesos();
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (pesoId: string) => {
    if (!confirm("¿Eliminar este registro de peso?")) return;
    setDeletingId(pesoId);
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/pesos/${pesoId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await fetchPesos();
      } else {
        setError("No se pudo eliminar el registro.");
      }
    } catch {
      setError("Error de conexión.");
    } finally {
      setDeletingId(null);
    }
  };

  const chartData = useMemo(() => {
    return registros.map((r, idx) => {
      const prev = idx > 0 ? registros[idx - 1].weight : null;
      const diff = prev !== null ? Math.round((r.weight - prev) * 100) / 100 : null;
      return {
        ...r,
        timestamp: new Date(r.recordedAt).getTime(),
        label: formatDateShort(r.recordedAt),
        fullDate: formatDateFull(r.recordedAt),
        diff,
      };
    });
  }, [registros]);

  const yDomain = useMemo<[number, number]>(() => {
    if (registros.length === 0) return [50, 90];
    const values = registros.map((r) => r.weight);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = Math.max(2, (max - min) * 0.25);
    return [Math.max(0, Math.floor(min - pad)), Math.ceil(max + pad)];
  }, [registros]);

  const latest = registros.length > 0 ? registros[registros.length - 1] : null;
  const first = registros.length > 0 ? registros[0] : null;
  const totalDelta =
    latest && first && registros.length > 1
      ? Math.round((latest.weight - first.weight) * 100) / 100
      : null;

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ payload: (typeof chartData)[number] }> }) => {
    if (!active || !payload || payload.length === 0) return null;
    const item = payload[0].payload;
    return (
      <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-2xl text-xs">
        <p className="text-[10px] font-bold text-primary uppercase tracking-wider mb-1">
          {item.fullDate}
        </p>
        <p className="text-base font-black text-white">{item.weight} kg</p>
        {item.diff !== null && (
          <p
            className={`text-[11px] font-bold mt-0.5 ${
              item.diff === 0
                ? "text-slate-400"
                : item.diff < 0
                ? "text-emerald-400"
                : "text-amber-400"
            }`}
          >
            {item.diff > 0 ? "+" : ""}
            {item.diff} kg vs registro anterior
          </p>
        )}
        {item.notes && (
          <p className="text-[11px] text-slate-300 italic mt-1.5 max-w-[200px]">
            &quot;{item.notes}&quot;
          </p>
        )}
        <p className="text-[10px] text-slate-500 mt-1">
          Registrado por: {item.recordedBy === "PACIENTE" ? "Paciente" : "Kinesiólogo"}
        </p>
      </div>
    );
  };

  return (
    <div className={compact ? "space-y-4" : "space-y-5"}>
      {/* Summary KPIs */}
      {latest && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <p className="text-[10px] uppercase font-bold text-slate-400">Peso actual</p>
            <p className="text-lg font-black text-slate-900 dark:text-white">
              {latest.weight} <span className="text-xs font-bold text-slate-400">kg</span>
            </p>
          </div>
          <div className="bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <p className="text-[10px] uppercase font-bold text-slate-400">Registros</p>
            <p className="text-lg font-black text-primary">{registros.length}</p>
          </div>
          <div className="col-span-2 sm:col-span-1 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <p className="text-[10px] uppercase font-bold text-slate-400">Variación total</p>
            <p
              className={`text-lg font-black ${
                totalDelta === null || totalDelta === 0
                  ? "text-slate-400"
                  : totalDelta < 0
                  ? "text-emerald-500"
                  : "text-amber-500"
              }`}
            >
              {totalDelta === null
                ? "—"
                : `${totalDelta > 0 ? "+" : ""}${totalDelta} kg`}
            </p>
          </div>
        </div>
      )}

      {/* New entry form */}
      <form
        onSubmit={handleSubmit}
        className="bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <span className="material-symbols-outlined text-primary text-base">monitor_weight</span>
          Registrar nuevo peso
        </p>

        {error && (
          <div className="p-2.5 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-bold">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs font-bold">
            {successMsg}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Peso (kg)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder="Ej: 74.5"
              required
              className="w-full px-3 py-2.5 bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Fecha
            </label>
            <input
              type="date"
              value={dateInput}
              max={getTodayDateInputAR()}
              onChange={(e) => setDateInput(e.target.value)}
              required
              className="w-full px-3 py-2.5 bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        <input
          type="text"
          value={notesInput}
          onChange={(e) => setNotesInput(e.target.value)}
          placeholder="Nota opcional (ej: en ayunas, post sesión...)"
          className="w-full px-3 py-2 bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-slate-400"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl text-xs shadow-lg shadow-primary/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
        >
          {saving ? (
            <Logo animate className="w-4 h-4 text-white" />
          ) : (
            <span className="material-symbols-outlined text-base">add_circle</span>
          )}
          {saving ? "Guardando..." : "Guardar Peso"}
        </button>
      </form>

      {/* Chart */}
      {loading && registros.length === 0 ? (
        <div className="py-10 flex justify-center">
          <Logo animate className="w-8 h-8 text-primary" />
        </div>
      ) : registros.length === 0 ? (
        <div className="text-center py-8 px-4 bg-slate-50 dark:bg-white/[0.02] rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
          <span className="material-symbols-outlined text-3xl text-slate-400 mb-2">show_chart</span>
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
            Aún no hay registros de peso
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Cargá el primer registro arriba para comenzar a ver la evolución.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Evolución del Peso Corporal
              </h4>
              <p className="text-[10px] text-slate-400">
                Eje Y: peso (kg) · Eje X: fecha del registro
              </p>
            </div>
          </div>

          <div className={compact ? "h-52 w-full" : "h-64 w-full"}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#888888" opacity={0.12} vertical={false} />
                <XAxis
                  dataKey="timestamp"
                  type="number"
                  scale="time"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={(val) =>
                    new Date(val).toLocaleDateString("es-AR", {
                      day: "2-digit",
                      month: "2-digit",
                      timeZone: "America/Argentina/Buenos_Aires",
                    })
                  }
                  fontSize={10}
                  tick={{ fill: "#888" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={yDomain}
                  unit=" kg"
                  fontSize={10}
                  tick={{ fill: "#888" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="weight"
                  name="Peso (kg)"
                  stroke="#ff6d00"
                  strokeWidth={2.5}
                  dot={{ r: 4.5, strokeWidth: 2, fill: "#ff6d00", stroke: "#fff" }}
                  activeDot={{ r: 6.5, strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {registros.length === 1 && (
            <p className="text-[10px] text-slate-400 text-center italic">
              Agregá un segundo registro en otra fecha para ver la tendencia en línea.
            </p>
          )}
        </div>
      )}

      {/* History list */}
      {registros.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">
            Historial ({registros.length})
          </h4>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {[...registros].reverse().map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-slate-800 rounded-xl"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      {r.weight} kg
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 uppercase">
                      {r.recordedBy === "PACIENTE" ? "Paciente" : "Kine"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatDateFull(r.recordedAt)}
                    {r.notes ? ` · ${r.notes}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(r.id)}
                  disabled={deletingId === r.id}
                  className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all disabled:opacity-50 cursor-pointer flex-shrink-0"
                  title="Eliminar registro"
                >
                  <span className="material-symbols-outlined text-lg">delete</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
