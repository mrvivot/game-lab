// Router de la Sala: elige la pantalla según el hash (#hola, #quinto o menú).
import { dibujar } from './games/hola/render/dibujar';
import { mostrarMenu, mostrarProximamente } from './menu/menu';
import { rutaDesdeHash } from './menu/rutas';

const canvas = document.getElementById('juego') as HTMLCanvasElement | null;
const ctx = canvas?.getContext('2d');

const sala = document.createElement('div');
sala.id = 'sala';
sala.style.textAlign = 'center';
document.body.append(sala);

function enrutar(): void {
  const ruta = rutaDesdeHash(location.hash);
  if (canvas) canvas.hidden = ruta !== 'hola';
  sala.hidden = ruta === 'hola';

  if (ruta === 'hola') {
    if (canvas && ctx) dibujar(ctx, canvas.width, canvas.height);
  } else if (ruta === 'quinto') {
    mostrarProximamente(sala, 'Quinto');
  } else {
    mostrarMenu(sala);
  }
}

window.addEventListener('hashchange', enrutar);
enrutar();
