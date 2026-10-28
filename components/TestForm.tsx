"use client";

import { useState, useEffect, useMemo } from "react";
import { TestType, getTestDefinition, calculateScores } from "@/lib/test-definitions";

interface TestFormProps {
  pacienteId: string;
  testType: TestType;
  onSave: () => void;
  onCancel: () => void;
}

export default function TestForm({ pacienteId, testType, onSave, onCancel }: TestFormProps) {
  const def = getTestDefinition(testType);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [activeModules, setActiveModules] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Initialize responses
  useEffect(() => {
    const initial: Record<string, any> = {};
    def.items.forEach(item => {
      // Don't auto-fill optional modules unless activated
      if (!item.isOptional) {
        initial[item.id] = def.scale.values[0];
      }
    });
    setResponses(initial);
    setActiveModules({});
    setNotes("");
  }, [testType, def]);

  const handleResponse = (id: string, value: number) => {
    setResponses(prev => ({ ...prev, [id]: value }));
  };

  const toggleModule = (subScaleKey: string) => {
    setActiveModules(prev => {
      const willEnable = !prev[subScaleKey];
      if (!willEnable) {
        // Remove responses of this optional module
        setResponses(curr => {
          const updated = { ...curr };
          def.items.filter(it => it.subScale === subScaleKey).forEach(it => {
            delete updated[it.id];
          });
          return updated;
        });
      } else {
        // Initialize responses for this module to first scale value
        setResponses(curr => {
          const updated = { ...curr };
          def.items.filter(it => it.subScale === subScaleKey).forEach(it => {
            updated[it.id] = def.scale.values[0];
          });
          return updated;
        });
      }
      return { ...prev, [subScaleKey]: willEnable };
    });
  };

  // Live Score calculation
  const liveScores = useMemo(() => {
    try {
      return calculateScores(testType, responses);
    } catch {
      return { total: 0 };
    }
  }, [testType, responses]);

  const handleSave = async () => {
    setSaving(true);
    setError("");

    try {
      const payloadResponses = {
        ...responses,
        ...(testType === 'WELLNESS' && notes.trim() ? { notes: notes.trim() } : {}),
      };

      const scores = calculateScores(testType, payloadResponses);
      
      const res = await fetch(`/api/pacientes/${pacienteId}/tests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testType,
          responses: payloadResponses,
          totalScore: Math.round(scores.total),
          subScores: scores
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Error al guardar");
      }
      
      onSave();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setSaving(false);
    }
  };

  // Subscale divider tracking
  let lastSubScale = "";

  return (
    <div className="space-y-6">
      {/* Test Header with Live Score Preview */}
      <div className="bg-primary/5 p-4 rounded-2xl border border-primary/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black px-2 py-0.5 rounded-md bg-primary/20 text-primary uppercase">
              {def.category}
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{def.title}</h3>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 max-w-xl">{def.description}</p>
        </div>

        {/* Live Score Counter */}
        <div className="bg-white dark:bg-card-dark px-3.5 py-2 rounded-xl border border-primary/20 flex flex-col items-center flex-shrink-0 shadow-sm">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Score en vivo</span>
          <span className="text-sm font-black text-primary">
            {testType === 'ACL_RSI' || testType === 'SPADI' || testType === 'WELLNESS' || testType === 'WOMAC' || testType === 'QUICKDASH' || testType === 'DASH'
              ? `${liveScores.total}%`
              : `${liveScores.total} pts`}
          </span>
          {/* Optional Module scores preview */}
          {liveScores.trabajo !== undefined && activeModules.trabajo && (
            <span className="text-[9px] text-slate-400 mt-0.5">Trabajo: <b className="text-primary">{liveScores.trabajo}%</b></span>
          )}
          {liveScores.deportes !== undefined && activeModules.deportes && (
            <span className="text-[9px] text-slate-400">Deportes: <b className="text-primary">{liveScores.deportes}%</b></span>
          )}
        </div>
      </div>

      {/* Items List */}
      <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-2 custom-scrollbar">
        {def.items.map((item, idx) => {
          const isNewSubscale = item.subScale && item.subScale !== lastSubScale;
          const subScaleInfo = item.subScale ? def.subScales?.[item.subScale] : null;
          if (item.subScale) {
            lastSubScale = item.subScale;
          }

          const isModuleActive = !item.isOptional || !!activeModules[item.subScale!];

          // If this is the start of an optional module, render the toggle card
          const renderOptionalModuleHeader = isNewSubscale && item.isOptional && subScaleInfo;

          // If the module is not active and this is not the first item of that module, skip rendering question
          if (item.isOptional && !isModuleActive) {
            if (renderOptionalModuleHeader) {
              return (
                <div key={item.subScale} className="p-4 bg-slate-50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-base">
                        {item.subScale === 'trabajo' ? 'work' : 'sports_tennis'}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        {subScaleInfo.name}
                      </h4>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {item.subScale === 'trabajo' 
                        ? 'Si el paciente no trabaja o no realiza tareas de casa, puede pasar por alto esta sección.' 
                        : 'Si el paciente no hace deportes ni toca un instrumento, puede pasar por alto esta sección.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleModule(item.subScale!)}
                    className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-xs font-bold flex items-center gap-1 transition-colors flex-shrink-0"
                  >
                    <span className="material-symbols-outlined text-sm">add</span>
                    Evaluar módulo
                  </button>
                </div>
              );
            }
            return null;
          }

          return (
            <div key={item.id} className="space-y-3">
              {/* Optional Section Divider */}
              {isNewSubscale && subScaleInfo && (
                <div className="pt-2 pb-1">
                  <div className="flex items-center justify-between bg-primary/10 px-3.5 py-2 rounded-xl border border-primary/20">
                    <div className="flex items-center gap-2 text-xs font-bold text-primary">
                      <span className="material-symbols-outlined text-sm">
                        {item.subScale === 'trabajo' ? 'work' : item.subScale === 'deportes' ? 'sports_tennis' : 'folder_open'}
                      </span>
                      <span>{subScaleInfo.name}</span>
                    </div>

                    {item.isOptional && (
                      <button
                        type="button"
                        onClick={() => toggleModule(item.subScale!)}
                        className="text-[10px] text-slate-400 hover:text-red-400 transition-colors font-bold underline"
                      >
                        Omitir módulo
                      </button>
                    )}
                  </div>
                  {item.isOptional && (
                    <p className="text-[11px] text-slate-500 italic mt-1.5 px-1">
                      {item.subScale === 'trabajo' ? '¿Tuvo Ud. alguna dificultad...' : '¿Tuvo alguna dificultad...'}
                    </p>
                  )}
                </div>
              )}

              <div className="p-4 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-slate-800 rounded-2xl">
                <div className="flex gap-3 mb-2.5">
                  <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                    {idx + 1}
                  </span>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                    {item.label}
                  </p>
                </div>

                {/* Scale labels ABOVE for segmented scales */}
                {def.scale.segments <= 7 && (
                  <div className="flex gap-1 mb-2 px-0.5">
                    {(item.optionsLabels || def.scale.labels).map((label, lIdx) => (
                      <div 
                        key={lIdx} 
                        className="flex-1 text-[8px] sm:text-[9px] leading-[11px] text-slate-500 dark:text-slate-400 text-center flex items-end justify-center min-h-[24px] px-0.5 font-medium"
                      >
                        {label}
                      </div>
                    ))}
                  </div>
                )}

                {/* Segmented Selector */}
                <div className="flex gap-1.5">
                  {def.scale.values.map((val, vIdx) => {
                    const isSelected = responses[item.id] === val;

                    return (
                      <button
                        key={vIdx}
                        type="button"
                        onClick={() => handleResponse(item.id, val)}
                        className={`flex-1 min-h-[38px] py-1.5 px-1 rounded-xl text-xs font-black transition-all flex items-center justify-center ${
                          isSelected 
                            ? 'bg-primary text-white shadow-lg shadow-primary/20 scale-105 z-10 ring-2 ring-primary/30' 
                            : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-primary/40'
                        }`}
                      >
                        <span>{val}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Scale labels BELOW for 0-10 continuous scales (ACL-RSI, SPADI) */}
                {def.scale.segments > 7 && (
                  <div className="flex justify-between mt-2 px-1 gap-2">
                    <span className="text-[10px] text-primary font-bold">
                      {item.optionsLabels?.[0] || def.scale.labels[0]}
                    </span>
                    <span className="text-[10px] text-primary font-bold text-right">
                      {item.optionsLabels?.[item.optionsLabels.length - 1] || def.scale.labels[1]}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Observations input for Wellness */}
        {testType === 'WELLNESS' && (
          <div className="p-4 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-primary">edit_note</span>
              Observaciones del paciente (opcional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anotaciones clínicas, comentarios del paciente o factores a considerar..."
              rows={2}
              className="w-full bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-primary transition-colors resize-none"
            />
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-500 text-center font-bold bg-red-500/10 p-2.5 rounded-xl border border-red-500/20">{error}</p>}

      <div className="flex gap-3">
        <button 
          type="button"
          onClick={onCancel}
          className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-bold transition-colors"
        >
          Cancelar
        </button>
        <button 
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex-1 py-3.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          {saving ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <span className="material-symbols-outlined text-lg">save</span>
          )}
          {saving ? 'Guardando...' : 'Guardar Evaluación'}
        </button>
      </div>
    </div>
  );
}
