import { describe, expect, it } from 'vitest';
import { createEmptyBoard } from './board';
import { checkWinFromMove, detectThreats, isBoardFull } from './rules';
import type { CellValue, Coord, Player } from './types';

function place(board: CellValue[][], player: Player, cells: Array<[number, number]>): void {
  for (const [r, c] of cells) board[r][c] = player;
}

function coords(cells: Array<[number, number]>): Coord[] {
  return cells.map(([row, col]) => ({ row, col }));
}

function run(
  start: [number, number],
  dir: [number, number],
  length: number
): Array<[number, number]> {
  return Array.from({ length }, (_, i) => [start[0] + dir[0] * i, start[1] + dir[1] * i]);
}

const H: [number, number] = [0, 1];
const V: [number, number] = [1, 0];
const DESC: [number, number] = [1, 1];
const ASC: [number, number] = [1, -1];

describe('checkWinFromMove', () => {
  const cases: Array<[string, [number, number], [number, number]]> = [
    ['horizontal', [7, 3], H],
    ['vertical', [3, 7], V],
    ['diagonal descendente', [3, 3], DESC],
    ['diagonal ascendente', [3, 10], ASC],
  ];

  describe.each(cases)('%s', (_name, start, dir) => {
    it('detecta exactamente 5 y devuelve la línea ordenada', () => {
      const board = createEmptyBoard(15);
      const line = run(start, dir, 5);
      place(board, 'X', line);
      // Último movimiento en el medio de la línea.
      const [r, c] = line[2];
      expect(checkWinFromMove(board, r, c)).toEqual({ winner: 'X', line: coords(line) });
    });

    it('detecta más de 5 y devuelve la línea completa', () => {
      const board = createEmptyBoard(15);
      const line = run(start, dir, 6);
      place(board, 'O', line);
      const [r, c] = line[5];
      expect(checkWinFromMove(board, r, c)).toEqual({ winner: 'O', line: coords(line) });
    });

    it('no hay victoria con 4', () => {
      const board = createEmptyBoard(15);
      const line = run(start, dir, 4);
      place(board, 'X', line);
      for (const [r, c] of line) expect(checkWinFromMove(board, r, c)).toBeNull();
    });
  });

  it('una ficha del rival corta la línea', () => {
    const board = createEmptyBoard(15);
    place(board, 'X', [[7, 3], [7, 4], [7, 6], [7, 7], [7, 8]]);
    board[7][5] = 'O';
    expect(checkWinFromMove(board, 7, 8)).toBeNull();
  });

  it('devuelve null en casilla vacía o fuera del tablero', () => {
    const board = createEmptyBoard(12);
    expect(checkWinFromMove(board, 0, 0)).toBeNull();
    expect(checkWinFromMove(board, -1, 0)).toBeNull();
    expect(checkWinFromMove(board, 12, 12)).toBeNull();
  });

  it('solo cuenta fichas del jugador de la casilla jugada', () => {
    const board = createEmptyBoard(15);
    place(board, 'X', run([7, 3], H, 5));
    board[8][3] = 'O';
    expect(checkWinFromMove(board, 8, 3)).toBeNull();
  });

  describe('cerca del borde', () => {
    it('horizontal pegada al borde izquierdo y derecho', () => {
      const board = createEmptyBoard(12);
      place(board, 'X', run([0, 0], H, 5));
      expect(checkWinFromMove(board, 0, 0)?.line).toEqual(coords(run([0, 0], H, 5)));
      place(board, 'O', run([11, 7], H, 5));
      expect(checkWinFromMove(board, 11, 11)?.line).toEqual(coords(run([11, 7], H, 5)));
    });

    it('vertical pegada al borde inferior', () => {
      const board = createEmptyBoard(19);
      place(board, 'X', run([14, 18], V, 5));
      expect(checkWinFromMove(board, 18, 18)).toEqual({
        winner: 'X',
        line: coords(run([14, 18], V, 5)),
      });
    });

    it('diagonales de esquina a esquina', () => {
      const board = createEmptyBoard(12);
      place(board, 'X', run([0, 0], DESC, 5));
      expect(checkWinFromMove(board, 0, 0)?.winner).toBe('X');
      place(board, 'O', run([7, 11], ASC, 5));
      expect(checkWinFromMove(board, 11, 7)?.line).toEqual(coords(run([7, 11], ASC, 5)));
    });

    it('4 contra el borde no gana', () => {
      const board = createEmptyBoard(12);
      place(board, 'X', run([0, 8], H, 4));
      expect(checkWinFromMove(board, 0, 11)).toBeNull();
    });
  });

  describe('jugada que completa dos líneas', () => {
    it('horizontal antes que vertical', () => {
      const board = createEmptyBoard(15);
      place(board, 'X', run([7, 5], H, 5));
      place(board, 'X', run([5, 7], V, 5));
      expect(checkWinFromMove(board, 7, 7)?.line).toEqual(coords(run([7, 5], H, 5)));
    });

    it('vertical antes que las diagonales', () => {
      const board = createEmptyBoard(15);
      place(board, 'X', run([5, 7], V, 5));
      place(board, 'X', run([5, 5], DESC, 5));
      place(board, 'X', run([5, 9], ASC, 5));
      expect(checkWinFromMove(board, 7, 7)?.line).toEqual(coords(run([5, 7], V, 5)));
    });

    it('diagonal descendente antes que ascendente', () => {
      const board = createEmptyBoard(15);
      place(board, 'X', run([5, 5], DESC, 5));
      place(board, 'X', run([5, 9], ASC, 5));
      expect(checkWinFromMove(board, 7, 7)?.line).toEqual(coords(run([5, 5], DESC, 5)));
    });
  });
});

describe('isBoardFull', () => {
  it('false en tablero vacío', () => {
    expect(isBoardFull(createEmptyBoard(12))).toBe(false);
  });

  it('true cuando no queda ningún null', () => {
    const board = createEmptyBoard(12);
    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 12; c++) board[r][c] = (r + c) % 2 === 0 ? 'X' : 'O';
    }
    expect(isBoardFull(board)).toBe(true);
  });

  it('false si queda una sola casilla vacía (en cualquier posición)', () => {
    for (const [er, ec] of [[0, 0], [7, 7], [14, 14], [0, 14]]) {
      const board = createEmptyBoard(15);
      for (let r = 0; r < 15; r++) {
        for (let c = 0; c < 15; c++) board[r][c] = 'X';
      }
      board[er][ec] = null;
      expect(isBoardFull(board)).toBe(false);
    }
  });
});

describe('detectThreats', () => {
  it('tablero vacío no tiene amenazas', () => {
    expect(detectThreats(createEmptyBoard(15))).toEqual([]);
  });

  const dirs: Array<[string, [number, number], [number, number]]> = [
    ['horizontal', [7, 3], H],
    ['vertical', [3, 7], V],
    ['diagonal descendente', [3, 3], DESC],
    ['diagonal ascendente', [3, 10], ASC],
  ];

  it.each(dirs)('open-four %s: 4 con ambos extremos vacíos', (_n, start, dir) => {
    const board = createEmptyBoard(15);
    const line = run(start, dir, 4);
    place(board, 'X', line);
    expect(detectThreats(board)).toEqual([
      { player: 'X', cells: coords(line), kind: 'open-four' },
    ]);
  });

  it.each(dirs)('four %s: 4 con un extremo bloqueado por el rival', (_n, start, dir) => {
    const board = createEmptyBoard(15);
    const line = run(start, dir, 4);
    place(board, 'O', line);
    board[start[0] - dir[0]][start[1] - dir[1]] = 'X';
    expect(detectThreats(board)).toEqual([{ player: 'O', cells: coords(line), kind: 'four' }]);
  });

  it('four: 4 contra el borde del tablero (un extremo abierto)', () => {
    const board = createEmptyBoard(12);
    const line = run([0, 0], H, 4);
    place(board, 'X', line);
    expect(detectThreats(board)).toEqual([{ player: 'X', cells: coords(line), kind: 'four' }]);
  });

  it('four: diagonal ascendente contra la esquina', () => {
    const board = createEmptyBoard(12);
    const line = run([8, 3], ASC, 4); // termina en (11, 0)
    place(board, 'O', line);
    expect(detectThreats(board)).toEqual([{ player: 'O', cells: coords(line), kind: 'four' }]);
  });

  it('reporta amenazas de ambos jugadores', () => {
    const board = createEmptyBoard(15);
    place(board, 'X', run([2, 2], H, 4));
    place(board, 'O', run([10, 2], V, 4));
    const threats = detectThreats(board);
    expect(threats).toHaveLength(2);
    expect(threats.map((t) => t.player).sort()).toEqual(['O', 'X']);
  });

  describe('falsos positivos', () => {
    it('tres seguidas no es amenaza', () => {
      const board = createEmptyBoard(15);
      place(board, 'X', run([7, 5], H, 3));
      place(board, 'O', run([2, 2], DESC, 3));
      expect(detectThreats(board)).toEqual([]);
    });

    it('cuatro bloqueadas por el rival en ambos lados no es amenaza', () => {
      const board = createEmptyBoard(15);
      place(board, 'X', run([7, 5], H, 4));
      board[7][4] = 'O';
      board[7][9] = 'O';
      expect(detectThreats(board).filter((t) => t.player === 'X')).toEqual([]);
    });

    it('cuatro bloqueadas por borde y rival no es amenaza', () => {
      const board = createEmptyBoard(12);
      place(board, 'X', run([0, 0], V, 4));
      board[4][0] = 'O';
      expect(detectThreats(board)).toEqual([]);
    });

    it('cinco seguidas es victoria, no amenaza', () => {
      const board = createEmptyBoard(15);
      const line = run([7, 5], H, 5);
      place(board, 'X', line);
      expect(detectThreats(board)).toEqual([]);
      expect(checkWinFromMove(board, 7, 5)?.winner).toBe('X');
    });

    it('seis seguidas tampoco es amenaza', () => {
      const board = createEmptyBoard(15);
      place(board, 'X', run([3, 3], DESC, 6));
      expect(detectThreats(board)).toEqual([]);
    });
  });

  it('línea partida (X X _ X X) no se reporta como amenaza (comportamiento del prototipo)', () => {
    const board = createEmptyBoard(15);
    place(board, 'X', [[7, 3], [7, 4], [7, 6], [7, 7]]);
    expect(detectThreats(board)).toEqual([]);
  });
});
