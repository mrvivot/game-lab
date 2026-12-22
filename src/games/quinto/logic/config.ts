// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Lectura tolerante de la config guardada de Quinto (texto de localStorage).
import type { BoardSize, Difficulty, GameConfig, GameMode, Player } from './types';

/** Clave de localStorage donde se guarda la config. */
export const CLAVE_CONFIG = 'quinto_config_v1';

export const CONFIG_POR_DEFECTO: Readonly<GameConfig> = Object.freeze({
  mode: 'cpu',
  difficulty: 'medium',
  boardSize: 15,
  humanStartsAs: 'X',
});

const MODOS: readonly GameMode[] = ['cpu', 'local'];
const DIFICULTADES: readonly Difficulty[] = ['easy', 'medium', 'hard'];
const TAMANOS: readonly BoardSize[] = [12, 15, 19];
const MARCAS: readonly Player[] = ['X', 'O'];

function elegir<T>(valor: unknown, validos: readonly T[], porDefecto: T): T {
  return validos.includes(valor as T) ? (valor as T) : porDefecto;
}

/**
 * Interpreta el texto guardado. Si no es JSON válido o no es un objeto,
 * devuelve la config por defecto. Cada campo con tipo incorrecto o valor
 * desconocido (modo, dificultad, tamaño fuera de 12/15/19, marca) toma su
 * valor por defecto; los campos válidos se conservan. Siempre devuelve un
 * objeto nuevo.
 */
export function parseConfig(texto: string | null | undefined): GameConfig {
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
    boardSize: elegir(d.boardSize, TAMANOS, CONFIG_POR_DEFECTO.boardSize),
    humanStartsAs: elegir(d.humanStartsAs, MARCAS, CONFIG_POR_DEFECTO.humanStartsAs),
  };
}
