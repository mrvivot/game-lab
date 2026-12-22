// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Tipos y constantes de Pong (docs/gdd/pong.md, sección 3).

export type Modo = 'cpu' | 'local';
export type Dificultad = 'easy' | 'medium' | 'hard';
export type PuntajeObjetivo = 5 | 7 | 11;
export type Lado = 'izquierda' | 'derecha';
export type Fase = 'cuenta' | 'jugando' | 'terminada';

/** Generador de azar inyectado: devuelve un número en [0, 1). */
export type Rng = () => number;

/** Config que elige el jugador y se guarda en localStorage. */
export interface PongConfig {
  mode: Modo;
  difficulty: Dificultad;
  targetScore: PuntajeObjetivo;
}

/** Estadísticas guardadas en localStorage. */
export interface PongStats {
  p1Wins: number;
  p2Wins: number;
  gamesPlayed: number;
  bestRally: number;
}

/**
 * Config interna de la simulación. `ia[lado]` es la dificultad de la CPU que
 * mueve esa paleta, o null si la mueve un humano.
 */
export interface ConfigPartida {
  objetivo: number;
  ia: { izquierda: Dificultad | null; derecha: Dificultad | null };
}

/**
 * Entrada de una paleta en un paso. Si `objetivoY` no es null tiene prioridad
 * sobre `dir`. `objetivoY` es la Y deseada del borde superior de la paleta
 * (igual que en el prototipo: el render resta PADDLE_H / 2 al puntero).
 */
export interface EntradaPaleta {
  dir?: -1 | 0 | 1;
  objetivoY?: number | null;
}

export interface Entradas {
  izquierda: EntradaPaleta;
  derecha: EntradaPaleta;
}

export interface EstadoPaleta {
  /** Borde superior de la paleta. */
  y: number;
  /** y al empezar el último paso (para calcular su velocidad). */
  prevY: number;
  /** Centro de paleta al que apunta la IA. */
  iaObjetivoY: number;
  /** Tiempo hasta el próximo recálculo de la IA. */
  iaTimer: number;
  /** Error aleatorio sumado a la predicción de la IA. */
  iaError: number;
}

export interface EstadoPelota {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  /** Último golpe fue smash o la pelota va muy rápida (para el render). */
  smash: boolean;
}

export interface EstadoPong {
  fase: Fase;
  /** Segundos transcurridos de la cuenta regresiva actual. */
  cuentaT: number;
  pelota: EstadoPelota;
  izquierda: EstadoPaleta;
  derecha: EstadoPaleta;
  puntos: { izquierda: number; derecha: number };
  /** Golpes de paleta seguidos desde el último saque. */
  rally: number;
  /** Mejor rally de la partida. */
  mejorRally: number;
  ultimoAnotador: Lado | null;
  ganador: Lado | null;
}

export const COURT_W = 960;
export const COURT_H = 580;
export const PADDLE_W = 14;
export const PADDLE_H = 98;
export const PADDLE_MARGIN = 32;
export const PADDLE_SPEED = 560;
/** Distancia mínima de la paleta a los bordes superior e inferior. */
export const PADDLE_BORDE = 8;
export const PADDLE_MIN_Y = PADDLE_BORDE;
export const PADDLE_MAX_Y = COURT_H - PADDLE_H - PADDLE_BORDE;
export const BALL_RADIUS = 10;
export const BASE_BALL_SPEED = 460;
export const MAX_BALL_SPEED = 980;

/** Paso fijo de simulación en segundos. */
export const DT = 1 / 120;

/** Suavizado del objetivoY: y += (objetivo − y) × min(1, dt × SUAVIZADO). */
export const SUAVIZADO_OBJETIVO = 18;

export const CUENTA_POR_NUMERO = 0.44;
export const DURACION_CUENTA = 3 * CUENTA_POR_NUMERO;

/** Ángulo máximo de saque (±). */
export const ANGULO_SAQUE_MAX = 0.26;

/** Ángulo máximo de golpe: offset normalizado × π / 3,4. */
export const ANGULO_GOLPE_DIVISOR = 3.4;
export const ACELERACION_GOLPE = 34;
export const ACELERACION_SMASH = 78;
export const SMASH_VEL_PALETA = 260;
export const SMASH_OFFSET = 0.3;
export const SPIN_MAX = 1.2;
/** spin = velocidad de paleta / SPIN_DIVISOR (acotado a ±SPIN_MAX). */
export const SPIN_DIVISOR = 420;
/** Curva: vy += spin × dt × SPIN_CURVA. */
export const SPIN_CURVA = 165;
/** Decaimiento: spin ×= SPIN_DECAIMIENTO^(dt × 60). */
export const SPIN_DECAIMIENTO = 0.99;

export interface ParametrosIA {
  intervalo: number;
  /** Error máximo (±) en px. */
  error: number;
  velocidad: number;
}

export const IA: Readonly<Record<Dificultad, ParametrosIA>> = Object.freeze({
  easy: { intervalo: 0.24, error: 33, velocidad: 320 },
  medium: { intervalo: 0.14, error: 17, velocidad: 445 },
  hard: { intervalo: 0.06, error: 6, velocidad: 590 },
});
