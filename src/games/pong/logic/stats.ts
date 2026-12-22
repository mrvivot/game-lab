// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Lectura tolerante de las estadísticas guardadas de Pong (texto de localStorage).
import type { PongStats } from './types';

/** Clave de localStorage donde se guardan las estadísticas. */
export const CLAVE_STATS = 'pong_stats_v1';

export const STATS_POR_DEFECTO: Readonly<PongStats> = Object.freeze({
  p1Wins: 0,
  p2Wins: 0,
  gamesPlayed: 0,
  bestRally: 0,
});

/** Entero finito >= 0; cualquier otra cosa vale 0. */
function contador(valor: unknown): number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 ? valor : 0;
}

/**
 * Interpreta el texto guardado. JSON inválido o que no sea un objeto devuelve
 * todo en 0. Cada contador que falte o no sea un entero >= 0 vale 0.
 * Siempre devuelve un objeto nuevo.
 */
export function parseStats(texto: string | null | undefined): PongStats {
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
  return {
    p1Wins: contador(d.p1Wins),
    p2Wins: contador(d.p2Wins),
    gamesPlayed: contador(d.gamesPlayed),
    bestRally: contador(d.bestRally),
  };
}
