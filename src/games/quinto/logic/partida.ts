// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Portado de referencia/sala-aistudio/src/components/QuintoGame.tsx
// (applyMove, handleUndo, handleHint, recordOutcome), sin React ni efectos.
// Todas las funciones devuelven un estado nuevo y no mutan la entrada.
import { cloneBoard, createEmptyBoard, getOpponent, inBounds } from './board';
import { checkWinFromMove, isBoardFull } from './rules';
import { toCoordLabel } from './types';
import type { CellValue, GameConfig, MoveRecord, Player, ScoreStats, WinResult } from './types';

export type FasePartida = 'en-curso' | 'terminada';

export interface EstadoPartida {
  tablero: CellValue[][];
  turno: Player;
  fase: FasePartida;
  jugadas: MoveRecord[];
  /** Línea ganadora si la partida terminó con victoria. */
  victoria: WinResult | null;
  /** true si la partida terminó con el tablero lleno y sin ganador. */
  empate: boolean;
}

/** Tablero vacío del tamaño de la config, X mueve primero, sin jugadas. */
export function crearPartida(config: GameConfig): EstadoPartida {
  return {
    tablero: createEmptyBoard(config.boardSize),
    turno: 'X',
    fase: 'en-curso',
    jugadas: [],
    victoria: null,
    empate: false,
  };
}

/**
 * Coloca la ficha de `jugador` en (fila, columna). Devuelve el mismo estado
 * (sin cambios) si la partida terminó, si no es su turno, si la casilla está
 * fuera del tablero o si está ocupada.
 */
export function aplicarJugada(
  estado: EstadoPartida,
  jugador: Player,
  fila: number,
  columna: number
): EstadoPartida {
  if (estado.fase !== 'en-curso') return estado;
  if (jugador !== estado.turno) return estado;
  if (!Number.isInteger(fila) || !Number.isInteger(columna)) return estado;
  if (!inBounds(estado.tablero.length, fila, columna)) return estado;
  if (estado.tablero[fila][columna] !== null) return estado;

  const tablero = cloneBoard(estado.tablero);
  tablero[fila][columna] = jugador;

  const jugada: MoveRecord = {
    index: estado.jugadas.length + 1,
    player: jugador,
    row: fila,
    col: columna,
    label: toCoordLabel(fila, columna),
  };
  const jugadas = [...estado.jugadas, jugada];

  const victoria = checkWinFromMove(tablero, fila, columna);
  if (victoria) {
    return { tablero, turno: jugador, fase: 'terminada', jugadas, victoria, empate: false };
  }

  if (isBoardFull(tablero)) {
    return { tablero, turno: jugador, fase: 'terminada', jugadas, victoria: null, empate: true };
  }

  return {
    tablero,
    turno: getOpponent(jugador),
    fase: 'en-curso',
    jugadas,
    victoria: null,
    empate: false,
  };
}

/**
 * Revierte jugadas. No hace nada si la partida terminó o no hay jugadas.
 * Modo local: revierte 1. Modo cpu: revierte 2 si hay al menos 2 jugadas y es
 * el turno del humano (la CPU ya respondió); si no, revierte 1.
 * El turno pasa al rival de la última jugada que queda; con 0 jugadas, a X.
 */
export function deshacer(estado: EstadoPartida, config: GameConfig): EstadoPartida {
  if (estado.fase !== 'en-curso' || estado.jugadas.length === 0) return estado;

  const pasos =
    config.mode === 'cpu' &&
    estado.jugadas.length >= 2 &&
    estado.turno === config.humanStartsAs
      ? 2
      : 1;

  const jugadas = estado.jugadas.slice(0, estado.jugadas.length - pasos);
  const tablero = cloneBoard(estado.tablero);
  for (const j of estado.jugadas.slice(jugadas.length)) {
    tablero[j.row][j.col] = null;
  }

  const ultima = jugadas[jugadas.length - 1];
  const turno: Player = ultima ? getOpponent(ultima.player) : 'X';

  return { tablero, turno, fase: 'en-curso', jugadas, victoria: null, empate: false };
}

/**
 * Modo cpu: true solo en turno del humano y sin CPU pensando (la CPU juega
 * con la marca contraria a config.humanStartsAs).
 * Modo local: true mientras la partida esté en curso.
 * false con la partida terminada.
 */
export function puedePedirPista(
  estado: EstadoPartida,
  config: GameConfig,
  cpuPensando: boolean
): boolean {
  if (estado.fase !== 'en-curso') return false;
  if (config.mode === 'local') return true;
  return estado.turno === config.humanStartsAs && !cpuPensando;
}

/**
 * Suma el resultado a las estadísticas. `ganador` null significa empate:
 * suma a draws y reinicia la racha. Una victoria suma a xWins u oWins y sube
 * la racha si el ganador repite; si no, la deja en 1.
 */
export function registrarResultado(estadisticas: ScoreStats, ganador: Player | null): ScoreStats {
  if (ganador === null) {
    return { ...estadisticas, draws: estadisticas.draws + 1, streak: 0, streakPlayer: null };
  }
  const streak = estadisticas.streakPlayer === ganador ? estadisticas.streak + 1 : 1;
  return {
    ...estadisticas,
    xWins: ganador === 'X' ? estadisticas.xWins + 1 : estadisticas.xWins,
    oWins: ganador === 'O' ? estadisticas.oWins + 1 : estadisticas.oWins,
    streak,
    streakPlayer: ganador,
  };
}
