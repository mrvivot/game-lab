import { describe, expect, it } from 'vitest';
import { DIRECTIONS, cloneBoard, createEmptyBoard, getOpponent, inBounds } from './board';
import type { BoardSize } from './types';

const SIZES: BoardSize[] = [12, 15, 19];

describe('createEmptyBoard', () => {
  it.each(SIZES)('genera una matriz %i x %i llena de null', (n) => {
    const board = createEmptyBoard(n);
    expect(board).toHaveLength(n);
    for (const row of board) {
      expect(row).toHaveLength(n);
      expect(row.every((cell) => cell === null)).toBe(true);
    }
  });

  it('las filas no comparten referencia entre si', () => {
    const board = createEmptyBoard(15);
    board[0][0] = 'X';
    expect(board[1][0]).toBeNull();
    expect(board[0]).not.toBe(board[1]);
  });
});

describe('cloneBoard', () => {
  it('copia los valores', () => {
    const board = createEmptyBoard(12);
    board[3][4] = 'X';
    board[5][6] = 'O';
    expect(cloneBoard(board)).toEqual(board);
  });

  it('no comparte referencias con el original', () => {
    const board = createEmptyBoard(12);
    board[3][4] = 'X';
    const copy = cloneBoard(board);
    expect(copy).not.toBe(board);
    copy.forEach((row, i) => expect(row).not.toBe(board[i]));

    copy[0][0] = 'O';
    board[1][1] = 'X';
    expect(board[0][0]).toBeNull();
    expect(copy[1][1]).toBeNull();
  });
});

describe('inBounds', () => {
  const n = 15;
  it('es true dentro del tablero, incluidas las esquinas', () => {
    expect(inBounds(n, 0, 0)).toBe(true);
    expect(inBounds(n, 0, n - 1)).toBe(true);
    expect(inBounds(n, n - 1, 0)).toBe(true);
    expect(inBounds(n, n - 1, n - 1)).toBe(true);
    expect(inBounds(n, 7, 7)).toBe(true);
  });
  it('es false con coordenadas negativas', () => {
    expect(inBounds(n, -1, 0)).toBe(false);
    expect(inBounds(n, 0, -1)).toBe(false);
    expect(inBounds(n, -1, -1)).toBe(false);
  });
  it('es false con coordenadas >= N', () => {
    expect(inBounds(n, n, 0)).toBe(false);
    expect(inBounds(n, 0, n)).toBe(false);
    expect(inBounds(n, n, n)).toBe(false);
  });
});

describe('getOpponent', () => {
  it('X -> O', () => {
    expect(getOpponent('X')).toBe('O');
  });
  it('O -> X', () => {
    expect(getOpponent('O')).toBe('X');
  });
});

describe('DIRECTIONS', () => {
  it('tiene las 4 direcciones: horizontal, vertical y dos diagonales', () => {
    expect(DIRECTIONS).toEqual([
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ]);
  });
});
