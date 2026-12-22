// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Geometría del tablero de Quinto: tamaño de celda, origen, tamaño total del
// canvas, conversión punto <-> celda y zoom. Todas las medidas en píxeles CSS.
import type { Coord } from './types';

/** Margen libre alrededor del tablero, en píxeles CSS (no escala con el zoom). */
export const MARGEN = 16;
/** Límites del tamaño de celda a zoom 1 (como el prototipo: cómodo al toque). */
export const CELDA_MIN = 24;
export const CELDA_MAX = 44;

export const ZOOM_MIN = 0.72;
export const ZOOM_MAX = 2.4;
export const ZOOM_PASO = 0.25;
export const ZOOM_INICIAL = 1;

export interface Layout {
  /** Lado de cada celda, en píxeles. */
  celda: number;
  /** Esquina superior izquierda del tablero dentro del canvas. */
  origenX: number;
  origenY: number;
  /** Tamaño total que necesita el canvas. */
  ancho: number;
  alto: number;
}

/**
 * Tamaño de celda para un tablero N×N que se muestra en un área visible de
 * `anchoVista`×`altoVista` (el tamaño del canvas a zoom 1). A zoom 1 el
 * tablero entra en esa área, con la celda acotada entre CELDA_MIN y CELDA_MAX;
 * el zoom la multiplica.
 */
export function tamanoCelda(anchoVista: number, altoVista: number, n: number, zoom: number): number {
  const disponible = Math.min(anchoVista, altoVista) - 2 * MARGEN;
  const base = Math.max(CELDA_MIN, Math.min(CELDA_MAX, Math.floor(disponible / n)));
  return base * acotarZoom(zoom);
}

/**
 * Tamaño total en píxeles que necesita el canvas con el zoom actual: nunca
 * menos que el área visible, y si el tablero (más el margen) no entra, lo
 * suficiente para contenerlo (el contenedor hace scroll).
 */
export function tamanoTotal(
  anchoVista: number,
  altoVista: number,
  n: number,
  zoom: number
): { ancho: number; alto: number } {
  const lado = n * tamanoCelda(anchoVista, altoVista, n, zoom) + 2 * MARGEN;
  return {
    ancho: Math.ceil(Math.max(anchoVista, lado)),
    alto: Math.ceil(Math.max(altoVista, lado)),
  };
}

/**
 * Celda, origen y tamaño total del canvas. El tablero queda centrado en el
 * canvas.
 */
export function calcularLayout(anchoVista: number, altoVista: number, n: number, zoom: number): Layout {
  const celda = tamanoCelda(anchoVista, altoVista, n, zoom);
  const { ancho, alto } = tamanoTotal(anchoVista, altoVista, n, zoom);
  const lado = n * celda;
  return {
    celda,
    origenX: (ancho - lado) / 2,
    origenY: (alto - lado) / 2,
    ancho,
    alto,
  };
}

/**
 * Convierte un punto del canvas (píxeles CSS relativos a su esquina) en la
 * celda que lo contiene. Devuelve null si cae fuera del tablero. El borde
 * izquierdo/superior de una celda le pertenece; el borde derecho/inferior
 * del tablero queda fuera.
 */
export function puntoACelda(x: number, y: number, layout: Layout, n: number): Coord | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const col = Math.floor((x - layout.origenX) / layout.celda);
  const row = Math.floor((y - layout.origenY) / layout.celda);
  if (row < 0 || col < 0 || row >= n || col >= n) return null;
  return { row, col };
}

/** Centro en píxeles de la celda (fila, columna). */
export function centroDeCelda(fila: number, columna: number, layout: Layout): { x: number; y: number } {
  return {
    x: layout.origenX + (columna + 0.5) * layout.celda,
    y: layout.origenY + (fila + 0.5) * layout.celda,
  };
}

/** Lleva el zoom al rango [ZOOM_MIN, ZOOM_MAX], redondeado a 2 decimales. */
export function acotarZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return ZOOM_INICIAL;
  const redondeado = Math.round(zoom * 100) / 100;
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, redondeado));
}

/** Un paso más de zoom (+0.25), sin pasar ZOOM_MAX. */
export function acercar(zoom: number): number {
  return acotarZoom(zoom + ZOOM_PASO);
}

/** Un paso menos de zoom (-0.25), sin bajar de ZOOM_MIN. */
export function alejar(zoom: number): number {
  return acotarZoom(zoom - ZOOM_PASO);
}

/** Vuelve al zoom inicial (1). */
export function resetZoom(): number {
  return ZOOM_INICIAL;
}
