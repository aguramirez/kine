"use client";

import { useEffect } from "react";
import Logo from "@/components/Logo";

interface UnsavedChangesModalProps {
  isOpen: boolean;
  onContinueEditing: () => void;
  onDiscard: () => void;
  onSave?: () => void;
  saving?: boolean;
  title?: string;
  description?: string;
}

export default function UnsavedChangesModal({
  isOpen,
  onContinueEditing,
  onDiscard,
  onSave,
  saving = false,
  title = "¿Seguro que querés salir sin guardar?",
  description = "Tenés cambios sin guardar en este formulario. Si salís ahora, se perderán.",
}: UnsavedChangesModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        e.stopPropagation();
        onContinueEditing();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, onContinueEditing, saving]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-[fadeIn_0.15s_ease-out]"
      onClick={(e) => {
        e.stopPropagation();
        if (!saving) onContinueEditing();
      }}
    >
      <div
        className="bg-white dark:bg-card-dark w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl shadow-black/50 overflow-hidden animate-[slideUp_0.2s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto mb-4 text-amber-500">
            <span className="material-symbols-outlined text-3xl">warning</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            {title}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            {description}
          </p>
        </div>

        <div className="px-6 pb-6 flex flex-col gap-2.5">
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="w-full py-3 bg-primary hover:bg-primary/90 text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? (
                <Logo animate className="w-5 h-5 text-current" />
              ) : (
                <span className="material-symbols-outlined text-lg">save</span>
              )}
              {saving ? "Guardando..." : "Guardar"}
            </button>
          )}
          <div className="flex flex-col-reverse sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onDiscard}
              disabled={saving}
              className="flex-1 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-xl text-sm font-bold transition-all disabled:opacity-50 cursor-pointer"
            >
              Salir sin guardar
            </button>
            <button
              type="button"
              onClick={onContinueEditing}
              disabled={saving}
              className="flex-1 py-3 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-bold transition-all disabled:opacity-50 cursor-pointer"
            >
              Seguir editando
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
