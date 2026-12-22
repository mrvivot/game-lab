// Test de dificultad por alcance. Con los parámetros del GDD, dos CPU nunca
// terminan una partida entre sí (rallies de cientos de golpes), así que la
// dificultad se mide con un tiro cruzado idéntico: la pelota llega al fondo
// de la cancha antes de lo que la paleta lenta puede recorrer.
import { describe, expect, it } from 'vitest';
import { pasoIA } from './ia';
import { moverPelota, rebotarParedes, xFrentePaleta } from './fisica';
import {
  BALL_RADIUS,
  DT,
  PADDLE_H,
  PADDLE_MIN_Y,
  type Dificultad,
  type EstadoPaleta,
  type EstadoPelota,
  type Rng,
} from './types';

function mulberry32(semilla: number): Rng {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tiro cruzado: sale del centro hacia la derecha y llega abajo, lejos de la paleta CPU (arriba). */
function alcanzaElTiro(dificultad: Dificultad, semilla: number, destinoY: number): boolean {
  const rng = mulberry32(semilla);
  const xContacto = xFrentePaleta('derecha') - BALL_RADIUS;
  const vx = 620;
  const tiempo = (xContacto - 480) / vx;
  const pelota: EstadoPelota = { x: 480, y: 20, vx, vy: (destinoY - 20) / tiempo, spin: 0, smash: false };
  const paleta: EstadoPaleta = { y: PADDLE_MIN_Y, prevY: PADDLE_MIN_Y, iaObjetivoY: 0, iaTimer: 0, iaError: 0 };
  for (let i = 0; i < 120 * 3 && pelota.x < xContacto; i++) {
    pasoIA(paleta, 'derecha', pelota, dificultad, DT, rng);
    moverPelota(pelota, DT);
    rebotarParedes(pelota);
  }
  const centro = paleta.y + PADDLE_H / 2;
  return Math.abs(centro - pelota.y) <= PADDLE_H / 2 + BALL_RADIUS;
}

describe('dificultad de la CPU (alcance)', () => {
  const semillas = Array.from({ length: 20 }, (_, i) => i + 1);
  const aciertos = (d: Dificultad): number => semillas.filter((s) => alcanzaElTiro(d, s, 400)).length;

  it('hard llega al tiro cruzado en las 20 semillas', () => {
    expect(aciertos('hard')).toBe(20);
  });

  it('easy no llega nunca al mismo tiro', () => {
    expect(aciertos('easy')).toBe(0);
  });

  it('el alcance crece con la dificultad: easy ≤ medium ≤ hard', () => {
    const e = aciertos('easy');
    const m = aciertos('medium');
    const h = aciertos('hard');
    expect(e).toBeLessThanOrEqual(m);
    expect(m).toBeLessThanOrEqual(h);
  });

  it('es determinista: misma semilla, mismo resultado', () => {
    expect(alcanzaElTiro('medium', 7, 400)).toBe(alcanzaElTiro('medium', 7, 400));
  });
});
