// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Portado de referencia/sala-aistudio/src/game/engine.ts
// (scorePatternAt, getCandidateMoves, centerBonus, pickBestMove).
// Cambios respecto del prototipo:
// - El azar entra como parametro `rng` (devuelve un numero en [0, 1)).
// - pickBestMove no muta el tablero recibido: la dificultad dificil prueba
//   las jugadas sobre una copia interna.
import { DIRECTIONS, cloneBoard, getOpponent, inBounds } from './board';
import type { CellValue, Coord, Difficulty, Player } from './types';

/** Funcion de azar inyectada: devuelve un numero en [0, 1). */
export type Rng = () => number;

/** Puntaje de ganar (o de bloquear si se evalua para el rival). */
export const WIN_SCORE = 10_000_000;
/** Puntaje final asignado a una victoria inmediata de la IA. */
export const IMMEDIATE_WIN_SCORE = 100_000_000;
/** Puntaje final asignado a bloquear una victoria inmediata del rival. */
export const IMMEDIATE_BLOCK_SCORE = 50_000_000;

/**
 * Evalua la casilla (row, col) suponiendo que `player` coloca ahi su ficha.
 * Suma el valor de las lineas que forma en las 4 direcciones y bonifica
 * combinaciones dobles. Si forma 5 o mas en raya devuelve WIN_SCORE.
 */
export function scorePatternAt(
  board: CellValue[][],
  row: number,
  col: number,
  player: Player
): number {
  const size = board.length;
  let total = 0;
  let openThrees = 0;
  let fours = 0;

  for (const [dr, dc] of DIRECTIONS) {
    let count = 1;
    let openEnds = 0;
    let gapUsed = false;

    // Explorar hacia adelante, permitiendo un hueco intermedio (ej: X X _ X).
    let r = row + dr;
    let c = col + dc;
    while (inBounds(size, r, c)) {
      const val = board[r][c];
      if (val === player) {
        count++;
        r += dr;
        c += dc;
      } else if (val === null) {
        const nr = r + dr;
        const nc = c + dc;
        if (!gapUsed && inBounds(size, nr, nc) && board[nr][nc] === player) {
          gapUsed = true;
          r = nr;
          c = nc;
          continue;
        }
        openEnds++;
        break;
      } else {
        break;
      }
    }

    // Conteo estricto (fichas contiguas) en ambos sentidos.
    let strictCount = 1;
    let strictOpen = 0;
    let rr = row + dr;
    let cc = col + dc;
    while (inBounds(size, rr, cc) && board[rr][cc] === player) {
      strictCount++;
      rr += dr;
      cc += dc;
    }
    if (inBounds(size, rr, cc) && board[rr][cc] === null) strictOpen++;

    rr = row - dr;
    cc = col - dc;
    while (inBounds(size, rr, cc) && board[rr][cc] === player) {
      strictCount++;
      rr -= dr;
      cc -= dc;
    }
    if (inBounds(size, rr, cc) && board[rr][cc] === null) strictOpen++;

    // Conteo con hueco: lo de adelante (con hueco) mas lo contiguo hacia atras.
    let bR = row - dr;
    let bC = col - dc;
    let totalGapCount = count;
    let totalGapOpen = openEnds;
    while (inBounds(size, bR, bC)) {
      const val = board[bR][bC];
      if (val === player) {
        totalGapCount++;
        bR -= dr;
        bC -= dc;
      } else if (val === null) {
        totalGapOpen++;
        break;
      } else {
        break;
      }
    }

    if (strictCount >= 5) {
      return WIN_SCORE;
    } else if (strictCount === 4) {
      if (strictOpen === 2) {
        total += 500_000;
        fours += 2;
      } else if (strictOpen === 1) {
        total += 45_000;
        fours += 1;
      }
    } else if (strictCount === 3) {
      if (strictOpen === 2) {
        total += 16_000;
        openThrees++;
      } else if (strictOpen === 1) {
        total += 1_800;
      }
    } else if (strictCount === 2) {
      if (strictOpen === 2) total += 650;
      else if (strictOpen === 1) total += 120;
    } else if (strictCount === 1 && strictOpen === 2) {
      total += 35;
    }

    // Bonus por patrones con 1 hueco que amenazan 5.
    if (gapUsed && totalGapCount >= 4 && totalGapOpen >= 1) {
      total += totalGapOpen === 2 ? 28_000 : 12_000;
      fours += 0.6;
    }
    if (gapUsed && totalGapCount === 3 && totalGapOpen === 2) {
      total += 5_500;
    }
  }

  // Combinaciones dobles (tenedor 4x4, 4x3, 3x3 abierto).
  if (fours >= 2) total += 350_000;
  else if (fours >= 1 && openThrees >= 1) total += 260_000;
  else if (openThrees >= 2) total += 110_000;

  return total;
}

/**
 * Casillas vacias a distancia `radius` (en filas y columnas) de alguna ficha.
 * Con el tablero vacio devuelve solo el centro (floor(N/2), floor(N/2)).
 * Orden: recorrido por filas de las fichas y, para cada una, de su vecindario.
 */
export function getCandidateMoves(board: CellValue[][], radius = 2): Coord[] {
  const size = board.length;
  const candidates: Coord[] = [];
  let hasAnyPiece = false;

  for (let r = 0; r < size && !hasAnyPiece; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] !== null) {
        hasAnyPiece = true;
        break;
      }
    }
  }

  if (!hasAnyPiece) {
    const mid = Math.floor(size / 2);
    return [{ row: mid, col: mid }];
  }

  const visited = new Uint8Array(size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] === null) continue;
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(size, nr, nc) || board[nr][nc] !== null) continue;
          const idx = nr * size + nc;
          if (!visited[idx]) {
            visited[idx] = 1;
            candidates.push({ row: nr, col: nc });
          }
        }
      }
    }
  }

  return candidates;
}

/** Bonus pequeno por cercania al centro (distancia Manhattan). */
export function centerBonus(size: number, row: number, col: number): number {
  const mid = (size - 1) / 2;
  const dist = Math.abs(row - mid) + Math.abs(col - mid);
  return Math.max(0, (size - dist) * 2.5);
}

export interface ScoredMove {
  pos: Coord;
  score: number;
  attack: number;
  defense: number;
}

/**
 * Puntua y ordena (de mayor a menor) los candidatos para `aiPlayer`.
 * Victoria inmediata => IMMEDIATE_WIN_SCORE; bloqueo inmediato => IMMEDIATE_BLOCK_SCORE.
 * El orden es estable: a igual puntaje se respeta el orden de getCandidateMoves.
 */
export function scoreCandidates(
  board: CellValue[][],
  aiPlayer: Player,
  radius: number
): ScoredMove[] {
  const size = board.length;
  const opp = getOpponent(aiPlayer);
  const scored = getCandidateMoves(board, radius).map((pos) => {
    const attack = scorePatternAt(board, pos.row, pos.col, aiPlayer);
    const defense = scorePatternAt(board, pos.row, pos.col, opp);
    const center = centerBonus(size, pos.row, pos.col);

    let score = attack * 1.08 + defense * 1.0 + center;
    if (attack >= WIN_SCORE) score = IMMEDIATE_WIN_SCORE;
    else if (defense >= WIN_SCORE) score = IMMEDIATE_BLOCK_SCORE;

    return { pos, score, attack, defense };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

/** Indice en [0, length) a partir de rng(); acota por si rng devuelve 1. */
function pickIndex(rng: Rng, length: number): number {
  return Math.min(length - 1, Math.floor(rng() * length));
}

/**
 * Elige la jugada de la IA segun la dificultad.
 * - easy: radio 1. Si hay victoria o bloqueo inmediato lo juega si rng() < 0.72;
 *   si no, elige al azar entre las 5 mejores.
 * - medium: si la mejor vale >= 500.000 la juega; si no, elige al azar entre
 *   hasta 3 con puntaje >= 88% de la mejor.
 * - hard: si hay victoria o bloqueo inmediato lo juega; si no, evalua las 8
 *   mejores restando 0.58 x la peor respuesta del rival.
 * No modifica `board`. Lanza un error si no quedan casillas libres.
 */
export function pickBestMove(
  board: CellValue[][],
  aiPlayer: Player,
  difficulty: Difficulty,
  rng: Rng
): Coord {
  const scored = scoreCandidates(board, aiPlayer, difficulty === 'easy' ? 1 : 2);

  if (scored.length === 0) throw new Error('pickBestMove: no hay jugadas posibles');
  if (scored.length === 1) return scored[0].pos;

  if (difficulty === 'easy') {
    if (scored[0].score >= IMMEDIATE_BLOCK_SCORE && rng() < 0.72) {
      return scored[0].pos;
    }
    const pool = scored.slice(0, Math.min(5, scored.length));
    return pool[pickIndex(rng, pool.length)].pos;
  }

  if (difficulty === 'medium') {
    if (scored[0].score >= 500_000) return scored[0].pos;
    const pool = scored.filter((item) => item.score >= scored[0].score * 0.88);
    return pool[pickIndex(rng, Math.min(3, pool.length))].pos;
  }

  // Dificil: mira una respuesta del rival sobre los mejores candidatos.
  if (scored[0].score >= IMMEDIATE_BLOCK_SCORE) return scored[0].pos;

  const opp = getOpponent(aiPlayer);
  const work = cloneBoard(board);
  const topK = scored.slice(0, Math.min(8, scored.length));
  let bestPos = topK[0].pos;
  let bestEval = -Infinity;

  for (const item of topK) {
    work[item.pos.row][item.pos.col] = aiPlayer;
    const worstReply = worstReplyValue(work, aiPlayer, opp);
    work[item.pos.row][item.pos.col] = null;

    const combined = item.score - worstReply * 0.58;
    if (combined > bestEval) {
      bestEval = combined;
      bestPos = item.pos;
    }
  }

  return bestPos;
}

/** Valor de la mejor respuesta del rival (la peor para la IA). Minimo 0. */
function worstReplyValue(board: CellValue[][], aiPlayer: Player, opp: Player): number {
  let worst = 0;
  for (const rp of getCandidateMoves(board, 2)) {
    const ra = scorePatternAt(board, rp.row, rp.col, opp);
    const rd = scorePatternAt(board, rp.row, rp.col, aiPlayer);
    const val = ra * 1.1 + rd * 0.85;
    if (val > worst) worst = val;
  }
  return worst;
}
