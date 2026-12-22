// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Portado de referencia/sala-aistudio/src/game/engine.ts (solo funciones basicas).
import type { CellValue, Player } from './types';

export const DIRECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function createEmptyBoard(size: number): CellValue[][] {
  return Array.from({ length: size }, () => Array<CellValue>(size).fill(null));
}

export function cloneBoard(board: CellValue[][]): CellValue[][] {
  return board.map((row) => [...row]);
}

export function inBounds(size: number, row: number, col: number): boolean {
  return row >= 0 && col >= 0 && row < size && col < size;
}

export function getOpponent(player: Player): Player {
  return player === 'X' ? 'O' : 'X';
}
