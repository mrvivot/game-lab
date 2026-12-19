import { describe, expect, it } from 'vitest';
import { saludo } from './saludo';

describe('saludo', () => {
  it('saluda por nombre', () => {
    expect(saludo('Manu')).toBe('Hola, Manu');
  });
  it('ignora espacios sobrantes', () => {
    expect(saludo('  Manu  ')).toBe('Hola, Manu');
  });
  it('usa un saludo por defecto si el nombre esta vacio', () => {
    expect(saludo('   ')).toBe('Hola, jugador');
  });
});
