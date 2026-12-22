import { describe, expect, it } from 'vitest';
import { pasoIA, predictBallY } from './ia';
import { BALL_RADIUS, COURT_H, DT, PADDLE_H, type EstadoPaleta, type EstadoPelota } from './types';

const MIN = BALL_RADIUS;
const MAX = COURT_H - BALL_RADIUS;

describe('predictBallY', () => {
  it('sin rebotes: línea recta', () => {
    expect(predictBallY(100, 300, 400, 100, 500)).toBeCloseTo(400);
    expect(predictBallY(500, 300, -400, -100, 100)).toBeCloseTo(200);
  });

  it('un rebote en la pared inferior', () => {
    // Llegaría a y = 300 + 400 = 700 → se refleja en 570: 570 − 130 = 440.
    expect(predictBallY(100, 300, 400, 400, 500)).toBeCloseTo(2 * MAX - 700);
  });

  it('un rebote en la pared superior', () => {
    // y libre = 100 − 300 = −200 → reflejo en 10: 10 + 210 = 220.
    expect(predictBallY(100, 100, 400, -300, 500)).toBeCloseTo(2 * MIN + 200);
  });

  it('dos rebotes (abajo y arriba)', () => {
    // span = 560. y libre = 290 + 1000 = 1290 → rel 1280 − 1120 = 160 → 170.
    expect(predictBallY(0, 290, 100, 100, 1000)).toBeCloseTo(170);
  });

  it('pelota en el límite: queda dentro de [radio, alto − radio]', () => {
    expect(predictBallY(100, MIN, 400, 0, 500)).toBeCloseTo(MIN);
    expect(predictBallY(100, MAX, 400, 0, 500)).toBeCloseTo(MAX);
    for (let vy = -2000; vy <= 2000; vy += 137) {
      const y = predictBallY(10, 300, 300, vy, 900);
      expect(y).toBeGreaterThanOrEqual(MIN - 1e-9);
      expect(y).toBeLessThanOrEqual(MAX + 1e-9);
    }
  });

  it('vx = 0 o pelota alejándose: centro', () => {
    expect(predictBallY(100, 50, 0, 100, 500)).toBe(COURT_H / 2);
    expect(predictBallY(600, 50, 400, 100, 500)).toBe(COURT_H / 2);
  });
});

function paleta(y = 241): EstadoPaleta {
  return { y, prevY: y, iaObjetivoY: COURT_H / 2, iaTimer: 0, iaError: 0 };
}

function pelota(p: Partial<EstadoPelota>): EstadoPelota {
  return { x: 480, y: 290, vx: 0, vy: 0, spin: 0, smash: false, ...p };
}

describe('pasoIA', () => {
  it('si la pelota viene, apunta a la predicción + error y se mueve a su velocidad máxima', () => {
    const pal = paleta(241);
    const b = pelota({ x: 480, y: 100, vx: 460, vy: 0 });
    pasoIA(pal, 'derecha', b, 'hard', DT, () => 0.5);
    expect(pal.iaError).toBe(0);
    expect(pal.iaObjetivoY).toBeCloseTo(100);
    expect(pal.iaTimer).toBeCloseTo(0.06);
    expect(pal.y).toBeCloseTo(241 - 590 / 120);
  });

  it('velocidades por dificultad: 320 / 445 / 590 px/s', () => {
    for (const [d, v] of [['easy', 320], ['medium', 445], ['hard', 590]] as const) {
      const pal = paleta(241);
      pasoIA(pal, 'izquierda', pelota({ x: 480, y: 500, vx: -460 }), d, DT, () => 0.5);
      expect(pal.y).toBeCloseTo(241 + v / 120);
    }
  });

  it('error máximo por dificultad: ±33 / ±17 / ±6', () => {
    for (const [d, e] of [['easy', 33], ['medium', 17], ['hard', 6]] as const) {
      const a = paleta();
      pasoIA(a, 'derecha', pelota({ vx: 460 }), d, DT, () => 0);
      expect(a.iaError).toBeCloseTo(-e);
      const b = paleta();
      pasoIA(b, 'derecha', pelota({ vx: 460 }), d, DT, () => 1);
      expect(b.iaError).toBeCloseTo(e);
    }
  });

  it('no se pasa del objetivo', () => {
    const pal = paleta(241);
    pasoIA(pal, 'derecha', pelota({ x: 480, y: 291, vx: 460 }), 'hard', DT, () => 0.5);
    expect(pal.y + PADDLE_H / 2).toBeCloseTo(291);
  });

  it('si la pelota se aleja vuelve al centro + error × 0,4', () => {
    const pal = paleta(50);
    pasoIA(pal, 'derecha', pelota({ vx: -460, y: 20 }), 'easy', DT, () => 1);
    expect(pal.iaObjetivoY).toBeCloseTo(COURT_H / 2 + 33 * 0.4);
  });

  it('recalcula solo cuando vence el intervalo', () => {
    const pal = paleta();
    let llamadas = 0;
    const rng = () => {
      llamadas++;
      return 0.5;
    };
    const b = pelota({ vx: 460, y: 100 });
    const pasos = Math.round(0.24 / DT); // 29 pasos
    for (let i = 0; i < pasos; i++) pasoIA(pal, 'derecha', b, 'easy', DT, rng);
    expect(llamadas).toBe(1);
    // Cambia la pelota: no se recalcula hasta vencer el intervalo.
    b.y = 500;
    pasoIA(pal, 'derecha', b, 'easy', DT, rng);
    expect(llamadas).toBe(2);
    expect(pal.iaObjetivoY).toBeCloseTo(500);
  });
});
