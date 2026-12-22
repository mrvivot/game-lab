import { describe, expect, it } from 'vitest';
import { CLAVE_CONFIG, CONFIG_POR_DEFECTO, parseConfig } from './config';
import { CLAVE_STATS, STATS_POR_DEFECTO, parseStats } from './stats';

const DEFAULTS = { mode: 'cpu', difficulty: 'medium', targetScore: 7 };
const CEROS = { p1Wins: 0, p2Wins: 0, gamesPlayed: 0, bestRally: 0 };

describe('parseConfig', () => {
  it('clave pong_config_v1 y defaults cpu, medium, 7', () => {
    expect(CLAVE_CONFIG).toBe('pong_config_v1');
    expect(CONFIG_POR_DEFECTO).toEqual(DEFAULTS);
  });

  it('lee una config válida', () => {
    const c = { mode: 'local', difficulty: 'hard', targetScore: 11 };
    expect(parseConfig(JSON.stringify(c))).toEqual(c);
  });

  it('JSON inválido, vacío, null o no-objeto devuelve defaults', () => {
    for (const t of ['{mode', '', 'null', '42', '"cpu"', '[1,2]', 'true', null, undefined]) {
      expect(parseConfig(t)).toEqual(DEFAULTS);
    }
  });

  it('campos inválidos toman su default y conserva los válidos', () => {
    expect(parseConfig(JSON.stringify({ mode: 'online', difficulty: 'hard', targetScore: 9 }))).toEqual({
      mode: 'cpu',
      difficulty: 'hard',
      targetScore: 7,
    });
    expect(parseConfig(JSON.stringify({ mode: 'local', difficulty: 3, targetScore: '5' }))).toEqual({
      mode: 'local',
      difficulty: 'medium',
      targetScore: 7,
    });
  });

  it('devuelve un objeto nuevo', () => {
    const a = parseConfig(null);
    a.mode = 'local';
    expect(CONFIG_POR_DEFECTO.mode).toBe('cpu');
  });
});

describe('parseStats', () => {
  it('clave pong_stats_v1 y defaults en 0', () => {
    expect(CLAVE_STATS).toBe('pong_stats_v1');
    expect(STATS_POR_DEFECTO).toEqual(CEROS);
  });

  it('lee stats válidas', () => {
    const s = { p1Wins: 3, p2Wins: 1, gamesPlayed: 4, bestRally: 17 };
    expect(parseStats(JSON.stringify(s))).toEqual(s);
  });

  it('JSON inválido o no-objeto devuelve ceros', () => {
    for (const t of ['{', '', 'null', '7', '[]', null, undefined]) {
      expect(parseStats(t)).toEqual(CEROS);
    }
  });

  it('contadores negativos, decimales, no numéricos o faltantes valen 0', () => {
    expect(parseStats(JSON.stringify({ p1Wins: -1, p2Wins: 2.5, gamesPlayed: '4', bestRally: 9 }))).toEqual({
      ...CEROS,
      bestRally: 9,
    });
    expect(parseStats(JSON.stringify({ p2Wins: 5 }))).toEqual({ ...CEROS, p2Wins: 5 });
  });
});
