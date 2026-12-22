// Pantalla de Quinto: primero el menú de configuración y después la partida
// (modo cpu o local). Crea su propio canvas dentro del contenedor de la Sala,
// traduce puntero a celda con geometria.ts y dibuja. Las reglas salen de
// logic/partida.ts y la jugada de la CPU de logic/ia.ts; acá solo se maneja
// la semilla del azar, la espera de la CPU, la entrada (puntero y atajos),
// el panel lateral, el modal de fin de partida y el guardado de estadísticas.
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
import { aplicarJugada, crearPartida, deshacer, puedePedirPista, registrarResultado } from '../logic/partida';
import type { EstadoPartida } from '../logic/partida';
import { detectThreats } from '../logic/rules';
import { getOpponent } from '../logic/board';
import { pickBestMove } from '../logic/ia';
import type { Rng } from '../logic/ia';
import { isBoardFull } from '../logic/rules';
import { toCoordLabel } from '../logic/types';
import type { Coord, GameConfig, Player, ThreatInfo } from '../logic/types';
import { crearRng } from './azar';
import { COLOR_JUGADOR, dibujarTablero } from './dibujar';
import { cargarStats, guardarStats, textoRacha } from './estadisticas';
import { mostrarMenuConfig } from './menuConfig';

/** Espera de la CPU (ms) en la primera jugada de la partida. */
const ESPERA_CPU_PRIMERA = 340;
/** Espera de la CPU (ms) en las demás jugadas: entre MIN y MAX. */
const ESPERA_CPU_MIN = 420;
const ESPERA_CPU_MAX = 610;
const NOMBRE_DIFICULTAD = { easy: 'fácil', medium: 'media', hard: 'difícil' } as const;
/** Distancia máxima (px) entre pointerdown y pointerup para contar como toque. */
const UMBRAL_TOQUE = 8;

/** true si el foco está en un campo donde se escribe: ahí no hay atajos. */
function enCampoDeTexto(objetivo: EventTarget | null): boolean {
  if (!(objetivo instanceof HTMLElement)) return false;
  if (objetivo.isContentEditable) return true;
  if (objetivo instanceof HTMLTextAreaElement || objetivo instanceof HTMLSelectElement) return true;
  if (objetivo instanceof HTMLInputElement) {
    const sinTexto = ['button', 'checkbox', 'radio', 'range', 'color', 'file', 'submit', 'reset', 'image'];
    return !sinTexto.includes(objetivo.type);
  }
  return false;
}

function seccionPanel(titulo: string, ...hijos: HTMLElement[]): HTMLElement {
  const s = document.createElement('section');
  s.style.marginBottom = '0.7rem';
  const h = document.createElement('h2');
  h.textContent = titulo;
  h.style.fontSize = '0.8rem';
  h.style.textTransform = 'uppercase';
  h.style.letterSpacing = '0.05em';
  h.style.opacity = '0.65';
  h.style.margin = '0 0 0.2rem';
  s.append(h, ...hijos);
  return s;
}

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
  /** Casilla sugerida por la pista; se borra con la siguiente jugada, deshacer o reinicio. */
  let pista: Coord | null = null;
  /** true cuando el resultado de esta partida ya se sumó a las estadísticas. */
  let resultadoRegistrado = false;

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

  const botonDeshacer = boton('Deshacer', () => accionDeshacer(), 'Deshacer (z)');
  const botonPista = boton('Pista', () => accionPista(), 'Pista (h)');
  const barra = document.createElement('div');
  barra.style.margin = '0 0 0.6rem';
  barra.append(botonDeshacer, botonPista);

  const contenedor = document.createElement('div');
  contenedor.style.width = 'min(95vw, 640px)';
  contenedor.style.height = 'min(70vh, 640px)';
  contenedor.style.overflow = 'auto';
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

  // Panel lateral en HTML plano: tamaño y modo, turno, amenazas e historial.
  const panelTamano = document.createElement('p');
  panelTamano.style.margin = '0';
  panelTamano.textContent = `${config.boardSize}×${config.boardSize} · ${
    marcaCpu === null ? 'Dos jugadores' : `CPU ${NOMBRE_DIFICULTAD[config.difficulty]}`
  }`;
  const panelTurno = document.createElement('p');
  panelTurno.style.margin = '0';
  panelTurno.style.fontWeight = 'bold';
  const panelAmenazas = document.createElement('ul');
  panelAmenazas.style.margin = '0';
  panelAmenazas.style.paddingLeft = '1.1rem';
  const panelHistorial = document.createElement('ol');
  panelHistorial.style.margin = '0';
  panelHistorial.style.paddingLeft = '2rem';
  panelHistorial.style.maxHeight = '14rem';
  panelHistorial.style.overflowY = 'auto';
  panelHistorial.style.fontVariantNumeric = 'tabular-nums';
  const panel = document.createElement('aside');
  panel.setAttribute('aria-label', 'Panel de la partida');
  panel.style.width = '200px';
  panel.style.textAlign = 'left';
  panel.style.padding = '0.6rem 0.8rem';
  panel.style.border = '1px solid #444';
  panel.style.borderRadius = '8px';
  panel.style.alignSelf = 'flex-start';
  panel.append(
    seccionPanel('Partida', panelTamano),
    seccionPanel('Turno', panelTurno),
    seccionPanel('Amenazas', panelAmenazas),
    seccionPanel('Jugadas', panelHistorial)
  );

  const zonaJuego = document.createElement('div');
  zonaJuego.style.display = 'flex';
  zonaJuego.style.flexWrap = 'wrap';
  zonaJuego.style.justifyContent = 'center';
  zonaJuego.style.gap = '0.8rem';
  zonaJuego.append(contenedor, panel);

  const zoomTexto = document.createElement('span');
  zoomTexto.style.display = 'inline-block';
  zoomTexto.style.minWidth = '3.5rem';
  zoomTexto.style.fontVariantNumeric = 'tabular-nums';
  const botonMenos = boton('-', () => cambiarZoom(alejar(zoom)), 'Alejar (-)');
  const botonMas = boton('+', () => cambiarZoom(acercar(zoom)), 'Acercar (+)');
  const botonCero = boton('0', () => cambiarZoom(resetZoom()), 'Zoom al 100% (0)');
  const controlesZoom = document.createElement('div');
  controlesZoom.style.margin = '0.6rem 0';
  controlesZoom.append(botonMenos, zoomTexto, botonMas, botonCero);

  const acciones = document.createElement('div');
  acciones.style.margin = '0.4rem 0 1rem';
  acciones.append(
    boton('Reiniciar partida', () => reiniciar(), 'Reiniciar partida (r)'),
    boton('Volver al menú', () => {
      alVolver();
    })
  );

  // Modal de fin de partida: se puede cerrar y seguir viendo el tablero.
  const modalTitulo = document.createElement('h2');
  modalTitulo.id = 'quinto-modal-titulo';
  modalTitulo.style.margin = '0 0 0.5rem';
  const modalResumen = document.createElement('p');
  modalResumen.style.margin = '0 0 0.4rem';
  const modalStats = document.createElement('p');
  modalStats.style.margin = '0 0 0.9rem';
  modalStats.style.opacity = '0.8';
  modalStats.style.fontSize = '0.9rem';
  const botonCerrarModal = boton('Ver tablero', () => cerrarModal(), 'Cerrar (Esc)');
  const modalCaja = document.createElement('div');
  modalCaja.setAttribute('role', 'dialog');
  modalCaja.setAttribute('aria-modal', 'true');
  modalCaja.setAttribute('aria-labelledby', modalTitulo.id);
  modalCaja.style.background = '#242832';
  modalCaja.style.color = '#eee';
  modalCaja.style.padding = '1.2rem 1.5rem';
  modalCaja.style.borderRadius = '10px';
  modalCaja.style.minWidth = '240px';
  modalCaja.style.maxWidth = '90vw';
  modalCaja.style.textAlign = 'center';
  modalCaja.append(
    modalTitulo,
    modalResumen,
    modalStats,
    botonCerrarModal,
    boton('Nueva partida', () => reiniciar()),
    boton('Volver al menú', () => alVolver())
  );
  const modal = document.createElement('div');
  modal.hidden = true;
  modal.style.position = 'fixed';
  modal.style.inset = '0';
  modal.style.background = 'rgba(0, 0, 0, 0.55)';
  modal.style.alignItems = 'center';
  modal.style.justifyContent = 'center';
  modal.style.zIndex = '10';
  modal.append(modalCaja);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) cerrarModal();
  });

  raiz.append(titulo, subtitulo, estadoTexto, barra, zonaJuego, controlesZoom, acciones, modal);

  function quien(p: Player): string {
    return marcaCpu === null ? p : p === marcaCpu ? `${p} (CPU)` : `${p} (vos)`;
  }

  function abrirModal(): void {
    modal.hidden = false;
    modal.style.display = 'flex';
    botonCerrarModal.focus();
  }

  function cerrarModal(): void {
    modal.hidden = true;
    modal.style.display = 'none';
  }

  /** Suma el resultado a las estadísticas una sola vez por partida y abre el modal. */
  function alTerminar(): void {
    if (estado.fase !== 'terminada' || resultadoRegistrado) return;
    resultadoRegistrado = true;
    const ganador = estado.victoria ? estado.victoria.winner : null;
    const stats = registrarResultado(cargarStats(), ganador);
    guardarStats(stats);
    modalTitulo.textContent = ganador ? `Gana ${quien(ganador)}` : 'Empate';
    modalTitulo.style.color = ganador ? COLOR_JUGADOR[ganador] : '#eee';
    modalResumen.textContent = ganador
      ? `Cinco en raya en ${estado.jugadas.length} jugadas.`
      : `Tablero lleno sin ganador (${estado.jugadas.length} jugadas).`;
    modalStats.textContent = `X ${stats.xWins} · O ${stats.oWins} · Empates ${stats.draws} · Racha ${textoRacha(stats)}`;
    abrirModal();
  }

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
    dibujarTablero(ctx, estado, layout, amenazas, pista);
  }

  function actualizarPanel(): void {
    if (estado.victoria) panelTurno.textContent = `Terminada: gana ${quien(estado.victoria.winner)}`;
    else if (estado.empate) panelTurno.textContent = 'Terminada: empate';
    else panelTurno.textContent = cpuPensando ? `${quien(estado.turno)} · pensando…` : quien(estado.turno);
    panelTurno.style.color = estado.victoria
      ? COLOR_JUGADOR[estado.victoria.winner]
      : estado.empate
        ? ''
        : COLOR_JUGADOR[estado.turno];

    if (amenazas.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'Ninguna';
      li.style.listStyle = 'none';
      li.style.marginLeft = '-1.1rem';
      li.style.opacity = '0.7';
      panelAmenazas.replaceChildren(li);
    } else {
      panelAmenazas.replaceChildren(
        ...amenazas.map((a) => {
          const li = document.createElement('li');
          li.textContent = `${a.player} ${a.kind === 'open-four' ? 'cuatro abierto' : 'cuatro'}: ${a.cells
            .map((c) => toCoordLabel(c.row, c.col))
            .join(' ')}`;
          li.style.color = COLOR_JUGADOR[a.player];
          return li;
        })
      );
    }

    panelHistorial.replaceChildren(
      ...estado.jugadas.map((j) => {
        const li = document.createElement('li');
        li.textContent = `${j.player} ${j.label}`;
        li.style.color = COLOR_JUGADOR[j.player];
        return li;
      })
    );
    panelHistorial.scrollTop = panelHistorial.scrollHeight;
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
    botonDeshacer.disabled = estado.fase !== 'en-curso' || estado.jugadas.length === 0;
    botonPista.disabled = !puedePedirPista(estado, config, cpuPensando);
    actualizarPanel();
    dibujar();
    alTerminar();
  }

  function cancelarCpu(): void {
    if (temporizador !== null) clearTimeout(temporizador);
    temporizador = null;
    cpuPensando = false;
  }

  /** Aplica una jugada; la pista se borra con cualquier jugada. */
  function jugar(jugador: Player, fila: number, columna: number): boolean {
    const siguiente = aplicarJugada(estado, jugador, fila, columna);
    if (siguiente === estado) return false;
    estado = siguiente;
    pista = null;
    return true;
  }

  function reiniciar(): void {
    cancelarCpu();
    cerrarModal();
    estado = crearPartida(config);
    rng = crearRng(Date.now());
    pista = null;
    resultadoRegistrado = false;
    actualizar();
  }

  function accionDeshacer(): void {
    if (estado.fase !== 'en-curso' || estado.jugadas.length === 0) return;
    // Si la CPU estaba pensando, se cancela su jugada pendiente; deshacer()
    // revierte 1 en ese caso (es el turno de la CPU) y 2 si ya respondió.
    cancelarCpu();
    estado = deshacer(estado, config);
    pista = null;
    // Si quedó el turno de la CPU (por ejemplo humano O con 0 jugadas), vuelve a jugar.
    actualizar();
  }

  function accionPista(): void {
    if (!puedePedirPista(estado, config, cpuPensando)) return;
    try {
      pista = pickBestMove(estado.tablero, estado.turno, 'hard', rng);
    } catch {
      pista = null; // sin casillas libres
    }
    actualizar();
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
      jugar(marcaCpu, row, col);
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
    if (!jugar(estado.turno, celda.row, celda.col)) return; // ocupada o partida terminada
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

  // Atajos: z deshacer, h pista, r reiniciar, Esc cierra el modal, + - 0 zoom.
  // Se ignoran con el foco en un campo de texto o con Ctrl/Alt/Meta (atajos del navegador).
  const alTeclear = (e: KeyboardEvent): void => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (enCampoDeTexto(e.target)) return;
    switch (e.key) {
      case 'z':
      case 'Z':
        accionDeshacer();
        break;
      case 'h':
      case 'H':
        accionPista();
        break;
      case 'r':
      case 'R':
        reiniciar();
        break;
      case 'Escape':
        if (modal.hidden) return;
        cerrarModal();
        break;
      case '+':
      case '=':
        cambiarZoom(acercar(zoom));
        break;
      case '-':
      case '_':
        cambiarZoom(alejar(zoom));
        break;
      case '0':
        cambiarZoom(resetZoom());
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  window.addEventListener('keydown', alTeclear);

  const alRedimensionar = (): void => dibujar();
  window.addEventListener('resize', alRedimensionar);

  cerrarModal();
  actualizar();

  return () => {
    cancelarCpu();
    window.removeEventListener('resize', alRedimensionar);
    window.removeEventListener('keydown', alTeclear);
    raiz.replaceChildren();
  };
}
