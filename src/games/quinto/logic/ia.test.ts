import { afterEach, describe, expect, it, vi } from 'vitest';
import { cloneBoard, createEmptyBoard, getOpponent } from './board';
import {
  IMMEDIATE_BLOCK_SCORE,
  getCandidateMoves,
  pickBestMove,
  scoreCandidates,
  scorePatternAt,
  type Rng,
} from './ia';
import iaSource from './ia.ts?raw';
import type { BoardSize, CellValue, Coord, Difficulty, Player } from './types';

// --- Utilidades de test ---------------------------------------------------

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

/** rng que devuelve una secuencia fija y luego repite el ultimo valor. */
function fixed(...values: number[]): Rng {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

function place(board: CellValue[][], player: Player, cells: Array<[number, number]>): void {
  for (const [r, c] of cells) board[r][c] = player;
}

function at(row: number, col: number): Coord {
  return { row, col };
}

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const SIZES: BoardSize[] = [12, 15, 19];

/**
 * IA = X. X tiene 4 en fila 7 (col 4..7) bloqueado a la izquierda por O:
 * solo gana en (7, 8). O tiene 4 en col 2 (filas 3..6) bloqueado arriba:
 * solo ganaria en (7, 2).
 */
function winAndThreatBoard(): CellValue[][] {
  const b = createEmptyBoard(15);
  place(b, 'X', [[7, 4], [7, 5], [7, 6], [7, 7]]);
  place(b, 'O', [[7, 3]]);
  place(b, 'O', [[3, 2], [4, 2], [5, 2], [6, 2]]);
  place(b, 'X', [[2, 2]]);
  return b;
}

/** IA = X. O tiene 4 en col 10 (filas 4..7) bloqueado arriba: hay que tapar (8, 10). */
function blockBoard(): CellValue[][] {
  const b = createEmptyBoard(15);
  place(b, 'O', [[4, 10], [5, 10], [6, 10], [7, 10]]);
  place(b, 'X', [[3, 10], [7, 7], [9, 3]]);
  return b;
}

/** Posicion de medio juego sin victorias ni bloqueos inmediatos. */
function midgameBoard(): CellValue[][] {
  const b = createEmptyBoard(15);
  place(b, 'X', [[7, 7], [8, 8], [6, 8], [9, 6]]);
  place(b, 'O', [[7, 8], [8, 7], [6, 6], [5, 9]]);
  return b;
}

/** Posicion donde X (IA) puede formar un cuatro abierto: vale >= 500.000. */
function openFourBoard(): CellValue[][] {
  const b = createEmptyBoard(15);
  place(b, 'X', [[7, 5], [7, 6], [7, 7]]);
  place(b, 'O', [[8, 6], [9, 9]]);
  return b;
}

/** Reimplementacion de referencia del lookahead dificil (para comparar). */
function expectedHard(board: CellValue[][], ai: Player): Coord {
  const opp = getOpponent(ai);
  const top = scoreCandidates(board, ai, 2).slice(0, 8);
  let best = top[0].pos;
  let bestEval = -Infinity;
  for (const item of top) {
    const b = cloneBoard(board);
    b[item.pos.row][item.pos.col] = ai;
    let worst = 0;
    for (const rp of getCandidateMoves(b, 2)) {
      const v = scorePatternAt(b, rp.row, rp.col, opp) * 1.1 + scorePatternAt(b, rp.row, rp.col, ai) * 0.85;
      worst = Math.max(worst, v);
    }
    const combined = item.score - worst * 0.58;
    if (combined > bestEval) {
      bestEval = combined;
      best = item.pos;
    }
  }
  return best;
}

afterEach(() => {
  vi.restoreAllMocks();
});

// --- Tests ----------------------------------------------------------------

describe('pickBestMove: contrato', () => {
  it.each(DIFFICULTIES)('%s devuelve una Coord vacia dentro del tablero', (d) => {
    const board = midgameBoard();
    const move = pickBestMove(board, 'X', d, seeded(1));
    expect(Object.keys(move).sort()).toEqual(['col', 'row']);
    expect(Number.isInteger(move.row) && Number.isInteger(move.col)).toBe(true);
    expect(move.row).toBeGreaterThanOrEqual(0);
    expect(move.col).toBeGreaterThanOrEqual(0);
    expect(move.row).toBeLessThan(15);
    expect(move.col).toBeLessThan(15);
    expect(board[move.row][move.col]).toBeNull();
  });

  it('el codigo fuente no llama a Math.random ni a Date.now', () => {
    expect(iaSource).not.toMatch(/Math\.random\s*\(/);
    expect(iaSource).not.toMatch(/Date\.now\s*\(/);
    expect(iaSource).not.toMatch(/from\s+['"][^'"]*referencia\//);
  });

  it.each(DIFFICULTIES)('%s no usa Math.random ni Date.now en ejecucion', (d) => {
    const random = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random prohibido');
    });
    const now = vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('Date.now prohibido');
    });
    for (const board of [midgameBoard(), winAndThreatBoard(), blockBoard(), openFourBoard()]) {
      pickBestMove(board, 'X', d, seeded(7));
    }
    expect(random).not.toHaveBeenCalled();
    expect(now).not.toHaveBeenCalled();
  });

  it('lanza un error claro si el tablero esta lleno', () => {
    const board = createEmptyBoard(12);
    for (let r = 0; r < 12; r++) for (let c = 0; c < 12; c++) board[r][c] = (r + c) % 2 ? 'X' : 'O';
    expect(() => pickBestMove(board, 'X', 'hard', seeded(1))).toThrow();
  });
});

describe('pickBestMove: no muta el tablero de entrada', () => {
  const boards = [midgameBoard, winAndThreatBoard, blockBoard, openFourBoard];
  it.each(DIFFICULTIES)('%s deja el tablero igual que antes', (d) => {
    for (const make of boards) {
      for (const ai of ['X', 'O'] as Player[]) {
        const board = make();
        const before = cloneBoard(board);
        pickBestMove(board, ai, d, seeded(3));
        expect(board).toEqual(before);
      }
    }
  });
});

describe.each(DIFFICULTIES)('pickBestMove %s: tacticas basicas', (d) => {
  // rng = 0: en facil cae dentro del 72% que juega la victoria/bloqueo.
  it('toma la victoria inmediata (aunque el rival tambien amenace)', () => {
    expect(pickBestMove(winAndThreatBoard(), 'X', d, fixed(0))).toEqual(at(7, 8));
  });

  it('bloquea la victoria inmediata del rival', () => {
    expect(pickBestMove(blockBoard(), 'X', d, fixed(0))).toEqual(at(8, 10));
  });

  it.each(SIZES)('en tablero vacio %i juega el centro floor(N/2)', (n) => {
    const mid = Math.floor(n / 2);
    for (const seed of [1, 2, 3]) {
      expect(pickBestMove(createEmptyBoard(n), 'X', d, seeded(seed))).toEqual(at(mid, mid));
    }
  });

  it('misma posicion, dificultad y semilla dan siempre la misma jugada', () => {
    for (const make of [midgameBoard, openFourBoard, winAndThreatBoard, blockBoard]) {
      for (const seed of [1, 42, 2026]) {
        const first = pickBestMove(make(), 'O', d, seeded(seed));
        for (let i = 0; i < 5; i++) {
          expect(pickBestMove(make(), 'O', d, seeded(seed))).toEqual(first);
        }
      }
    }
  });
});

describe('pickBestMove facil', () => {
  it('con victoria inmediata la juega si rng() < 0.72', () => {
    expect(pickBestMove(winAndThreatBoard(), 'X', 'easy', fixed(0.7199))).toEqual(at(7, 8));
  });

  it('con victoria inmediata y rng() >= 0.72 elige entre las 5 mejores', () => {
    const board = winAndThreatBoard();
    const top5 = scoreCandidates(board, 'X', 1).slice(0, 5).map((s) => s.pos);
    // Segundo valor 0.99 -> indice 4 del pool: no es la victoria.
    expect(pickBestMove(board, 'X', 'easy', fixed(0.72, 0.99))).toEqual(top5[4]);
    expect(pickBestMove(board, 'X', 'easy', fixed(0.72, 0.5))).toEqual(top5[2]);
    expect(pickBestMove(board, 'X', 'easy', fixed(0.72, 0))).toEqual(top5[0]);
  });

  it('con bloqueo inmediato tambien aplica el umbral 0.72', () => {
    const board = blockBoard();
    const top5 = scoreCandidates(board, 'X', 1).slice(0, 5).map((s) => s.pos);
    expect(pickBestMove(board, 'X', 'easy', fixed(0.5))).toEqual(at(8, 10));
    expect(pickBestMove(board, 'X', 'easy', fixed(0.9, 0.99))).toEqual(top5[4]);
  });

  it('con semilla fija juega la victoria en torno al 72% (+ azar del pool)', () => {
    const rng = seeded(123);
    const trials = 4000;
    let wins = 0;
    for (let i = 0; i < trials; i++) {
      const m = pickBestMove(winAndThreatBoard(), 'X', 'easy', rng);
      if (m.row === 7 && m.col === 8) wins++;
    }
    // 0.72 directo + 0.28 * 1/5 por caer en el indice 0 del pool = 0.776.
    expect(wins / trials).toBeGreaterThan(0.75);
    expect(wins / trials).toBeLessThan(0.8);
  });

  it('sin victoria ni bloqueo elige siempre entre las 5 mejores (radio 1)', () => {
    const board = midgameBoard();
    const scored = scoreCandidates(board, 'X', 1);
    expect(scored[0].score).toBeLessThan(IMMEDIATE_BLOCK_SCORE);
    const top5 = scored.slice(0, 5).map((s) => s.pos);
    expect(pickBestMove(board, 'X', 'easy', fixed(0))).toEqual(top5[0]);
    expect(pickBestMove(board, 'X', 'easy', fixed(0.99))).toEqual(top5[4]);
    const rng = seeded(9);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const m = pickBestMove(board, 'X', 'easy', rng);
      expect(top5).toContainEqual(m);
      seen.add(`${m.row},${m.col}`);
    }
    expect(seen.size).toBe(5);
  });
});

describe('pickBestMove media', () => {
  it('si la mejor vale >= 500.000 la juega sin importar el rng', () => {
    const board = openFourBoard();
    const scored = scoreCandidates(board, 'X', 2);
    expect(scored[0].score).toBeGreaterThanOrEqual(500_000);
    expect(scored[0].score).toBeLessThan(IMMEDIATE_BLOCK_SCORE);
    for (const v of [0, 0.5, 0.99]) {
      expect(pickBestMove(board, 'X', 'medium', fixed(v))).toEqual(scored[0].pos);
    }
  });

  it('si no, elige al azar entre hasta 3 con puntaje >= 88% del mejor', () => {
    const board = createEmptyBoard(15);
    place(board, 'X', [[7, 7]]);
    const scored = scoreCandidates(board, 'O', 2);
    expect(scored[0].score).toBeLessThan(500_000);
    const pool = scored.filter((s) => s.score >= scored[0].score * 0.88).slice(0, 3);
    expect(pool.length).toBeGreaterThan(1);
    // El rng se usa tal cual sobre min(3, pool) opciones.
    expect(pickBestMove(board, 'O', 'medium', fixed(0))).toEqual(pool[0].pos);
    expect(pickBestMove(board, 'O', 'medium', fixed(0.99))).toEqual(pool[pool.length - 1].pos);

    const rng = seeded(5);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const m = pickBestMove(board, 'O', 'medium', rng);
      expect(pool.map((p) => p.pos)).toContainEqual(m);
      seen.add(`${m.row},${m.col}`);
    }
    expect(seen.size).toBe(pool.length);
  });

  it('nunca elige fuera del 88% ni mas alla del tercer lugar', () => {
    const board = midgameBoard();
    const scored = scoreCandidates(board, 'X', 2);
    const allowed = scored
      .filter((s) => s.score >= scored[0].score * 0.88)
      .slice(0, 3)
      .map((s) => s.pos);
    const rng = seeded(77);
    for (let i = 0; i < 200; i++) {
      expect(allowed).toContainEqual(pickBestMove(board, 'X', 'medium', rng));
    }
  });
});

describe('pickBestMove dificil', () => {
  it('no consume azar: el resultado no depende del rng', () => {
    for (const make of [midgameBoard, openFourBoard, winAndThreatBoard, blockBoard]) {
      const rng = vi.fn(seeded(1));
      const a = pickBestMove(make(), 'X', 'hard', rng);
      expect(rng).not.toHaveBeenCalled();
      expect(pickBestMove(make(), 'X', 'hard', fixed(0.99))).toEqual(a);
    }
  });

  it('con victoria o bloqueo inmediato lo juega directo', () => {
    expect(pickBestMove(winAndThreatBoard(), 'X', 'hard', fixed(0.99))).toEqual(at(7, 8));
    expect(pickBestMove(blockBoard(), 'X', 'hard', fixed(0.99))).toEqual(at(8, 10));
  });

  it('si no, elige entre las 8 mejores el maximo de score - 0.58 x peor respuesta', () => {
    for (const make of [midgameBoard, openFourBoard]) {
      for (const ai of ['X', 'O'] as Player[]) {
        const board = make();
        const top8 = scoreCandidates(board, ai, 2).slice(0, 8).map((s) => s.pos);
        const move = pickBestMove(board, ai, 'hard', seeded(1));
        expect(top8).toContainEqual(move);
        expect(move).toEqual(expectedHard(board, ai));
      }
    }
  });

  it('la respuesta del rival puede cambiar la eleccion frente a la mejor jugada voraz', () => {
    // Busca, con semilla fija, una posicion donde el lookahead no elige la top-1.
    const rng = seeded(2026);
    let found = false;
    for (let attempt = 0; attempt < 200 && !found; attempt++) {
      const board = createEmptyBoard(15);
      let player: Player = 'X';
      for (let i = 0; i < 10; i++) {
        const m = pickBestMove(board, player, 'easy', rng);
        board[m.row][m.col] = player;
        player = getOpponent(player);
      }
      const scored = scoreCandidates(board, player, 2);
      if (scored[0].score >= IMMEDIATE_BLOCK_SCORE) continue;
      const move = pickBestMove(board, player, 'hard', rng);
      if (move.row !== scored[0].pos.row || move.col !== scored[0].pos.col) {
        expect(move).toEqual(expectedHard(board, player));
        found = true;
      }
    }
    expect(found).toBe(true);
  });
});
