// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Lectura tolerante de las estadísticas guardadas de Quinto (texto de localStorage).
import type { Player, ScoreStats } from './types';

/** Clave de localStorage donde se guardan las estadísticas. */
export const CLAVE_STATS = 'quinto_stats_v1';

export const STATS_POR_DEFECTO: Readonly<ScoreStats> = Object.freeze({
  xWins: 0,
  oWins: 0,
  draws: 0,
  streak: 0,
  streakPlayer: null,
});

/** Entero finito >= 0; cualquier otra cosa toma el valor por defecto (0). */
function contador(valor: unknown): number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 ? valor : 0;
}

function jugadorORacha(valor: unknown): Player | null {
  return valor === 'X' || valor === 'O' ? valor : null;
}

/**
 * Interpreta el texto guardado. Si no es JSON válido o no es un objeto,
 * devuelve los valores por defecto (todo en 0, sin jugador de racha). Cada
 * contador (xWins, oWins, draws, streak) que falte o no sea un entero >= 0
 * vale 0; streakPlayer que falte o no sea 'X' u 'O' vale null. La racha
 * queda coherente: sin jugador la racha es 0, y con racha 0 no hay jugador.
 * Siempre devuelve un objeto nuevo.
 */
export function parseStats(texto: string | null | undefined): ScoreStats {
  let datos: unknown;
  try {
    datos = typeof texto === 'string' ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }
  if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) {
    return { ...STATS_POR_DEFECTO };
  }
  const d = datos as Record<string, unknown>;
  let streak = contador(d.streak);
  let streakPlayer = jugadorORacha(d.streakPlayer);
  if (streakPlayer === null) streak = 0;
  if (streak === 0) streakPlayer = null;
  return {
    xWins: contador(d.xWins),
    oWins: contador(d.oWins),
    draws: contador(d.draws),
    streak,
    streakPlayer,
  };
}
