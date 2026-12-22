import { describe, expect, it } from 'vitest';
import { cloneBoard, createEmptyBoard, getOpponent } from './board';
import { IMMEDIATE_BLOCK_SCORE, pickBestMove, scoreCandidates, type Rng } from './ia';
import { checkWinFromMove } from './rules';
import type { CellValue, Player } from './types';

// Test de rendimiento liviano: mide cuanto tarda la IA dificil en 19x19.
// Solo falla si alguna posicion tarda mas de LIMIT_MS. Los tiempos se
// imprimen en consola para poder proponer un tope.

const LIMIT_MS = 10_000;
const SIZE = 19;

/** Generador con semilla (mulberry32), solo para tests. */
function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Arma posiciones deterministas jugando la IA media (X) contra la dificil (O) con
 * semilla fija. Si alguien gana antes de llegar, reinicia con la semilla
 * siguiente, asi la posicion devuelta nunca tiene un ganador.
 */
function buildPosition(stones: number, seed: number): { board: CellValue[][]; toMove: Player } {
  for (let s = seed; s < seed + 100; s++) {
    const rng = seeded(s);
    const board = createEmptyBoard(SIZE);
    let player: Player = 'X';
    let ok = true;
    for (let i = 0; i < stones; i++) {
      const m = pickBestMove(board, player, i % 2 === 0 ? 'medium' : 'hard', rng);
      board[m.row][m.col] = player;
      if (checkWinFromMove(board, m.row, m.col)) {
        ok = false;
        break;
      }
      player = getOpponent(player);
    }
    if (ok) return { board, toMove: player };
  }
  throw new Error(`no se pudo armar una posicion de ${stones} fichas sin ganador`);
}

const POSITIONS: Array<[string, number]> = [
  ['pocas fichas', 6],
  ['medio', 40],
  ['avanzado', 100],
];

describe('rendimiento IA dificil 19x19', () => {
  it.for(POSITIONS)('%s (%i fichas) tarda menos de 10 s', async ([name, stones], { annotate }) => {
    const { board, toMove } = buildPosition(stones, 1);
    const before = cloneBoard(board);
    // Que la posicion obligue a la busqueda con respuesta del rival
    // (sin victoria ni bloqueo inmediato, que cortan antes).
    expect(scoreCandidates(board, toMove, 2)[0].score).toBeLessThan(IMMEDIATE_BLOCK_SCORE);

    const t0 = performance.now();
    const move = pickBestMove(board, toMove, 'hard', seeded(1));
    const ms = performance.now() - t0;

    const msg = `[rendimiento] IA dificil 19x19 ${name} (${stones} fichas): ${ms.toFixed(2)} ms`;
    console.log(msg);
    // En CI vitest oculta la consola de tests que pasan; la anotacion se ve igual.
    await annotate(msg);
    expect(board[move.row][move.col]).toBeNull();
    expect(board).toEqual(before);
    expect(ms).toBeLessThan(LIMIT_MS);
  });
});
