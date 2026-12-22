// Azar con semilla para la CPU de Quinto (capa de render: la semilla sale de
// Date.now al empezar la partida; logic/ solo recibe la función rng).
import type { Rng } from '../logic/ia';

/** Generador mulberry32: devuelve números en [0, 1) a partir de una semilla entera. */
export function crearRng(semilla: number): Rng {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
