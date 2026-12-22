// Pantalla de Quinto (modo local, 15x15): crea su propio canvas dentro del
// contenedor de la Sala, traduce puntero a celda con geometria.ts y dibuja.
// Las reglas salen de logic/partida.ts; acá no se decide nada del juego.
import {
  acercar,
  alejar,
  calcularLayout,
  puntoACelda,
  resetZoom,
  ZOOM_INICIAL,
  ZOOM_MAX,
  ZOOM_MIN,
} from '../logic/geometria';
import type { Layout } from '../logic/geometria';
import { aplicarJugada, crearPartida } from '../logic/partida';
import type { EstadoPartida } from '../logic/partida';
import { detectThreats } from '../logic/rules';
import type { GameConfig, ThreatInfo } from '../logic/types';
import { COLOR_JUGADOR, dibujarTablero } from './dibujar';

const CONFIG: GameConfig = { mode: 'local', difficulty: 'medium', boardSize: 15, humanStartsAs: 'X' };
/** Distancia máxima (px) entre pointerdown y pointerup para contar como toque. */
const UMBRAL_TOQUE = 8;

function boton(texto: string, alClic: () => void, titulo?: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texto;
  if (titulo) {
    b.title = titulo;
    b.setAttribute('aria-label', titulo);
  }
  b.style.minWidth = '2.2rem';
  b.style.margin = '0 0.2rem';
  b.addEventListener('click', alClic);
  return b;
}

function textoEstado(estado: EstadoPartida, amenazas: ThreatInfo[]): string {
  if (estado.victoria) return `Gana ${estado.victoria.winner}`;
  if (estado.empate) return 'Empate';
  let texto = `Turno: ${estado.turno}`;
  if (amenazas.length > 0) {
    const partes = amenazas.map((a) => `${a.player} (${a.kind})`);
    texto += ` · Amenaza: ${[...new Set(partes)].join(', ')}`;
  }
  return texto;
}

/** Monta Quinto en `raiz`. Devuelve una función para desmontarlo. */
export function montarQuinto(raiz: HTMLElement): () => void {
  let estado = crearPartida(CONFIG);
  let amenazas: ThreatInfo[] = [];
  let zoom = ZOOM_INICIAL;
  let layout: Layout | null = null;
  let toque: { id: number; x: number; y: number } | null = null;

  raiz.replaceChildren();

  const titulo = document.createElement('h1');
  titulo.textContent = 'Quinto';
  titulo.style.margin = '0.5rem 0';

  const estadoTexto = document.createElement('p');
  estadoTexto.setAttribute('aria-live', 'polite');
  estadoTexto.style.fontSize = '1.1rem';
  estadoTexto.style.margin = '0.25rem 0 0.75rem';

  const contenedor = document.createElement('div');
  contenedor.style.width = 'min(95vw, 640px)';
  contenedor.style.height = 'min(70vh, 640px)';
  contenedor.style.overflow = 'auto';
  contenedor.style.margin = '0 auto';
  contenedor.style.borderRadius = '8px';
  contenedor.style.background = '#1e2127';

  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.maxWidth = 'none';
  canvas.style.borderRadius = '0';
  canvas.style.cursor = 'pointer';
  // Deja el scroll con el dedo y evita el zoom por doble toque del navegador.
  canvas.style.touchAction = 'manipulation';
  contenedor.append(canvas);
  const ctx = canvas.getContext('2d');

  const zoomTexto = document.createElement('span');
  zoomTexto.style.display = 'inline-block';
  zoomTexto.style.minWidth = '3.5rem';
  zoomTexto.style.fontVariantNumeric = 'tabular-nums';
  const botonMenos = boton('-', () => cambiarZoom(alejar(zoom)), 'Alejar');
  const botonMas = boton('+', () => cambiarZoom(acercar(zoom)), 'Acercar');
  const botonCero = boton('0', () => cambiarZoom(resetZoom()), 'Zoom al 100%');
  const controlesZoom = document.createElement('div');
  controlesZoom.style.margin = '0.6rem 0';
  controlesZoom.append(botonMenos, zoomTexto, botonMas, botonCero);

  const acciones = document.createElement('div');
  acciones.style.margin = '0.4rem 0 1rem';
  acciones.append(
    boton('Reiniciar partida', () => {
      estado = crearPartida(CONFIG);
      actualizar();
    }),
    boton('Volver al menú', () => {
      location.hash = '';
    })
  );

  raiz.append(titulo, estadoTexto, contenedor, controlesZoom, acciones);

  function dibujar(): void {
    // Vista = tamaño del contenedor sin bordes (offset* no cambia cuando aparecen scrollbars).
    const vistaAncho = contenedor.offsetWidth;
    const vistaAlto = contenedor.offsetHeight;
    if (vistaAncho === 0 || vistaAlto === 0) return;
    layout = calcularLayout(vistaAncho, vistaAlto, estado.tablero.length, zoom);

    const dpr = window.devicePixelRatio || 1;
    const anchoReal = Math.round(layout.ancho * dpr);
    const altoReal = Math.round(layout.alto * dpr);
    if (canvas.width !== anchoReal || canvas.height !== altoReal) {
      canvas.width = anchoReal;
      canvas.height = altoReal;
    }
    canvas.style.width = `${layout.ancho}px`;
    canvas.style.height = `${layout.alto}px`;
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dibujarTablero(ctx, estado, layout, amenazas);
  }

  function actualizar(): void {
    amenazas = estado.victoria ? [] : detectThreats(estado.tablero);
    estadoTexto.textContent = textoEstado(estado, amenazas);
    estadoTexto.style.color =
      estado.victoria ? COLOR_JUGADOR[estado.victoria.winner] : estado.empate ? '#eee' : COLOR_JUGADOR[estado.turno];
    zoomTexto.textContent = `${Math.round(zoom * 100)}%`;
    botonMenos.disabled = zoom <= ZOOM_MIN;
    botonMas.disabled = zoom >= ZOOM_MAX;
    dibujar();
  }

  function cambiarZoom(nuevo: number): void {
    if (nuevo === zoom) return;
    // Mantiene el mismo punto del tablero en el centro de la vista.
    const fx = (contenedor.scrollLeft + contenedor.clientWidth / 2) / Math.max(1, contenedor.scrollWidth);
    const fy = (contenedor.scrollTop + contenedor.clientHeight / 2) / Math.max(1, contenedor.scrollHeight);
    zoom = nuevo;
    actualizar();
    contenedor.scrollLeft = fx * contenedor.scrollWidth - contenedor.clientWidth / 2;
    contenedor.scrollTop = fy * contenedor.scrollHeight - contenedor.clientHeight / 2;
  }

  function puntoEnCanvas(e: PointerEvent): { x: number; y: number } | null {
    if (!layout) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) * layout.ancho) / rect.width,
      y: ((e.clientY - rect.top) * layout.alto) / rect.height,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    toque = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointercancel', () => {
    toque = null;
  });
  canvas.addEventListener('pointerup', (e) => {
    const inicio = toque;
    toque = null;
    if (!inicio || inicio.id !== e.pointerId) return;
    // Si el dedo se movió, fue scroll y no jugada.
    if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > UMBRAL_TOQUE) return;
    const p = puntoEnCanvas(e);
    if (!p || !layout) return;
    const celda = puntoACelda(p.x, p.y, layout, estado.tablero.length);
    if (!celda) return;
    const siguiente = aplicarJugada(estado, estado.turno, celda.row, celda.col);
    if (siguiente === estado) return; // ocupada o partida terminada: no hace nada
    estado = siguiente;
    actualizar();
  });

  contenedor.addEventListener(
    'wheel',
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.deltaY === 0) return;
      e.preventDefault();
      cambiarZoom(e.deltaY < 0 ? acercar(zoom) : alejar(zoom));
    },
    { passive: false }
  );

  const alRedimensionar = (): void => dibujar();
  window.addEventListener('resize', alRedimensionar);

  actualizar();

  return () => {
    window.removeEventListener('resize', alRedimensionar);
    raiz.replaceChildren();
  };
}
