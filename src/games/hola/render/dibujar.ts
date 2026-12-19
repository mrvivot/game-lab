import { saludo } from '../logic/saludo';

export function dibujar(ctx: CanvasRenderingContext2D, ancho: number, alto: number): void {
  ctx.clearRect(0, 0, ancho, alto);
  ctx.fillStyle = '#eeeeee';
  ctx.font = '28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(saludo('Game Lab'), ancho / 2, alto / 2);
}
