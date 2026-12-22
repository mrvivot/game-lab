// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Física de Pong: paletas, pelota, paredes, golpes, spin y saque.
import {
  ACELERACION_GOLPE,
  ACELERACION_SMASH,
  ANGULO_GOLPE_DIVISOR,
  ANGULO_SAQUE_MAX,
  BALL_RADIUS,
  BASE_BALL_SPEED,
  COURT_H,
  COURT_W,
  MAX_BALL_SPEED,
  PADDLE_H,
  PADDLE_MARGIN,
  PADDLE_MAX_Y,
  PADDLE_MIN_Y,
  PADDLE_SPEED,
  PADDLE_W,
  SMASH_OFFSET,
  SMASH_VEL_PALETA,
  SPIN_CURVA,
  SPIN_DECAIMIENTO,
  SPIN_DIVISOR,
  SPIN_MAX,
  SUAVIZADO_OBJETIVO,
  type EntradaPaleta,
  type EstadoPelota,
  type Lado,
  type Rng,
} from './types';

export function acotar(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function acotarPaleta(y: number): number {
  return acotar(y, PADDLE_MIN_Y, PADDLE_MAX_Y);
}

/** Borde de la paleta que mira a la cancha (x de contacto). */
export function xFrentePaleta(lado: Lado): number {
  return lado === 'izquierda' ? PADDLE_MARGIN + PADDLE_W : COURT_W - PADDLE_MARGIN - PADDLE_W;
}

/** Mueve una paleta humana un paso según su entrada. objetivoY tiene prioridad sobre dir. */
export function moverPaletaHumana(y: number, entrada: EntradaPaleta, dt: number): number {
  const objetivo = entrada.objetivoY;
  if (objetivo !== undefined && objetivo !== null && Number.isFinite(objetivo)) {
    return acotarPaleta(y + (objetivo - y) * Math.min(1, dt * SUAVIZADO_OBJETIVO));
  }
  const dir = entrada.dir ?? 0;
  return acotarPaleta(y + dir * PADDLE_SPEED * dt);
}

/** spin × 0,99^(dt × 60): mismo decaimiento por segundo con cualquier paso. */
export function decaerSpin(spin: number, dt: number): number {
  return spin * Math.pow(SPIN_DECAIMIENTO, dt * 60);
}

/** Pelota en el centro con velocidad base hacia `dir` y ángulo aleatorio en ±0,26 rad. */
export function pelotaDeSaque(dir: 1 | -1, rng: Rng): EstadoPelota {
  const angulo = (rng() * 2 - 1) * ANGULO_SAQUE_MAX;
  return {
    x: COURT_W / 2,
    y: COURT_H / 2,
    vx: Math.cos(angulo) * BASE_BALL_SPEED * dir,
    vy: Math.sin(angulo) * BASE_BALL_SPEED,
    spin: 0,
    smash: false,
  };
}

/** Rebote en paredes superior/inferior: invierte vy y clampea al radio. Muta la pelota. */
export function rebotarParedes(p: EstadoPelota): boolean {
  if (p.y - BALL_RADIUS <= 0) {
    p.y = BALL_RADIUS;
    p.vy = Math.abs(p.vy);
    return true;
  }
  if (p.y + BALL_RADIUS >= COURT_H) {
    p.y = COURT_H - BALL_RADIUS;
    p.vy = -Math.abs(p.vy);
    return true;
  }
  return false;
}

/** ¿La pelota toca la paleta de `lado` (con y = borde superior) yendo hacia ella? */
export function tocaPaleta(p: EstadoPelota, lado: Lado, paletaY: number): boolean {
  const verticales = p.y + BALL_RADIUS >= paletaY && p.y - BALL_RADIUS <= paletaY + PADDLE_H;
  if (!verticales) return false;
  if (lado === 'izquierda') {
    return (
      p.vx < 0 &&
      p.x - BALL_RADIUS <= PADDLE_MARGIN + PADDLE_W &&
      p.x + BALL_RADIUS >= PADDLE_MARGIN
    );
  }
  return (
    p.vx > 0 &&
    p.x + BALL_RADIUS >= COURT_W - PADDLE_MARGIN - PADDLE_W &&
    p.x - BALL_RADIUS <= COURT_W - PADDLE_MARGIN
  );
}

export interface ResultadoGolpe {
  smash: boolean;
  velocidad: number;
  angulo: number;
}

/**
 * Aplica el golpe de paleta (muta la pelota). El ángulo sale del offset de
 * impacto normalizado × π/3,4; suma +34 (+78 si smash) con tope 980; el spin
 * es velPaleta / 420 acotado a ±1,2. Smash: |velPaleta| > 260 y |offset| > 0,3.
 */
export function golpear(p: EstadoPelota, lado: Lado, paletaY: number, velPaleta: number): ResultadoGolpe {
  const offset = acotar((p.y - (paletaY + PADDLE_H / 2)) / (PADDLE_H / 2), -1, 1);
  const smash = Math.abs(velPaleta) > SMASH_VEL_PALETA && Math.abs(offset) > SMASH_OFFSET;
  const actual = Math.hypot(p.vx, p.vy);
  const velocidad = Math.min(MAX_BALL_SPEED, actual + (smash ? ACELERACION_SMASH : ACELERACION_GOLPE));
  const angulo = offset * (Math.PI / ANGULO_GOLPE_DIVISOR);
  const sentido = lado === 'izquierda' ? 1 : -1;
  p.x = lado === 'izquierda' ? xFrentePaleta(lado) + BALL_RADIUS + 1 : xFrentePaleta(lado) - BALL_RADIUS - 1;
  p.vx = Math.cos(angulo) * velocidad * sentido;
  p.vy = Math.sin(angulo) * velocidad;
  p.spin = acotar(velPaleta / SPIN_DIVISOR, -SPIN_MAX, SPIN_MAX);
  p.smash = smash || velocidad > BASE_BALL_SPEED * 1.55;
  return { smash, velocidad, angulo };
}

/** Aplica curva por spin, decaimiento y desplazamiento de un paso. Muta la pelota. */
export function moverPelota(p: EstadoPelota, dt: number): void {
  p.vy += p.spin * dt * SPIN_CURVA;
  p.spin = decaerSpin(p.spin, dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

/** Lado que anota si la pelota salió por completo de la cancha, o null. */
export function anotador(p: EstadoPelota): Lado | null {
  if (p.x + BALL_RADIUS < 0) return 'derecha';
  if (p.x - BALL_RADIUS > COURT_W) return 'izquierda';
  return null;
}
