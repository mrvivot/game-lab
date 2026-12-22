import { describe, expect, it } from 'vitest';
import { WIN_LENGTH, toCoordLabel } from './types';

describe('WIN_LENGTH', () => {
  it('es 5', () => {
    expect(WIN_LENGTH).toBe(5);
  });
});

describe('toCoordLabel', () => {
  it('devuelve A1 para (0,0)', () => {
    expect(toCoordLabel(0, 0)).toBe('A1');
  });
  it('devuelve S19 para (18,18) en 19x19', () => {
    expect(toCoordLabel(18, 18)).toBe('S19');
  });
});
