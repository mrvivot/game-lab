import { describe, expect, it } from 'vitest';
import { rutaDesdeHash } from './rutas';

describe('rutaDesdeHash', () => {
  it('reconoce #hola y #quinto', () => {
    expect(rutaDesdeHash('#hola')).toBe('hola');
    expect(rutaDesdeHash('#quinto')).toBe('quinto');
  });

  it('sin hash o hash vacío va al menú', () => {
    expect(rutaDesdeHash('')).toBe('menu');
    expect(rutaDesdeHash('#')).toBe('menu');
  });

  it('un hash desconocido va al menú', () => {
    expect(rutaDesdeHash('#otro')).toBe('menu');
  });
});
