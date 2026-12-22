import { describe, expect, it } from 'vitest';
import {
  anotador,
  decaerSpin,
  golpear,
  moverPaletaHumana,
  moverPelota,
  pelotaDeSaque,
  rebotarParedes,
  tocaPaleta,
  xFrentePaleta,
} from './fisica';
import {
  BALL_RADIUS,
  BASE_BALL_SPEED,
  COURT_H,
  COURT_W,
  DT,
  MAX_BALL_SPEED,
  PADDLE_H,
  PADDLE_MARGIN,
  PADDLE_MAX_Y,
  PADDLE_MIN_Y,
  PADDLE_W,
  type EstadoPelota,
} from './types';

function pelota(parcial: Partial<EstadoPelota>): EstadoPelota {
  return { x: COURT_W / 2, y: COURT_H / 2, vx: 0, vy: 0, spin: 0, smash: false, ...parcial };
}

describe('constantes', () => {
  it('cancha 960×580, paletas 14×98, límites de paleta [8, 474]', () => {
    expect([COURT_W, COURT_H, PADDLE_W, PADDLE_H, PADDLE_MARGIN]).toEqual([960, 580, 14, 98, 32]);
    expect(PADDLE_MIN_Y).toBe(8);
    expect(PADDLE_MAX_Y).toBe(580 - 98 - 8);
    expect([BALL_RADIUS, BASE_BALL_SPEED, MAX_BALL_SPEED]).toEqual([10, 460, 980]);
    expect(DT).toBe(1 / 120);
  });
});

describe('moverPaletaHumana', () => {
  it('dir mueve a 560 px/s', () => {
    expect(moverPaletaHumana(200, { dir: 1 }, DT)).toBeCloseTo(200 + 560 / 120);
    expect(moverPaletaHumana(200, { dir: -1 }, DT)).toBeCloseTo(200 - 560 / 120);
    expect(moverPaletaHumana(200, { dir: 0 }, DT)).toBe(200);
    expect(moverPaletaHumana(200, {}, DT)).toBe(200);
  });

  it('queda limitada a [8, 474]', () => {
    expect(moverPaletaHumana(9, { dir: -1 }, DT)).toBe(PADDLE_MIN_Y);
    expect(moverPaletaHumana(PADDLE_MAX_Y - 1, { dir: 1 }, DT)).toBe(PADDLE_MAX_Y);
    expect(moverPaletaHumana(200, { objetivoY: -500 }, 1)).toBe(PADDLE_MIN_Y);
    expect(moverPaletaHumana(200, { objetivoY: 5000 }, 1)).toBe(PADDLE_MAX_Y);
  });

  it('objetivoY suaviza con min(1, dt × 18) y tiene prioridad sobre dir', () => {
    const y = moverPaletaHumana(100, { dir: -1, objetivoY: 300 }, DT);
    expect(y).toBeCloseTo(100 + 200 * (18 / 120));
    // Con dt grande el factor se acota a 1: llega exacto.
    expect(moverPaletaHumana(100, { objetivoY: 300 }, 0.5)).toBe(300);
  });

  it('objetivoY null usa dir', () => {
    expect(moverPaletaHumana(200, { dir: 1, objetivoY: null }, DT)).toBeCloseTo(200 + 560 / 120);
  });
});

describe('rebotarParedes', () => {
  it('pelota justo en el límite superior: invierte vy y clampea al radio', () => {
    const p = pelota({ y: BALL_RADIUS, vy: -100 });
    expect(rebotarParedes(p)).toBe(true);
    expect(p.y).toBe(BALL_RADIUS);
    expect(p.vy).toBe(100);
  });

  it('pelota pasada del límite inferior: vuelve al radio con vy negativa', () => {
    const p = pelota({ y: COURT_H - 3, vy: 250 });
    expect(rebotarParedes(p)).toBe(true);
    expect(p.y).toBe(COURT_H - BALL_RADIUS);
    expect(p.vy).toBe(-250);
  });

  it('pelota a 0,01 px del límite no rebota', () => {
    const p = pelota({ y: BALL_RADIUS + 0.01, vy: -100 });
    expect(rebotarParedes(p)).toBe(false);
    expect(p.vy).toBe(-100);
  });
});

describe('tocaPaleta', () => {
  const izqY = 200;
  it('toca la izquierda justo en el borde si va hacia ella', () => {
    const x = PADDLE_MARGIN + PADDLE_W + BALL_RADIUS;
    expect(tocaPaleta(pelota({ x, y: izqY + 10, vx: -400 }), 'izquierda', izqY)).toBe(true);
    expect(tocaPaleta(pelota({ x: x + 0.01, y: izqY + 10, vx: -400 }), 'izquierda', izqY)).toBe(false);
  });

  it('no toca si la pelota se aleja', () => {
    const x = PADDLE_MARGIN + PADDLE_W;
    expect(tocaPaleta(pelota({ x, y: izqY + 10, vx: 400 }), 'izquierda', izqY)).toBe(false);
  });

  it('toca con el borde de la pelota en la punta de la paleta, no más allá', () => {
    const x = xFrentePaleta('derecha') - BALL_RADIUS;
    expect(tocaPaleta(pelota({ x, y: izqY - BALL_RADIUS, vx: 400 }), 'derecha', izqY)).toBe(true);
    expect(tocaPaleta(pelota({ x, y: izqY - BALL_RADIUS - 0.01, vx: 400 }), 'derecha', izqY)).toBe(false);
    expect(tocaPaleta(pelota({ x, y: izqY + PADDLE_H + BALL_RADIUS, vx: 400 }), 'derecha', izqY)).toBe(true);
  });
});

describe('golpear', () => {
  const paletaY = 200;
  const centro = paletaY + PADDLE_H / 2;

  it('golpe en el centro: ángulo 0, +34 de velocidad, sale hacia el otro lado', () => {
    const p = pelota({ x: 60, y: centro, vx: -460, vy: 0 });
    const r = golpear(p, 'izquierda', paletaY, 0);
    expect(r.smash).toBe(false);
    expect(r.angulo).toBe(0);
    expect(p.vx).toBeCloseTo(494);
    expect(p.vy).toBeCloseTo(0);
    expect(p.x).toBe(PADDLE_MARGIN + PADDLE_W + BALL_RADIUS + 1);
  });

  it('golpe en la punta: ángulo π/3,4; offset más allá de la punta se acota a 1', () => {
    for (const y of [paletaY + PADDLE_H, paletaY + PADDLE_H + 8]) {
      const p = pelota({ y, vx: 460 });
      const r = golpear(p, 'derecha', paletaY, 0);
      expect(r.angulo).toBeCloseTo(Math.PI / 3.4);
      expect(p.vx).toBeCloseTo(-Math.cos(Math.PI / 3.4) * 494);
      expect(p.vy).toBeCloseTo(Math.sin(Math.PI / 3.4) * 494);
      expect(p.x).toBe(COURT_W - PADDLE_MARGIN - PADDLE_W - BALL_RADIUS - 1);
    }
  });

  it('golpe arriba del centro sale con vy negativa', () => {
    const p = pelota({ y: centro - 24.5, vx: -460 });
    const r = golpear(p, 'izquierda', paletaY, 0);
    expect(r.angulo).toBeCloseTo(-0.5 * (Math.PI / 3.4));
    expect(p.vy).toBeLessThan(0);
  });

  it('smash exacto: hace falta |vel| > 260 Y |offset| > 0,3 (estrictos)', () => {
    const off = (o: number) => centro + o * (PADDLE_H / 2);
    expect(golpear(pelota({ y: off(0.5), vx: -460 }), 'izquierda', paletaY, 260).smash).toBe(false);
    expect(golpear(pelota({ y: off(0.3), vx: -460 }), 'izquierda', paletaY, 500).smash).toBe(false);
    const p = pelota({ y: off(0.31), vx: -460 });
    const r = golpear(p, 'izquierda', paletaY, -261);
    expect(r.smash).toBe(true);
    expect(r.velocidad).toBeCloseTo(460 + 78);
    expect(p.smash).toBe(true);
  });

  it('tope de velocidad 980', () => {
    const p = pelota({ y: centro, vx: -970 });
    expect(golpear(p, 'izquierda', paletaY, 0).velocidad).toBe(MAX_BALL_SPEED);
    const q = pelota({ y: centro + 40, vx: -MAX_BALL_SPEED });
    golpear(q, 'izquierda', paletaY, 560);
    expect(Math.hypot(q.vx, q.vy)).toBeCloseTo(MAX_BALL_SPEED);
  });

  it('spin = vel / 420 con tope ±1,2', () => {
    const a = pelota({ y: centro, vx: -460 });
    golpear(a, 'izquierda', paletaY, 210);
    expect(a.spin).toBeCloseTo(0.5);
    const b = pelota({ y: centro, vx: -460 });
    golpear(b, 'izquierda', paletaY, 504);
    expect(b.spin).toBeCloseTo(1.2);
    const c = pelota({ y: centro, vx: -460 });
    golpear(c, 'izquierda', paletaY, 5000);
    expect(c.spin).toBe(1.2);
    const d = pelota({ y: centro, vx: -460 });
    golpear(d, 'izquierda', paletaY, -5000);
    expect(d.spin).toBe(-1.2);
  });
});

describe('spin', () => {
  it('decae ×0,99^(dt×60): dos pasos de 1/120 equivalen a uno de 1/60', () => {
    for (const s of [1.2, -0.7, 0.33]) {
      const dos = decaerSpin(decaerSpin(s, 1 / 120), 1 / 120);
      const uno = decaerSpin(s, 1 / 60);
      expect(dos).toBeCloseTo(uno, 12);
      expect(uno).toBeCloseTo(s * 0.99, 12);
    }
  });

  it('curva la pelota: vy += spin × dt × 165', () => {
    const p = pelota({ vx: 460, vy: 0, spin: 1.2 });
    moverPelota(p, DT);
    expect(p.vy).toBeCloseTo((1.2 * 165) / 120);
    expect(p.spin).toBeCloseTo(1.2 * Math.pow(0.99, 0.5));
    expect(p.x).toBeCloseTo(COURT_W / 2 + 460 / 120);
  });
});

describe('saque', () => {
  it('velocidad base, dirección pedida y ángulo en ±0,26 rad', () => {
    for (const [r, dir] of [[0, 1], [0.5, -1], [0.999999, 1]] as const) {
      const p = pelotaDeSaque(dir, () => r);
      const angulo = Math.atan2(p.vy, Math.abs(p.vx));
      expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(BASE_BALL_SPEED);
      expect(Math.sign(p.vx)).toBe(dir);
      expect(Math.abs(angulo)).toBeLessThanOrEqual(0.26 + 1e-12);
      expect([p.x, p.y, p.spin]).toEqual([COURT_W / 2, COURT_H / 2, 0]);
    }
    const p0 = pelotaDeSaque(1, () => 0);
    expect(Math.atan2(p0.vy, p0.vx)).toBeCloseTo(-0.26, 10);
  });
});

describe('anotador', () => {
  it('punto solo cuando la pelota sale por completo', () => {
    expect(anotador(pelota({ x: -BALL_RADIUS }))).toBeNull();
    expect(anotador(pelota({ x: -BALL_RADIUS - 0.01 }))).toBe('derecha');
    expect(anotador(pelota({ x: COURT_W + BALL_RADIUS }))).toBeNull();
    expect(anotador(pelota({ x: COURT_W + BALL_RADIUS + 0.01 }))).toBe('izquierda');
  });
});
