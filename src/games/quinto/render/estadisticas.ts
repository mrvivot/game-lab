// Lectura y guardado de las estadísticas de Quinto en localStorage. La
// validación del texto guardado es parseStats (logic/estadisticas.ts).
import { CLAVE_STATS, parseStats, STATS_POR_DEFECTO } from '../logic/estadisticas';
import type { ScoreStats } from '../logic/types';

export function cargarStats(): ScoreStats {
  try {
    return parseStats(localStorage.getItem(CLAVE_STATS));
  } catch {
    return parseStats(null);
  }
}

export function guardarStats(stats: ScoreStats): void {
  try {
    localStorage.setItem(CLAVE_STATS, JSON.stringify(stats));
  } catch {
    // Sin localStorage (modo privado, cuota): se juega igual, sin guardar.
  }
}

/** Vuelve las estadísticas a los valores por defecto y las guarda. */
export function reiniciarStats(): ScoreStats {
  const stats = { ...STATS_POR_DEFECTO };
  guardarStats(stats);
  return stats;
}

/** Texto de la racha actual: "3 (X)" o "0". */
export function textoRacha(stats: ScoreStats): string {
  return stats.streakPlayer ? `${stats.streak} (${stats.streakPlayer})` : String(stats.streak);
}
