// Rutas de la Sala por hash. Sin DOM: se puede testear en node.
export type Ruta = 'menu' | 'hola' | 'quinto';

export function rutaDesdeHash(hash: string): Ruta {
  const limpio = hash.replace(/^#/, '').trim().toLowerCase();
  if (limpio === 'hola' || limpio === 'quinto') return limpio;
  return 'menu';
}
