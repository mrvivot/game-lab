// Pantalla de Quinto: primero el menú de configuración y después la partida
// (modo cpu o local). Crea su propio canvas dentro del contenedor de la Sala,
// traduce puntero a celda con geometria.ts y dibuja. Las reglas salen de
// logic/partida.ts y la jugada de la CPU de logic/ia.ts; acá solo se maneja
// la semilla del azar, la espera de la CPU y la entrada.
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
import { getOpponent } from '../logic/board';
import { pickBestMove } from '../logic/ia';
import type { Rng } from '../logic/ia';
import { isBoardFull } from '../logic/rules';
import type { GameConfig, Player, ThreatInfo } from '../logic/types';
import { crearRng } from './azar';
import { COLOR_JUGADOR, dibujarTablero } from './dibujar';
import { mostrarMenuConfig } from './menuConfig';

/** Espera de la CPU (ms) en la primera jugada de la partida. */
const ESPERA_CPU_PRIMERA = 340;
/** Espera de la CPU (ms) en las demás jugadas: entre MIN y MAX. */
const ESPERA_CPU_MIN = 420;
const ESPERA_CPU_MAX = 610;
const NOMBRE_DIFICULTAD = { easy: 'fácil', medium: 'media', hard: 'difícil' } as const;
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

function textoEstado(
  estado: EstadoPartida,
  amenazas: ThreatInfo[],
  marcaCpu: Player | null,
  cpuPensando: boolean
): string {
  const quien = (p: Player): string => (marcaCpu === null ? p : p === marcaCpu ? `${p} (CPU)` : `${p} (vos)`);
  if (estado.victoria) return `Gana ${quien(estado.victoria.winner)}`;
  if (estado.empate) return 'Empate';
  let texto = cpuPensando ? `Turno: ${quien(estado.turno)} · pensando…` : `Turno: ${quien(estado.turno)}`;
  if (amenazas.length > 0) {
    const partes = amenazas.map((a) => `${a.player} (${a.kind})`);
    texto += ` · Amenaza: ${[...new Set(partes)].join(', ')}`;
  }
  return texto;
}

/**
 * Monta Quinto en `raiz`: arranca en el menú de configuración. Devuelve una
 * función para desmontarlo (cancela la espera de la CPU si la hay).
 */
export function montarQuinto(raiz: HTMLElement): () => void {
  let desmontarPartida: (() => void) | null = null;

  function irAlMenu(): void {
    desmontarPartida?.();
    desmontarPartida = null;
    mostrarMenuConfig(raiz, (config) => {
      desmontarPartida = montarPartida(raiz, config, irAlMenu);
    });
  }

  irAlMenu();

  return () => {
    desmontarPartida?.();
    desmontarPartida = null;
    raiz.replaceChildren();
  };
}

/** Monta una partida con `config`. Devuelve una función para desmontarla. */
function montarPartida(raiz: HTMLElement, config: GameConfig, alVolver: () => void): () => void {
  const marcaCpu: Player | null = config.mode === 'cpu' ? getOpponent(config.humanStartsAs) : null;
  let estado = crearPartida(config);
  let rng: Rng = crearRng(Date.now());
  let temporizador: ReturnType<typeof setTimeout> | null = null;
  let cpuPensando = false;
  let amenazas: ThreatInfo[] = [];
  let zoom = ZOOM_INICIAL;
  let layout: Layout | null = null;
  let toque: { id: number; x: number; y: number } | null = null;

  raiz.replaceChildren();

  const titulo = document.createElement('h1');
  titulo.textContent = 'Quinto';
  titulo.style.margin = '0.5rem 0';

  const subtitulo = document.createElement('p');
  subtitulo.style.margin = '0';
  subtitulo.style.opacity = '0.75';
  subtitulo.textContent =
    marcaCpu === null
      ? `Dos jugadores · ${config.boardSize}×${config.boardSize}`
      : `Contra la CPU (${NOMBRE_DIFICULTAD[config.difficulty]}) · ${config.boardSize}×${config.boardSize} · jugás con ${config.humanStartsAs}`;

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
      cancelarCpu();
      estado = crearPartida(config);
      rng = crearRng(Date.now());
      actualizar();
    }),
    boton('Volver al menú', () => {
      alVolver();
    })
  );

  raiz.append(titulo, subtitulo, estadoTexto, contenedor, controlesZoom, acciones);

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
    programarCpu();
    estadoTexto.textContent = textoEstado(estado, amenazas, marcaCpu, cpuPensando);
    estadoTexto.style.color =
      estado.victoria ? COLOR_JUGADOR[estado.victoria.winner] : estado.empate ? '#eee' : COLOR_JUGADOR[estado.turno];
    zoomTexto.textContent = `${Math.round(zoom * 100)}%`;
    botonMenos.disabled = zoom <= ZOOM_MIN;
    botonMas.disabled = zoom >= ZOOM_MAX;
    dibujar();
  }

  function cancelarCpu(): void {
    if (temporizador !== null) clearTimeout(temporizador);
    temporizador = null;
    cpuPensando = false;
  }

  /** true si la partida sigue en curso, el tablero tiene lugar y le toca a la CPU. */
  function turnoDeCpu(): boolean {
    return (
      marcaCpu !== null &&
      estado.fase === 'en-curso' &&
      estado.turno === marcaCpu &&
      !isBoardFull(estado.tablero)
    );
  }

  /** Si le toca a la CPU y no está pensando, agenda su jugada. */
  function programarCpu(): void {
    if (cpuPensando || !turnoDeCpu()) return;
    const espera =
      estado.jugadas.length === 0
        ? ESPERA_CPU_PRIMERA
        : ESPERA_CPU_MIN + Math.floor(rng() * (ESPERA_CPU_MAX - ESPERA_CPU_MIN + 1));
    cpuPensando = true;
    temporizador = setTimeout(() => {
      temporizador = null;
      cpuPensando = false;
      // Se vuelve a comprobar justo antes de pedirle la jugada a la IA.
      if (!turnoDeCpu() || marcaCpu === null) {
        actualizar();
        return;
      }
      const { row, col } = pickBestMove(estado.tablero, marcaCpu, config.difficulty, rng);
      estado = aplicarJugada(estado, marcaCpu, row, col);
      actualizar();
    }, espera);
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
    // En modo cpu solo juega el humano en su turno y con la CPU quieta.
    if (marcaCpu !== null && (cpuPensando || estado.turno === marcaCpu)) return;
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
    cancelarCpu();
    window.removeEventListener('resize', alRedimensionar);
    raiz.replaceChildren();
  };
}
