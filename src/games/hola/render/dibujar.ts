import { saludo, subtitulo } from '../logic/saludo';

export function dibujar(ctx: CanvasRenderingContext2D, ancho: number, alto: number): void {
  ctx.clearRect(0, 0, ancho, alto);
  ctx.fillStyle = '#eeeeee';
  ctx.font = '28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(saludo('Game Lab'), ancho / 2, alto / 2);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#aaaaaa';
  ctx.fillText(subtitulo(), ancho / 2, alto / 2 + 36);
}
