// Dibujo del tablero de Quinto en Canvas 2D. Solo dibuja: no decide reglas.
// Estilo tomado de referencia/sala-aistudio/src/components/Board.tsx y
// MarkSvg.tsx (leído, no importado).
import { centroDeCelda } from '../logic/geometria';
import type { Layout } from '../logic/geometria';
import type { EstadoPartida } from '../logic/partida';
import type { Coord, Player, ThreatInfo } from '../logic/types';

export const COLOR_JUGADOR: Record<Player, string> = { X: '#60A5FA', O: '#FB7185' };
const COLOR_FONDO = '#1e2127';
const COLOR_TABLERO = '#161F30';
const COLOR_GRILLA = 'rgba(148, 163, 184, 0.35)';
const COLOR_HOSHI = '#475569';
const COLOR_FOUR = 'rgba(245, 158, 11, 0.16)';
const COLOR_OPEN_FOUR = 'rgba(245, 158, 11, 0.32)';
const COLOR_ULTIMA = 'rgba(148, 163, 184, 0.18)';
const COLOR_PISTA = '#34D399';

function puntosHoshi(n: number): Array<[number, number]> {
  const centro = Math.floor(n / 2);
  const pts: Array<[number, number]> = [[centro, centro]];
  const ejes = n === 15 ? [3, 11] : n === 19 ? [3, 9, 15] : n === 12 ? [3, 8] : [];
  for (const r of ejes) for (const c of ejes) pts.push([r, c]);
  return pts;
}

/**
 * Dibuja el tablero completo. `ctx` ya viene escalado por devicePixelRatio:
 * todas las medidas están en píxeles CSS.
 */
export function dibujarTablero(
  ctx: CanvasRenderingContext2D,
  estado: EstadoPartida,
  layout: Layout,
  amenazas: ThreatInfo[],
  pista: Coord | null = null
): void {
  const n = estado.tablero.length;
  const { celda, origenX, origenY } = layout;
  const lado = n * celda;

  ctx.fillStyle = COLOR_FONDO;
  ctx.fillRect(0, 0, layout.ancho, layout.alto);
  ctx.fillStyle = COLOR_TABLERO;
  ctx.fillRect(origenX, origenY, lado, lado);

  // Fondos de casilla: amenazas (sin victoria) y última jugada.
  const ultima = estado.jugadas[estado.jugadas.length - 1] ?? null;
  if (!estado.victoria) {
    // open-four después, para que gane si una casilla tiene ambas.
    const ordenadas = [...amenazas].sort((a, b) =>
      a.kind === b.kind ? 0 : a.kind === 'four' ? -1 : 1
    );
    for (const amenaza of ordenadas) {
      ctx.fillStyle = amenaza.kind === 'open-four' ? COLOR_OPEN_FOUR : COLOR_FOUR;
      for (const { row, col } of amenaza.cells) {
        ctx.fillRect(origenX + col * celda, origenY + row * celda, celda, celda);
      }
    }
  }
  if (ultima) {
    ctx.fillStyle = COLOR_ULTIMA;
    ctx.fillRect(origenX + ultima.col * celda, origenY + ultima.row * celda, celda, celda);
  }

  // Grilla: líneas en medios píxeles para que queden nítidas.
  ctx.strokeStyle = COLOR_GRILLA;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const x = Math.round(origenX + i * celda) + 0.5;
    const y = Math.round(origenY + i * celda) + 0.5;
    ctx.moveTo(x, Math.round(origenY));
    ctx.lineTo(x, Math.round(origenY + lado));
    ctx.moveTo(Math.round(origenX), y);
    ctx.lineTo(Math.round(origenX + lado), y);
  }
  ctx.stroke();

  // Puntos guía en casillas vacías.
  ctx.fillStyle = COLOR_HOSHI;
  for (const [r, c] of puntosHoshi(n)) {
    if (estado.tablero[r]?.[c] !== null) continue;
    const { x, y } = centroDeCelda(r, c, layout);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, celda * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }

  // Fichas.
  const grosor = Math.max(2, celda * 0.1);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const valor = estado.tablero[r][c];
      if (valor) dibujarFicha(ctx, valor, r, c, layout, grosor);
    }
  }

  // Marca de última jugada: recuadro del color del jugador.
  if (ultima && !estado.victoria) {
    const m = Math.max(2, celda * 0.08);
    ctx.strokeStyle = COLOR_JUGADOR[ultima.player];
    ctx.lineWidth = Math.max(1.5, celda * 0.05);
    ctx.strokeRect(
      origenX + ultima.col * celda + m,
      origenY + ultima.row * celda + m,
      celda - 2 * m,
      celda - 2 * m
    );
  }

  // Pista: anillo punteado en la casilla sugerida (solo si sigue vacía).
  if (pista && estado.tablero[pista.row]?.[pista.col] === null) {
    const { x, y } = centroDeCelda(pista.row, pista.col, layout);
    ctx.save();
    ctx.fillStyle = 'rgba(52, 211, 153, 0.18)';
    ctx.fillRect(origenX + pista.col * celda, origenY + pista.row * celda, celda, celda);
    ctx.strokeStyle = COLOR_PISTA;
    ctx.lineWidth = Math.max(2, celda * 0.07);
    ctx.setLineDash([Math.max(3, celda * 0.12), Math.max(2, celda * 0.08)]);
    ctx.beginPath();
    ctx.arc(x, y, celda * 0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Línea ganadora de extremo a extremo.
  if (estado.victoria && estado.victoria.line.length >= 2) {
    const linea = estado.victoria.line;
    const a = centroDeCelda(linea[0].row, linea[0].col, layout);
    const b = centroDeCelda(linea[linea.length - 1].row, linea[linea.length - 1].col, layout);
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLOR_JUGADOR[estado.victoria.winner];
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = Math.max(8, celda * 0.3);
    trazo(ctx, a.x, a.y, b.x, b.y);
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(4, celda * 0.13);
    trazo(ctx, a.x, a.y, b.x, b.y);
  }
}

function trazo(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function dibujarFicha(
  ctx: CanvasRenderingContext2D,
  jugador: Player,
  fila: number,
  columna: number,
  layout: Layout,
  grosor: number
): void {
  const { x, y } = centroDeCelda(fila, columna, layout);
  const radio = layout.celda * 0.28;
  ctx.strokeStyle = COLOR_JUGADOR[jugador];
  ctx.lineWidth = grosor;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (jugador === 'X') {
    ctx.moveTo(x - radio, y - radio);
    ctx.lineTo(x + radio, y + radio);
    ctx.moveTo(x + radio, y - radio);
    ctx.lineTo(x - radio, y + radio);
  } else {
    ctx.arc(x, y, radio, 0, Math.PI * 2);
  }
  ctx.stroke();
}
