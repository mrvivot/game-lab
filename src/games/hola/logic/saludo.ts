// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
export function saludo(nombre: string): string {
  const limpio = nombre.trim();
  return limpio === '' ? 'Hola, jugador' : `Hola, ${limpio}`;
}

export function subtitulo(): string {
  return 'Circuito de agentes funcionando';
}
