import { describe, expect, it } from 'vitest';

// Fuentes de logic/ (sin tests) y de todo src/, leídas como texto.
const logica = import.meta.glob(['./*.ts', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const todoSrc = import.meta.glob('/src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

describe('pureza de logic/', () => {
  it('lee los archivos de logic/', () => {
    expect(Object.keys(logica)).toEqual(
      expect.arrayContaining(['./types.ts', './fisica.ts', './ia.ts', './partida.ts', './config.ts', './stats.ts']),
    );
  });

  it('no hay Math.random, Date.now, DOM ni Canvas en logic/', () => {
    for (const [archivo, fuente] of Object.entries(logica)) {
      // Se ignoran los comentarios (los encabezados mencionan Math.random).
      const texto = fuente.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(texto, archivo).not.toMatch(/Math\.random|Date\.now|document\.|window\.|CanvasRenderingContext2D/);
    }
  });

  it('no hay imports desde referencia/ en src/', () => {
    expect(Object.keys(todoSrc).length).toBeGreaterThan(10);
    for (const [archivo, texto] of Object.entries(todoSrc)) {
      expect(texto, archivo).not.toMatch(/from\s+['"][^'"]*referencia\//);
    }
  });
});
