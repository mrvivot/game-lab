import { describe, expect, it } from 'vitest';
import {
  aplicarJugada,
  crearPartida,
  deshacer,
  puedePedirPista,
  registrarResultado,
} from './partida';
import type { EstadoPartida } from './partida';
import type { CellValue, GameConfig, Player, ScoreStats } from './types';

const cpuX: GameConfig = { mode: 'cpu', difficulty: 'medium', boardSize: 15, humanStartsAs: 'X' };
const cpuO: GameConfig = { mode: 'cpu', difficulty: 'medium', boardSize: 15, humanStartsAs: 'O' };
const local: GameConfig = { mode: 'local', difficulty: 'medium', boardSize: 15, humanStartsAs: 'X' };

/** Copia profunda para comprobar que la entrada no se mutó. */
function snapshot(estado: EstadoPartida): string {
  return JSON.stringify(estado);
}

/** Aplica una secuencia alternando X y O desde el turno actual. */
function jugar(estado: EstadoPartida, celdas: Array<[number, number]>): EstadoPartida {
  let e = estado;
  for (const [r, c] of celdas) {
    const siguiente = aplicarJugada(e, e.turno, r, c);
    expect(siguiente).not.toBe(e);
    e = siguiente;
  }
  return e;
}

/** X gana en la fila 0: X en (0,0..4), O en (1,0..3). */
const victoriaX: Array<[number, number]> = [
  [0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3], [0, 4],
];

/**
 * Tablero 12x12 lleno sin 5 en raya en ninguna dirección, salvo la última
 * casilla (11,11), que queda vacía. Patrón: X si (c + 2r) mod 4 < 2.
 */
function tableroCasiLleno(): { tablero: CellValue[][]; ultima: Player } {
  const size = 12;
  const marca = (r: number, c: number): Player => ((c + 2 * r) % 4 < 2 ? 'X' : 'O');
  const tablero: CellValue[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => marca(r, c))
  );
  const ultima = marca(11, 11);
  tablero[11][11] = null;
  return { tablero, ultima };
}

describe('crearPartida', () => {
  it('crea un tablero vacío del tamaño de la config, X primero, en curso y sin jugadas', () => {
    for (const boardSize of [12, 15, 19] as const) {
      const e = crearPartida({ ...cpuX, boardSize });
      expect(e.tablero).toHaveLength(boardSize);
      for (const fila of e.tablero) {
        expect(fila).toHaveLength(boardSize);
        expect(fila.every((v) => v === null)).toBe(true);
      }
      expect(e.turno).toBe('X');
      expect(e.fase).toBe('en-curso');
      expect(e.jugadas).toEqual([]);
      expect(e.victoria).toBeNull();
      expect(e.empate).toBe(false);
    }
  });

  it('X mueve primero aunque el humano juegue con O', () => {
    expect(crearPartida(cpuO).turno).toBe('X');
  });
});

describe('aplicarJugada', () => {
  it('coloca la ficha, registra el MoveRecord con etiqueta y alterna el turno', () => {
    const e0 = crearPartida(cpuX);
    const antes = snapshot(e0);
    const e1 = aplicarJugada(e0, 'X', 2, 0);

    expect(snapshot(e0)).toBe(antes);
    expect(e1.tablero[2][0]).toBe('X');
    expect(e1.jugadas).toEqual([{ index: 1, player: 'X', row: 2, col: 0, label: 'A3' }]);
    expect(e1.turno).toBe('O');
    expect(e1.fase).toBe('en-curso');
  });

  it('X mueve primero y el turno alterna en una secuencia de varias jugadas', () => {
    let e = crearPartida(local);
    const celdas: Array<[number, number]> = [[7, 7], [7, 8], [8, 8], [6, 6], [9, 9], [0, 14]];
    const esperado: Player[] = ['X', 'O', 'X', 'O', 'X', 'O'];
    celdas.forEach(([r, c], i) => {
      expect(e.turno).toBe(esperado[i]);
      e = aplicarJugada(e, e.turno, r, c);
      expect(e.tablero[r][c]).toBe(esperado[i]);
    });
    expect(e.turno).toBe('X');
    expect(e.jugadas.map((m) => m.player)).toEqual(esperado);
    expect(e.jugadas.map((m) => m.index)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(e.jugadas.map((m) => m.label)).toEqual(['H8', 'I8', 'I9', 'G7', 'J10', 'O1']);
  });

  it('casilla ocupada no hace nada', () => {
    const e1 = aplicarJugada(crearPartida(local), 'X', 5, 5);
    const antes = snapshot(e1);
    const e2 = aplicarJugada(e1, 'O', 5, 5);
    expect(e2).toBe(e1);
    expect(snapshot(e1)).toBe(antes);
  });

  it('casilla fuera del tablero no hace nada', () => {
    const e0 = crearPartida(local);
    for (const [r, c] of [[-1, 0], [0, -1], [15, 0], [0, 15], [15, 15], [1.5, 2]]) {
      expect(aplicarJugada(e0, 'X', r, c)).toBe(e0);
    }
  });

  it('jugador fuera de turno no hace nada', () => {
    const e0 = crearPartida(local);
    expect(aplicarJugada(e0, 'O', 0, 0)).toBe(e0);
    const e1 = aplicarJugada(e0, 'X', 0, 0);
    expect(aplicarJugada(e1, 'X', 1, 1)).toBe(e1);
  });

  it('la victoria termina la partida y bloquea jugadas posteriores', () => {
    const e = jugar(crearPartida(local), victoriaX);
    expect(e.fase).toBe('terminada');
    expect(e.victoria?.winner).toBe('X');
    expect(e.victoria?.line).toHaveLength(5);
    expect(e.empate).toBe(false);
    expect(e.jugadas).toHaveLength(9);

    expect(aplicarJugada(e, 'O', 10, 10)).toBe(e);
    expect(aplicarJugada(e, 'X', 10, 10)).toBe(e);
  });

  it('el empate (tablero lleno sin ganador) termina la partida y bloquea jugadas', () => {
    const { tablero, ultima } = tableroCasiLleno();
    const e0: EstadoPartida = {
      ...crearPartida({ ...local, boardSize: 12 }),
      tablero,
      turno: ultima,
    };
    const antes = snapshot(e0);
    const e1 = aplicarJugada(e0, ultima, 11, 11);

    expect(snapshot(e0)).toBe(antes);
    expect(e1.fase).toBe('terminada');
    expect(e1.empate).toBe(true);
    expect(e1.victoria).toBeNull();

    // Aunque no queden casillas, cualquier intento devuelve el mismo estado.
    expect(aplicarJugada(e1, 'X', 0, 0)).toBe(e1);
    expect(aplicarJugada(e1, 'O', 0, 0)).toBe(e1);
  });
});

describe('deshacer', () => {
  it('modo cpu en turno del humano con 2 o más jugadas revierte 2', () => {
    const e2 = jugar(crearPartida(cpuX), [[7, 7], [7, 8]]);
    expect(e2.turno).toBe('X');
    const antes = snapshot(e2);
    const d = deshacer(e2, cpuX);

    expect(snapshot(e2)).toBe(antes);
    expect(d.jugadas).toEqual([]);
    expect(d.tablero[7][7]).toBeNull();
    expect(d.tablero[7][8]).toBeNull();
    expect(d.turno).toBe('X');
  });

  it('modo cpu con humano O: revierte 2 en su turno', () => {
    const e3 = jugar(crearPartida(cpuO), [[7, 7], [7, 8], [8, 8]]);
    expect(e3.turno).toBe('O');
    const d = deshacer(e3, cpuO);
    expect(d.jugadas).toHaveLength(1);
    expect(d.tablero[8][8]).toBeNull();
    expect(d.tablero[7][8]).toBeNull();
    expect(d.tablero[7][7]).toBe('X');
    expect(d.turno).toBe('O');
  });

  it('modo cpu fuera del turno del humano (CPU pensando) revierte 1', () => {
    const e3 = jugar(crearPartida(cpuX), [[7, 7], [7, 8], [8, 8]]);
    expect(e3.turno).toBe('O');
    const d = deshacer(e3, cpuX);
    expect(d.jugadas).toHaveLength(2);
    expect(d.tablero[8][8]).toBeNull();
    expect(d.tablero[7][8]).toBe('O');
    expect(d.turno).toBe('X');
  });

  it('modo cpu con 1 sola jugada revierte 1 y el turno vuelve a X', () => {
    // Humano O: la CPU (X) jugó primero y ahora es turno del humano.
    const e1 = jugar(crearPartida(cpuO), [[7, 7]]);
    expect(e1.turno).toBe('O');
    const d = deshacer(e1, cpuO);
    expect(d.jugadas).toEqual([]);
    expect(d.tablero[7][7]).toBeNull();
    expect(d.turno).toBe('X');
  });

  it('modo local revierte siempre 1', () => {
    const e3 = jugar(crearPartida(local), [[7, 7], [7, 8], [8, 8]]);
    const d1 = deshacer(e3, local);
    expect(d1.jugadas).toHaveLength(2);
    expect(d1.tablero[8][8]).toBeNull();
    expect(d1.turno).toBe('X');

    const d2 = deshacer(d1, local);
    expect(d2.jugadas).toHaveLength(1);
    expect(d2.tablero[7][8]).toBeNull();
    expect(d2.turno).toBe('O');
  });

  it('con 0 jugadas restantes el turno vuelve a X', () => {
    const e1 = jugar(crearPartida(local), [[7, 7]]);
    const d = deshacer(e1, local);
    expect(d.jugadas).toEqual([]);
    expect(d.tablero.every((f) => f.every((v) => v === null))).toBe(true);
    expect(d.turno).toBe('X');
  });

  it('sin jugadas no hace nada', () => {
    const e0 = crearPartida(cpuX);
    expect(deshacer(e0, cpuX)).toBe(e0);
    expect(deshacer(e0, local)).toBe(e0);
  });

  it('con la partida terminada no hace nada', () => {
    const e = jugar(crearPartida(local), victoriaX);
    const antes = snapshot(e);
    expect(deshacer(e, local)).toBe(e);
    expect(deshacer(e, cpuX)).toBe(e);
    expect(snapshot(e)).toBe(antes);
  });
});

describe('puedePedirPista', () => {
  it('modo cpu: true en turno del humano sin CPU pensando', () => {
    expect(puedePedirPista(crearPartida(cpuX), cpuX, false)).toBe(true);
  });

  it('modo cpu: false en turno del humano con CPU pensando', () => {
    expect(puedePedirPista(crearPartida(cpuX), cpuX, true)).toBe(false);
  });

  it('modo cpu: false en turno de la CPU', () => {
    // Humano O, partida nueva: le toca a X (la CPU).
    const e0 = crearPartida(cpuO);
    expect(puedePedirPista(e0, cpuO, false)).toBe(false);
    expect(puedePedirPista(e0, cpuO, true)).toBe(false);
    const e1 = jugar(crearPartida(cpuX), [[7, 7]]);
    expect(puedePedirPista(e1, cpuX, false)).toBe(false);
  });

  it('modo local: true mientras la partida está en curso, para ambos jugadores', () => {
    const e0 = crearPartida(local);
    expect(puedePedirPista(e0, local, false)).toBe(true);
    const e1 = jugar(e0, [[7, 7]]);
    expect(e1.turno).toBe('O');
    expect(puedePedirPista(e1, local, false)).toBe(true);
  });

  it('false con la partida terminada (cpu y local)', () => {
    const e = jugar(crearPartida(local), victoriaX);
    expect(puedePedirPista(e, local, false)).toBe(false);
    expect(puedePedirPista(e, cpuX, false)).toBe(false);
    expect(puedePedirPista(e, cpuO, false)).toBe(false);
  });
});

describe('registrarResultado', () => {
  const base: ScoreStats = { xWins: 0, oWins: 0, draws: 0, streak: 0, streakPlayer: null };

  it('no muta las estadísticas de entrada', () => {
    const s = { ...base, xWins: 2, streak: 2, streakPlayer: 'X' as Player };
    const antes = JSON.stringify(s);
    registrarResultado(s, 'X');
    registrarResultado(s, null);
    expect(JSON.stringify(s)).toBe(antes);
  });

  it('victoria de X suma a xWins y empieza racha en 1', () => {
    expect(registrarResultado(base, 'X')).toEqual({
      xWins: 1, oWins: 0, draws: 0, streak: 1, streakPlayer: 'X',
    });
  });

  it('victoria de O suma a oWins', () => {
    expect(registrarResultado(base, 'O')).toEqual({
      xWins: 0, oWins: 1, draws: 0, streak: 1, streakPlayer: 'O',
    });
  });

  it('el mismo ganador sube la racha', () => {
    let s = registrarResultado(base, 'O');
    s = registrarResultado(s, 'O');
    s = registrarResultado(s, 'O');
    expect(s).toEqual({ xWins: 0, oWins: 3, draws: 0, streak: 3, streakPlayer: 'O' });
  });

  it('otro ganador deja la racha en 1', () => {
    let s = registrarResultado(base, 'X');
    s = registrarResultado(s, 'X');
    s = registrarResultado(s, 'O');
    expect(s).toEqual({ xWins: 2, oWins: 1, draws: 0, streak: 1, streakPlayer: 'O' });
  });

  it('empate suma a draws y reinicia la racha', () => {
    let s = registrarResultado(base, 'X');
    s = registrarResultado(s, 'X');
    s = registrarResultado(s, null);
    expect(s).toEqual({ xWins: 2, oWins: 0, draws: 1, streak: 0, streakPlayer: null });
    s = registrarResultado(s, 'X');
    expect(s.streak).toBe(1);
    expect(s.streakPlayer).toBe('X');
  });
});
