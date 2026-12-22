// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Portado de referencia/sala-aistudio/src/game/engine.ts
// (checkWinFromMove, isBoardFull, detectThreats).
import { DIRECTIONS, inBounds } from './board';
import { WIN_LENGTH } from './types';
import type { CellValue, Coord, ThreatInfo, WinResult } from './types';

/**
 * Comprueba si la ficha en (row, col) forma 5 o más en raya.
 * Recorre las direcciones en el orden de DIRECTIONS (horizontal, vertical,
 * diagonal descendente, diagonal ascendente) y devuelve la primera línea
 * ganadora, ordenada de extremo a extremo. Si la casilla está vacía o fuera
 * del tablero, devuelve null.
 */
export function checkWinFromMove(
  board: CellValue[][],
  row: number,
  col: number
): WinResult | null {
  const player = board[row]?.[col];
  if (!player) return null;
  const size = board.length;

  for (const [dr, dc] of DIRECTIONS) {
    const line: Coord[] = [{ row, col }];

    let r = row + dr;
    let c = col + dc;
    while (inBounds(size, r, c) && board[r][c] === player) {
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }

    r = row - dr;
    c = col - dc;
    while (inBounds(size, r, c) && board[r][c] === player) {
      line.unshift({ row: r, col: c });
      r -= dr;
      c -= dc;
    }

    if (line.length >= WIN_LENGTH) {
      return { winner: player, line };
    }
  }

  return null;
}

/** true solo si no queda ninguna casilla en null. */
export function isBoardFull(board: CellValue[][]): boolean {
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c] === null) return false;
    }
  }
  return true;
}

/**
 * Detecta líneas de exactamente 4 fichas contiguas con al menos un extremo
 * abierto (casilla vacía dentro del tablero).
 * - "four": un extremo abierto.
 * - "open-four": ambos extremos abiertos.
 * Como el prototipo, solo ve fichas contiguas: un patrón partido
 * (X X _ X X) no se reporta.
 */
export function detectThreats(board: CellValue[][]): ThreatInfo[] {
  const size = board.length;
  const threats: ThreatInfo[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const player = board[r][c];
      if (!player) continue;

      for (const [dr, dc] of DIRECTIONS) {
        const prevR = r - dr;
        const prevC = c - dc;
        // Solo se cuenta cada línea desde su primera ficha.
        if (inBounds(size, prevR, prevC) && board[prevR][prevC] === player) {
          continue;
        }

        const cells: Coord[] = [];
        let cr = r;
        let cc = c;
        while (inBounds(size, cr, cc) && board[cr][cc] === player) {
          cells.push({ row: cr, col: cc });
          cr += dr;
          cc += dc;
        }

        if (cells.length !== 4) continue;

        const openStart = inBounds(size, prevR, prevC) && board[prevR][prevC] === null;
        const openEnd = inBounds(size, cr, cc) && board[cr][cc] === null;
        if (openStart || openEnd) {
          threats.push({
            player,
            cells,
            kind: openStart && openEnd ? 'open-four' : 'four',
          });
        }
      }
    }
  }

  return threats;
}
