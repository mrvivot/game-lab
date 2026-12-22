import { describe, expect, it } from 'vitest';
import { CLAVE_STATS, parseStats, STATS_POR_DEFECTO } from './estadisticas';
import { registrarResultado } from './partida';

const DEFAULTS = { xWins: 0, oWins: 0, draws: 0, streak: 0, streakPlayer: null };

describe('parseStats', () => {
  it('la clave es quinto_stats_v1 y los defaults están en cero', () => {
    expect(CLAVE_STATS).toBe('quinto_stats_v1');
    expect(STATS_POR_DEFECTO).toEqual(DEFAULTS);
  });

  it('lee estadísticas válidas completas', () => {
    const s = { xWins: 4, oWins: 2, draws: 1, streak: 3, streakPlayer: 'X' };
    expect(parseStats(JSON.stringify(s))).toEqual(s);
  });

  it('JSON inválido, vacío o null devuelve los defaults', () => {
    expect(parseStats('{xWins: 3')).toEqual(DEFAULTS);
    expect(parseStats('')).toEqual(DEFAULTS);
    expect(parseStats('undefined')).toEqual(DEFAULTS);
    expect(parseStats(null)).toEqual(DEFAULTS);
    expect(parseStats(undefined)).toEqual(DEFAULTS);
  });

  it('JSON que no es un objeto devuelve los defaults', () => {
    expect(parseStats('null')).toEqual(DEFAULTS);
    expect(parseStats('7')).toEqual(DEFAULTS);
    expect(parseStats('"X"')).toEqual(DEFAULTS);
    expect(parseStats('[1, 2, 3]')).toEqual(DEFAULTS);
    expect(parseStats('true')).toEqual(DEFAULTS);
  });

  it('objeto vacío: todos los campos faltantes toman su default', () => {
    expect(parseStats('{}')).toEqual(DEFAULTS);
  });

  it('campos faltantes toman su default y los válidos se conservan', () => {
    expect(parseStats(JSON.stringify({ xWins: 5 }))).toEqual({ ...DEFAULTS, xWins: 5 });
    expect(parseStats(JSON.stringify({ oWins: 2, draws: 3 }))).toEqual({ ...DEFAULTS, oWins: 2, draws: 3 });
  });

  it('contadores con tipo incorrecto valen 0', () => {
    const texto = JSON.stringify({ xWins: '4', oWins: true, draws: null, streak: [2], streakPlayer: 'O' });
    expect(parseStats(texto)).toEqual(DEFAULTS);
    expect(parseStats(JSON.stringify({ xWins: {}, oWins: 3 }))).toEqual({ ...DEFAULTS, oWins: 3 });
  });

  it('contadores negativos, decimales o no finitos valen 0', () => {
    expect(parseStats(JSON.stringify({ xWins: -1, oWins: 1.5, draws: 2 }))).toEqual({ ...DEFAULTS, draws: 2 });
    // JSON.stringify convierte Infinity en null.
    expect(parseStats('{"xWins": 1e999, "oWins": 1}')).toEqual({ ...DEFAULTS, oWins: 1 });
  });

  it('streakPlayer con valor desconocido vale null y la racha queda en 0', () => {
    expect(parseStats(JSON.stringify({ xWins: 1, streak: 2, streakPlayer: 'Z' }))).toEqual({ ...DEFAULTS, xWins: 1 });
    expect(parseStats(JSON.stringify({ streak: 2, streakPlayer: 1 }))).toEqual(DEFAULTS);
    expect(parseStats(JSON.stringify({ streak: 2 }))).toEqual(DEFAULTS);
  });

  it('racha 0 o inválida no conserva jugador de racha', () => {
    expect(parseStats(JSON.stringify({ streak: 0, streakPlayer: 'X' }))).toEqual(DEFAULTS);
    expect(parseStats(JSON.stringify({ streak: 'dos', streakPlayer: 'O' }))).toEqual(DEFAULTS);
  });

  it('devuelve un objeto nuevo cada vez (no el default congelado)', () => {
    const a = parseStats(null);
    const b = parseStats(null);
    expect(a).not.toBe(STATS_POR_DEFECTO);
    expect(a).not.toBe(b);
    expect(Object.isFrozen(a)).toBe(false);
  });

  it('ida y vuelta con registrarResultado conserva los valores', () => {
    let s = parseStats(null);
    s = registrarResultado(s, 'O');
    s = registrarResultado(s, 'O');
    s = registrarResultado(s, null);
    s = registrarResultado(s, 'X');
    expect(parseStats(JSON.stringify(s))).toEqual(s);
    expect(s).toEqual({ xWins: 1, oWins: 2, draws: 1, streak: 1, streakPlayer: 'X' });
  });
});
