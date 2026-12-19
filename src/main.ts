import { dibujar } from './games/hola/render/dibujar';

const canvas = document.getElementById('juego') as HTMLCanvasElement | null;
const ctx = canvas?.getContext('2d');
if (canvas && ctx) {
  dibujar(ctx, canvas.width, canvas.height);
}
