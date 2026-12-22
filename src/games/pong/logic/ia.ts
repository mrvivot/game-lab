// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// IA de Pong: predicción con rebotes virtuales, error y velocidad según dificultad.
import { acotarPaleta, xFrentePaleta } from './fisica';
import {
  BALL_RADIUS,
  COURT_H,
  IA,
  PADDLE_H,
  type Dificultad,
  type EstadoPaleta,
  type EstadoPelota,
  type Lado,
  type Rng,
} from './types';

/**
 * Predice la Y de la pelota cuando llegue a `targetX`, reflejando virtualmente
 * en las paredes (el centro de la pelota se mueve entre BALL_RADIUS y
 * COURT_H − BALL_RADIUS). Si vx es 0 o la pelota se aleja de targetX,
 * devuelve el centro de la cancha. No considera el spin.
 */
export function predictBallY(bx: number, by: number, vx: number, vy: number, targetX: number): number {
  if (vx === 0) return COURT_H / 2;
  const tiempo = (targetX - bx) / vx;
  if (tiempo <= 0) return COURT_H / 2;
  const y = by + vy * tiempo;
  const minY = BALL_RADIUS;
  const span = COURT_H - BALL_RADIUS - minY;
  let rel = (y - minY) % (span * 2);
  if (rel < 0) rel += span * 2;
  if (rel > span) rel = span * 2 - rel;
  return minY + rel;
}

/**
 * Un paso de IA para la paleta de `lado` (muta `paleta`). Cada intervalo
 * (según dificultad) recalcula el objetivo: si la pelota viene, la predicción
 * + error aleatorio en ±error; si se aleja, el centro + error × 0,4. Después
 * mueve el centro de la paleta hacia el objetivo a la velocidad de la dificultad.
 */
export function pasoIA(
  paleta: EstadoPaleta,
  lado: Lado,
  pelota: EstadoPelota,
  dificultad: Dificultad,
  dt: number,
  rng: Rng,
): void {
  const p = IA[dificultad];
  paleta.iaTimer -= dt;
  if (paleta.iaTimer <= 0) {
    paleta.iaTimer = p.intervalo;
    paleta.iaError = (rng() * 2 - 1) * p.error;
    const viene = lado === 'derecha' ? pelota.vx > 0 : pelota.vx < 0;
    paleta.iaObjetivoY = viene
      ? predictBallY(pelota.x, pelota.y, pelota.vx, pelota.vy, xFrentePaleta(lado)) + paleta.iaError
      : COURT_H / 2 + paleta.iaError * 0.4;
  }
  const diff = paleta.iaObjetivoY - (paleta.y + PADDLE_H / 2);
  const paso = Math.sign(diff) * Math.min(Math.abs(diff), p.velocidad * dt);
  paleta.y = acotarPaleta(paleta.y + paso);
}
