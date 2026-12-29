export interface ParsedDuration {
  /** Duración total en segundos (> 0) */
  seconds: number;
  /** Si el texto indica que se realiza por lado / pierna / brazo */
  perSide: boolean;
  /** Etiqueta legible del tiempo original */
  raw: string;
}

/**
 * Intenta convertir un string libre de duración (ej: "45s", "1min", "1m 30s", "01:30", "45", "30\" c/lado")
 * a segundos. Devuelve null si está vacío o no puede interpretarse de forma segura.
 */
export function parseExerciseDuration(raw: string | null | undefined): ParsedDuration | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const perSide = /(c\/?\s*lado|por\s*lado|cada\s*lado|c\/?\s*pierna|por\s*pierna|c\/?\s*brazo|por\s*brazo|x\s*lado|x\s*pierna|x\s*brazo)/i.test(
    lower
  );

  // Limpiar sufijos informativos de lado para facilitar el parseo
  const cleaned = lower
    .replace(/(c\/?\s*lado|por\s*lado|cada\s*lado|c\/?\s*pierna|por\s*pierna|c\/?\s*brazo|por\s*brazo|x\s*lado|x\s*pierna|x\s*brazo)/gi, " ")
    .replace(/,/g, ".")
    .trim();

  // Formato MM:SS o H:MM:SS
  const colonMatch = cleaned.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if (colonMatch) {
    let total = 0;
    if (colonMatch[3] !== undefined) {
      total = Number(colonMatch[1]) * 3600 + Number(colonMatch[2]) * 60 + Number(colonMatch[3]);
    } else {
      total = Number(colonMatch[1]) * 60 + Number(colonMatch[2]);
    }
    return total > 0 ? { seconds: Math.round(total), perSide, raw: trimmed } : null;
  }

  // Formato combinado o con unidades: "1m 30s", "2 min", "45 seg", "1'30\"", "1.5 min"
  let totalSeconds = 0;
  let matchedAnyUnit = false;

  const hourRegex = /(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hora|horas)\b/g;
  const minRegex = /(\d+(?:\.\d+)?)\s*(?:min|mins|minuto|minutos|m(?![a-z])|')/g;
  const secRegex = /(\d+(?:\.\d+)?)\s*(?:seg|segs|segundo|segundos|s(?![a-z])|"|'')/g;

  for (const m of cleaned.matchAll(hourRegex)) {
    totalSeconds += Number(m[1]) * 3600;
    matchedAnyUnit = true;
  }
  for (const m of cleaned.matchAll(minRegex)) {
    totalSeconds += Number(m[1]) * 60;
    matchedAnyUnit = true;
  }
  for (const m of cleaned.matchAll(secRegex)) {
    totalSeconds += Number(m[1]);
    matchedAnyUnit = true;
  }

  if (matchedAnyUnit && totalSeconds > 0) {
    return { seconds: Math.round(totalSeconds), perSide, raw: trimmed };
  }

  // Solo un número suelto (ej: "45"): asumimos segundos
  const plainNum = cleaned.match(/^(\d+(?:\.\d+)?)$/);
  if (plainNum) {
    const val = Math.round(Number(plainNum[1]));
    return val > 0 ? { seconds: val, perSide, raw: trimmed } : null;
  }

  return null;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
