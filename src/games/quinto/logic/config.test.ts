import { describe, expect, it } from 'vitest';
import { CLAVE_CONFIG, CONFIG_POR_DEFECTO, parseConfig } from './config';

const DEFAULTS = { mode: 'cpu', difficulty: 'medium', boardSize: 15, humanStartsAs: 'X' };

describe('parseConfig', () => {
  it('la clave es quinto_config_v1 y los defaults son medium, 15 y X', () => {
    expect(CLAVE_CONFIG).toBe('quinto_config_v1');
    expect(CONFIG_POR_DEFECTO).toEqual(DEFAULTS);
  });

  it('lee una config válida completa', () => {
    const texto = JSON.stringify({ mode: 'local', difficulty: 'hard', boardSize: 19, humanStartsAs: 'O' });
    expect(parseConfig(texto)).toEqual({ mode: 'local', difficulty: 'hard', boardSize: 19, humanStartsAs: 'O' });
  });

  it('JSON inválido, vacío o null devuelve los defaults', () => {
    expect(parseConfig('{mode: cpu')).toEqual(DEFAULTS);
    expect(parseConfig('')).toEqual(DEFAULTS);
    expect(parseConfig('undefined')).toEqual(DEFAULTS);
    expect(parseConfig(null)).toEqual(DEFAULTS);
    expect(parseConfig(undefined)).toEqual(DEFAULTS);
  });

  it('JSON que no es un objeto devuelve los defaults', () => {
    expect(parseConfig('null')).toEqual(DEFAULTS);
    expect(parseConfig('42')).toEqual(DEFAULTS);
    expect(parseConfig('"cpu"')).toEqual(DEFAULTS);
    expect(parseConfig('[15, "hard"]')).toEqual(DEFAULTS);
    expect(parseConfig('true')).toEqual(DEFAULTS);
  });

  it('tipos incorrectos devuelven los defaults', () => {
    const texto = JSON.stringify({ mode: 1, difficulty: ['hard'], boardSize: '19', humanStartsAs: { o: true } });
    expect(parseConfig(texto)).toEqual(DEFAULTS);
    expect(parseConfig(JSON.stringify({ boardSize: '12' })).boardSize).toBe(15);
    expect(parseConfig(JSON.stringify({ mode: null })).mode).toBe('cpu');
    expect(parseConfig(JSON.stringify({ humanStartsAs: false })).humanStartsAs).toBe('X');
  });

  it('tamaño fuera de 12/15/19 devuelve 15', () => {
    for (const boardSize of [0, 10, 13, 14, 15.5, 20, -15, 1e9]) {
      expect(parseConfig(JSON.stringify({ boardSize })).boardSize).toBe(15);
    }
    expect(parseConfig(JSON.stringify({ boardSize: 12 })).boardSize).toBe(12);
    expect(parseConfig(JSON.stringify({ boardSize: 19 })).boardSize).toBe(19);
  });

  it('modo o dificultad desconocidos devuelven los defaults', () => {
    expect(parseConfig(JSON.stringify({ mode: 'online' })).mode).toBe('cpu');
    expect(parseConfig(JSON.stringify({ mode: 'CPU' })).mode).toBe('cpu');
    expect(parseConfig(JSON.stringify({ difficulty: 'expert' })).difficulty).toBe('medium');
    expect(parseConfig(JSON.stringify({ difficulty: 'Hard' })).difficulty).toBe('medium');
    expect(parseConfig(JSON.stringify({ mode: 'online', difficulty: 'expert' }))).toEqual(DEFAULTS);
  });

  it('marca desconocida devuelve X', () => {
    expect(parseConfig(JSON.stringify({ humanStartsAs: 'Z' })).humanStartsAs).toBe('X');
    expect(parseConfig(JSON.stringify({ humanStartsAs: 'o' })).humanStartsAs).toBe('X');
  });

  it('un campo inválido no pisa los demás campos válidos', () => {
    const texto = JSON.stringify({ mode: 'local', difficulty: 'easy', boardSize: 13, humanStartsAs: 'O' });
    expect(parseConfig(texto)).toEqual({ mode: 'local', difficulty: 'easy', boardSize: 15, humanStartsAs: 'O' });
  });

  it('devuelve un objeto nuevo que no comparte referencia con los defaults', () => {
    const a = parseConfig('basura');
    a.boardSize = 19;
    expect(CONFIG_POR_DEFECTO.boardSize).toBe(15);
    expect(parseConfig('basura').boardSize).toBe(15);
  });
});
