import { describe, expect, it } from 'vitest';
import {
  CELDA_MAX,
  CELDA_MIN,
  MARGEN,
  ZOOM_MAX,
  ZOOM_MIN,
  acercar,
  acotarZoom,
  alejar,
  calcularLayout,
  centroDeCelda,
  puntoACelda,
  resetZoom,
  tamanoCelda,
  tamanoTotal,
} from './geometria';

describe('tamanoCelda', () => {
  it('a zoom 1 el tablero entra en el área visible (menos el margen)', () => {
    // (600 - 32) / 15 = 37.86 -> 37
    expect(tamanoCelda(600, 600, 15, 1)).toBe(37);
    // usa el lado más corto
    expect(tamanoCelda(900, 600, 15, 1)).toBe(37);
    expect(tamanoCelda(600, 900, 15, 1)).toBe(37);
  });

  it('acota la celda base entre CELDA_MIN y CELDA_MAX', () => {
    expect(tamanoCelda(200, 200, 15, 1)).toBe(CELDA_MIN);
    expect(tamanoCelda(2000, 2000, 15, 1)).toBe(CELDA_MAX);
  });

  it('el zoom multiplica la celda base', () => {
    expect(tamanoCelda(600, 600, 15, 2)).toBe(74);
    expect(tamanoCelda(600, 600, 15, 0.75)).toBeCloseTo(27.75);
  });

  it('el zoom fuera de rango se acota', () => {
    expect(tamanoCelda(600, 600, 15, 10)).toBeCloseTo(37 * ZOOM_MAX);
    expect(tamanoCelda(600, 600, 15, 0.1)).toBeCloseTo(37 * ZOOM_MIN);
  });
});

describe('tamanoTotal', () => {
  it('a zoom 1, si el tablero entra, el canvas ocupa el área visible', () => {
    expect(tamanoTotal(600, 600, 15, 1)).toEqual({ ancho: 600, alto: 600 });
  });

  it('a zoom alto crece para contener el tablero más el margen', () => {
    // 15 * 74 + 32 = 1142
    expect(tamanoTotal(600, 600, 15, 2)).toEqual({ ancho: 1142, alto: 1142 });
  });

  it('a zoom máximo usa la celda escalada por 2.4', () => {
    const lado = Math.ceil(15 * 37 * 2.4 + 2 * MARGEN);
    expect(tamanoTotal(600, 600, 15, ZOOM_MAX)).toEqual({ ancho: lado, alto: lado });
  });

  it('cada dimensión es al menos la del área visible', () => {
    // celda mínima 24: 15 * 24 + 32 = 392
    expect(tamanoTotal(300, 400, 15, 1)).toEqual({ ancho: 392, alto: 400 });
  });

  it('redondea hacia arriba para no recortar el tablero', () => {
    // 15 * 27.75 + 32 = 448.25 -> 449 (vista 440x440 -> celda base 27)
    const { ancho } = tamanoTotal(440, 440, 15, 1.03);
    expect(ancho).toBe(Math.ceil(15 * 27 * 1.03 + 2 * MARGEN));
    expect(Number.isInteger(ancho)).toBe(true);
  });
});

describe('calcularLayout', () => {
  it('centra el tablero en el canvas', () => {
    const l = calcularLayout(600, 600, 15, 1);
    expect(l.celda).toBe(37);
    expect(l.ancho).toBe(600);
    expect(l.alto).toBe(600);
    expect(l.origenX).toBe((600 - 555) / 2);
    expect(l.origenY).toBe((600 - 555) / 2);
  });

  it('con scroll el origen queda en el margen', () => {
    const l = calcularLayout(600, 600, 15, 2);
    expect(l.origenX).toBe(MARGEN);
    expect(l.origenY).toBe(MARGEN);
  });

  it('con área no cuadrada centra en cada eje', () => {
    const l = calcularLayout(300, 400, 15, 1);
    expect(l.origenX).toBe(MARGEN);
    expect(l.origenY).toBe(20);
  });
});

describe('puntoACelda', () => {
  const n = 15;
  const l = { celda: 40, origenX: 10, origenY: 20, ancho: 640, alto: 640 };

  it('convierte puntos dentro del tablero', () => {
    expect(puntoACelda(10, 20, l, n)).toEqual({ row: 0, col: 0 });
    expect(puntoACelda(30, 40, l, n)).toEqual({ row: 0, col: 0 });
    expect(puntoACelda(10 + 40 * 3 + 5, 20 + 40 * 7 + 39, l, n)).toEqual({ row: 7, col: 3 });
  });

  it('bordes: el borde izquierdo/superior es de la celda, el final del tablero queda fuera', () => {
    expect(puntoACelda(50, 60, l, n)).toEqual({ row: 1, col: 1 });
    expect(puntoACelda(49.99, 59.99, l, n)).toEqual({ row: 0, col: 0 });
    const fin = 10 + 40 * 15;
    expect(puntoACelda(fin - 0.01, 20 + 40 * 15 - 0.01, l, n)).toEqual({ row: 14, col: 14 });
    expect(puntoACelda(fin, 30, l, n)).toBeNull();
    expect(puntoACelda(30, 20 + 40 * 15, l, n)).toBeNull();
  });

  it('puntos fuera del tablero devuelven null', () => {
    expect(puntoACelda(9.99, 30, l, n)).toBeNull();
    expect(puntoACelda(30, 19.99, l, n)).toBeNull();
    expect(puntoACelda(-5, -5, l, n)).toBeNull();
    expect(puntoACelda(5000, 30, l, n)).toBeNull();
    expect(puntoACelda(Number.NaN, 30, l, n)).toBeNull();
  });

  it('ida y vuelta con centroDeCelda', () => {
    const real = calcularLayout(600, 600, n, 1.5);
    for (const [r, c] of [[0, 0], [7, 7], [14, 14], [3, 11]]) {
      const { x, y } = centroDeCelda(r, c, real);
      expect(puntoACelda(x, y, real, n)).toEqual({ row: r, col: c });
    }
  });
});

describe('centroDeCelda', () => {
  const l = { celda: 40, origenX: 10, origenY: 20, ancho: 640, alto: 640 };

  it('devuelve el centro en píxeles', () => {
    expect(centroDeCelda(0, 0, l)).toEqual({ x: 30, y: 40 });
    expect(centroDeCelda(2, 5, l)).toEqual({ x: 10 + 5.5 * 40, y: 20 + 2.5 * 40 });
    expect(centroDeCelda(14, 14, l)).toEqual({ x: 10 + 14.5 * 40, y: 20 + 14.5 * 40 });
  });
});

describe('zoom', () => {
  it('acercar y alejar usan paso 0.25', () => {
    expect(acercar(1)).toBe(1.25);
    expect(acercar(1.25)).toBe(1.5);
    expect(alejar(1)).toBe(0.75);
    expect(alejar(1.5)).toBe(1.25);
  });

  it('no pasa de 2.4 al acercar', () => {
    expect(acercar(2.25)).toBe(2.4);
    expect(acercar(2.4)).toBe(2.4);
    let z = 1;
    for (let i = 0; i < 20; i++) z = acercar(z);
    expect(z).toBe(ZOOM_MAX);
  });

  it('no baja de 0.72 al alejar', () => {
    expect(alejar(0.75)).toBe(0.72);
    expect(alejar(0.72)).toBe(0.72);
    let z = 1;
    for (let i = 0; i < 20; i++) z = alejar(z);
    expect(z).toBe(ZOOM_MIN);
  });

  it('acotarZoom limita, redondea y repara valores inválidos', () => {
    expect(acotarZoom(0)).toBe(0.72);
    expect(acotarZoom(99)).toBe(2.4);
    expect(acotarZoom(1.234)).toBe(1.23);
    expect(acotarZoom(Number.NaN)).toBe(1);
  });

  it('reset vuelve a 1', () => {
    expect(resetZoom()).toBe(1);
  });
});
