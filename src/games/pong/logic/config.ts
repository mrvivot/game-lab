// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Lectura tolerante de la config guardada de Pong (texto de localStorage).
import type { Dificultad, Modo, PongConfig, PuntajeObjetivo } from './types';

/** Clave de localStorage donde se guarda la config. */
export const CLAVE_CONFIG = 'pong_config_v1';

export const CONFIG_POR_DEFECTO: Readonly<PongConfig> = Object.freeze({
  mode: 'cpu',
  difficulty: 'medium',
  targetScore: 7,
});

const MODOS: readonly Modo[] = ['cpu', 'local'];
const DIFICULTADES: readonly Dificultad[] = ['easy', 'medium', 'hard'];
const OBJETIVOS: readonly PuntajeObjetivo[] = [5, 7, 11];

function elegir<T>(valor: unknown, validos: readonly T[], porDefecto: T): T {
  return validos.includes(valor as T) ? (valor as T) : porDefecto;
}

/**
 * Interpreta el texto guardado. JSON inválido o que no sea un objeto devuelve
 * los defaults (cpu, medium, 7). Cada campo inválido toma su default; los
 * válidos se conservan. Siempre devuelve un objeto nuevo.
 */
export function parseConfig(texto: string | null | undefined): PongConfig {
  let datos: unknown;
  try {
    datos = typeof texto === 'string' ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }
  if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) {
    return { ...CONFIG_POR_DEFECTO };
  }
  const d = datos as Record<string, unknown>;
  return {
    mode: elegir(d.mode, MODOS, CONFIG_POR_DEFECTO.mode),
    difficulty: elegir(d.difficulty, DIFICULTADES, CONFIG_POR_DEFECTO.difficulty),
    targetScore: elegir(d.targetScore, OBJETIVOS, CONFIG_POR_DEFECTO.targetScore),
  };
}
