import { describe, expect, it } from 'vitest';
import { avanzar, configPartida, crearPartida, numeroCuenta } from './partida';
import {
  BALL_RADIUS,
  COURT_W,
  DT,
  PADDLE_MARGIN,
  PADDLE_W,
  type ConfigPartida,
  type Entradas,
  type EstadoPong,
  type Fase,
  type Rng,
} from './types';

/** mulberry32: rng con semilla solo para los tests. */
function rngSemilla(semilla: number): Rng {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const QUIETAS: Entradas = { izquierda: {}, derecha: {} };
const LOCAL: ConfigPartida = { objetivo: 7, ia: { izquierda: null, derecha: null } };
const PASOS_CUENTA = Math.ceil(1.32 * 120); // 159

function pasos(e: EstadoPong, n: number, cfg: ConfigPartida, rng: Rng, ent: Entradas = QUIETAS): EstadoPong {
  for (let i = 0; i < n; i++) e = avanzar(e, ent, cfg, rng);
  return e;
}

function jugando(cfg: ConfigPartida = LOCAL, rng: Rng = rngSemilla(1)): EstadoPong {
  return pasos(crearPartida(cfg, rng), PASOS_CUENTA, cfg, rng);
}

/** Juega hasta 'terminada' (o hasta un tope de pasos) y devuelve el estado final. */
function jugarCompleta(cfg: ConfigPartida, rng: Rng, alPaso?: (e: EstadoPong) => void): EstadoPong {
  let e = crearPartida(cfg, rng);
  for (let i = 0; i < 120 * 60 * 30 && e.fase !== 'terminada'; i++) {
    e = avanzar(e, QUIETAS, cfg, rng);
    alPaso?.(e);
  }
  return e;
}

describe('configPartida', () => {
  it('cpu: IA solo a la derecha con la dificultad elegida; local: sin IA', () => {
    expect(configPartida({ mode: 'cpu', difficulty: 'hard', targetScore: 11 })).toEqual({
      objetivo: 11,
      ia: { izquierda: null, derecha: 'hard' },
    });
    expect(configPartida({ mode: 'local', difficulty: 'hard', targetScore: 5 })).toEqual({
      objetivo: 5,
      ia: { izquierda: null, derecha: null },
    });
  });
});

describe('crearPartida', () => {
  it('arranca en cuenta, 0 a 0, paletas centradas y pelota quieta en el centro', () => {
    const e = crearPartida(LOCAL, rngSemilla(3));
    expect(e.fase).toBe('cuenta');
    expect(e.puntos).toEqual({ izquierda: 0, derecha: 0 });
    expect(e.izquierda.y).toBe(241);
    expect(e.derecha.y).toBe(241);
    expect([e.pelota.x, e.pelota.y]).toEqual([480, 290]);
    expect(numeroCuenta(e)).toBe(3);
  });

  it('primer saque con dirección aleatoria vía rng', () => {
    expect(crearPartida(LOCAL, () => 0.2).pelota.vx).toBeGreaterThan(0);
    expect(crearPartida(LOCAL, () => 0.7).pelota.vx).toBeLessThan(0);
  });
});

describe('cuenta regresiva', () => {
  it('dura 3 × 0,44 s y muestra 3, 2, 1', () => {
    let e = crearPartida(LOCAL, rngSemilla(1));
    const numeros: number[] = [];
    let pasosHechos = 0;
    while (e.fase === 'cuenta') {
      numeros.push(numeroCuenta(e));
      e = avanzar(e, QUIETAS, LOCAL, rngSemilla(1));
      pasosHechos++;
    }
    expect(pasosHechos).toBe(PASOS_CUENTA);
    expect(pasosHechos * DT).toBeGreaterThanOrEqual(1.32 - 1e-9);
    expect((pasosHechos - 1) * DT).toBeLessThan(1.32);
    expect([...new Set(numeros)]).toEqual([3, 2, 1]);
    expect(e.fase).toBe('jugando');
    expect(numeroCuenta(e)).toBe(0);
  });

  it('las paletas humanas se mueven durante la cuenta; la pelota y la IA no', () => {
    const cfg: ConfigPartida = { objetivo: 7, ia: { izquierda: null, derecha: 'hard' } };
    const rng = rngSemilla(2);
    const e0 = crearPartida(cfg, rng);
    const e = pasos(e0, 10, cfg, rng, { izquierda: { dir: 1 }, derecha: { dir: -1 } });
    expect(e.fase).toBe('cuenta');
    expect(e.izquierda.y).toBeCloseTo(241 + (560 * 10) / 120);
    expect(e.derecha.y).toBe(241);
    expect(e.pelota).toEqual(e0.pelota);
  });

  it('en local las dos paletas se mueven durante la cuenta', () => {
    const e = pasos(crearPartida(LOCAL, rngSemilla(2)), 10, LOCAL, rngSemilla(2), {
      izquierda: { dir: -1 },
      derecha: { objetivoY: 400 },
    });
    expect(e.izquierda.y).toBeLessThan(241);
    expect(e.derecha.y).toBeGreaterThan(241);
  });
});

describe('entradas', () => {
  it('objetivoY tiene prioridad sobre dir y se suaviza dentro de logic/', () => {
    const e = avanzar(jugando(), { izquierda: { dir: -1, objetivoY: 341 }, derecha: {} }, LOCAL, rngSemilla(1));
    expect(e.izquierda.y).toBeCloseTo(241 + 100 * (18 / 120));
  });

  it('en modo cpu la paleta derecha ignora la entrada', () => {
    const cfg: ConfigPartida = { objetivo: 7, ia: { izquierda: null, derecha: 'easy' } };
    const rng = rngSemilla(4);
    const e0 = jugando(cfg, rng);
    const conEntrada = avanzar(e0, { izquierda: {}, derecha: { dir: 1, objetivoY: 0 } }, cfg, rngSemilla(9));
    const sinEntrada = avanzar(e0, QUIETAS, cfg, rngSemilla(9));
    expect(conEntrada.derecha).toEqual(sinEntrada.derecha);
  });

  it('avanzar no muta el estado recibido', () => {
    const e0 = jugando();
    const copia = structuredClone(e0);
    avanzar(e0, { izquierda: { dir: 1 }, derecha: { dir: -1 } }, LOCAL, rngSemilla(1));
    expect(e0).toEqual(copia);
  });
});

describe('física dentro de avanzar', () => {
  it('golpe de paleta suma rally y mejor rally; el punto reinicia el rally', () => {
    const e0 = jugando();
    e0.izquierda.y = 241;
    e0.pelota = { x: PADDLE_MARGIN + PADDLE_W + BALL_RADIUS + 2, y: 290, vx: -460, vy: 0, spin: 0, smash: false };
    const e1 = avanzar(e0, QUIETAS, LOCAL, rngSemilla(1));
    expect(e1.rally).toBe(1);
    expect(e1.mejorRally).toBe(1);
    expect(e1.pelota.vx).toBeCloseTo(494);

    e1.pelota = { x: COURT_W + BALL_RADIUS - 1, y: 50, vx: 494, vy: 0, spin: 0, smash: false };
    const e2 = avanzar(e1, QUIETAS, LOCAL, rngSemilla(1));
    expect(e2.puntos.izquierda).toBe(1);
    expect(e2.rally).toBe(0);
    expect(e2.mejorRally).toBe(1);
  });

  it('smash con la paleta en movimiento rápido', () => {
    const e0 = jugando();
    e0.izquierda.y = 241;
    // offset ≈ +0,6 y la paleta baja a 560 px/s (> 260).
    e0.pelota = { x: PADDLE_MARGIN + PADDLE_W + BALL_RADIUS + 2, y: 290 + 30, vx: -460, vy: 0, spin: 0, smash: false };
    const e1 = avanzar(e0, { izquierda: { dir: 1 }, derecha: {} }, LOCAL, rngSemilla(1));
    expect(e1.pelota.smash).toBe(true);
    expect(Math.hypot(e1.pelota.vx, e1.pelota.vy)).toBeCloseTo(460 + 78);
    // 560 / 420 ≈ 1,33 → tope 1,2.
    expect(e1.pelota.spin).toBe(1.2);
  });

  it('spin: dos pasos de 1/120 dejan el spin en spin × 0,99 (lo mismo que un paso de 1/60)', () => {
    const e0 = jugando();
    e0.pelota = { x: 480, y: 290, vx: 460, vy: 0, spin: 1, smash: false };
    const e2 = pasos(e0, 2, LOCAL, rngSemilla(1));
    expect(e2.pelota.spin).toBeCloseTo(0.99, 12);
  });
});

describe('puntaje y saque', () => {
  it('tras un punto vuelve a cuenta con el saque HACIA QUIEN ANOTÓ', () => {
    for (const anota of ['izquierda', 'derecha'] as const) {
      const e0 = jugando();
      e0.pelota = {
        x: anota === 'izquierda' ? COURT_W + BALL_RADIUS - 1 : -BALL_RADIUS + 1,
        y: 30,
        vx: anota === 'izquierda' ? 460 : -460,
        vy: 0,
        spin: 0,
        smash: false,
      };
      const e1 = avanzar(e0, QUIETAS, LOCAL, rngSemilla(5));
      expect(e1.fase).toBe('cuenta');
      expect(e1.puntos[anota]).toBe(1);
      expect(e1.ultimoAnotador).toBe(anota);
      expect(e1.cuentaT).toBe(0);
      expect([e1.pelota.x, e1.pelota.y]).toEqual([480, 290]);
      expect(Math.sign(e1.pelota.vx)).toBe(anota === 'izquierda' ? -1 : 1);
      expect(Math.abs(Math.atan2(e1.pelota.vy, Math.abs(e1.pelota.vx)))).toBeLessThanOrEqual(0.26);
    }
  });

  it('al llegar al objetivo pasa a terminada con ganador; después no cambia', () => {
    const cfg: ConfigPartida = { objetivo: 5, ia: { izquierda: null, derecha: null } };
    const e0 = jugando(cfg);
    e0.puntos = { izquierda: 2, derecha: 4 };
    e0.pelota = { x: -BALL_RADIUS + 1, y: 30, vx: -460, vy: 0, spin: 0, smash: false };
    const e1 = avanzar(e0, QUIETAS, cfg, rngSemilla(5));
    expect(e1.fase).toBe('terminada');
    expect(e1.ganador).toBe('derecha');
    expect(e1.puntos).toEqual({ izquierda: 2, derecha: 5 });
    const e2 = avanzar(e1, { izquierda: { dir: 1 }, derecha: { dir: 1 } }, cfg, rngSemilla(5));
    expect(e2).toEqual(e1);
  });
});

describe('fases', () => {
  it('cuenta → jugando → cuenta → … → terminada', () => {
    // Paletas humanas quietas: la pelota termina saliendo y hay puntos.
    const cfg: ConfigPartida = { objetivo: 3, ia: { izquierda: null, derecha: null } };
    const fases: Fase[] = ['cuenta'];
    const final = jugarCompleta(cfg, rngSemilla(11), (e) => {
      if (fases[fases.length - 1] !== e.fase) fases.push(e.fase);
    });
    expect(final.fase).toBe('terminada');
    const total = final.puntos.izquierda + final.puntos.derecha;
    const esperado: Fase[] = [];
    for (let i = 0; i < total; i++) esperado.push('cuenta', 'jugando');
    esperado.push('terminada');
    expect(fases).toEqual(esperado);
    expect(Math.max(final.puntos.izquierda, final.puntos.derecha)).toBe(3);
  });
});

describe('determinismo', () => {
  function partidaGuionada(semilla: number): EstadoPong[] {
    const cfg: ConfigPartida = { objetivo: 3, ia: { izquierda: null, derecha: 'medium' } };
    const rng = rngSemilla(semilla);
    let e = crearPartida(cfg, rng);
    const historia: EstadoPong[] = [];
    for (let i = 0; i < 120 * 40 && e.fase !== 'terminada'; i++) {
      const dir = (Math.floor(i / 37) % 3) - 1;
      const ent: Entradas = {
        izquierda: i % 500 < 250 ? { dir: dir as -1 | 0 | 1 } : { objetivoY: (i * 7) % 480 },
        derecha: { dir: 1 },
      };
      e = avanzar(e, ent, cfg, rng);
      historia.push(e);
    }
    return historia;
  }

  it('misma semilla + mismas entradas = misma partida', () => {
    expect(partidaGuionada(42)).toEqual(partidaGuionada(42));
  });

  it('otra semilla da otra partida', () => {
    expect(partidaGuionada(42)).not.toEqual(partidaGuionada(43));
  });
});
