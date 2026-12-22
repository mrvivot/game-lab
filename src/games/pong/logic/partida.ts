// Logica pura: sin DOM, sin Canvas, sin Math.random ni Date.now.
// Partida de Pong: estado inicial, fases (cuenta → jugando → … → terminada) y paso fijo.
import {
  anotador,
  golpear,
  moverPaletaHumana,
  moverPelota,
  pelotaDeSaque,
  rebotarParedes,
  tocaPaleta,
} from './fisica';
import { pasoIA } from './ia';
import {
  COURT_H,
  CUENTA_POR_NUMERO,
  DT,
  DURACION_CUENTA,
  PADDLE_H,
  type ConfigPartida,
  type Entradas,
  type EstadoPaleta,
  type EstadoPong,
  type Lado,
  type PongConfig,
  type Rng,
} from './types';

/** Tolerancia para cerrar la cuenta sin depender del redondeo de sumar 1/120. */
const EPS = 1e-9;

/** cpu: humano a la izquierda y CPU a la derecha; local: dos humanos. */
export function configPartida(config: PongConfig): ConfigPartida {
  return {
    objetivo: config.targetScore,
    ia: { izquierda: null, derecha: config.mode === 'cpu' ? config.difficulty : null },
  };
}

function paletaInicial(): EstadoPaleta {
  const y = COURT_H / 2 - PADDLE_H / 2;
  return { y, prevY: y, iaObjetivoY: COURT_H / 2, iaTimer: 0, iaError: 0 };
}

/** Estado inicial: fase 'cuenta' y saque con dirección aleatoria (vía rng). */
export function crearPartida(_config: ConfigPartida, rng: Rng): EstadoPong {
  const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
  return {
    fase: 'cuenta',
    cuentaT: 0,
    pelota: pelotaDeSaque(dir, rng),
    izquierda: paletaInicial(),
    derecha: paletaInicial(),
    puntos: { izquierda: 0, derecha: 0 },
    rally: 0,
    mejorRally: 0,
    ultimoAnotador: null,
    ganador: null,
  };
}

/** Número que muestra la cuenta regresiva (3, 2 o 1); 0 fuera de la cuenta. */
export function numeroCuenta(estado: EstadoPong): number {
  if (estado.fase !== 'cuenta') return 0;
  return Math.max(1, 3 - Math.floor((estado.cuentaT + EPS) / CUENTA_POR_NUMERO));
}

function copiar(e: EstadoPong): EstadoPong {
  return {
    ...e,
    pelota: { ...e.pelota },
    izquierda: { ...e.izquierda },
    derecha: { ...e.derecha },
    puntos: { ...e.puntos },
  };
}

/**
 * Avanza la simulación un paso fijo de 1/120 s y devuelve un estado nuevo
 * (no muta el recibido). En 'cuenta' solo se mueven las paletas humanas; al
 * cumplirse 3 × 0,44 s pasa a 'jugando'. En 'jugando' se mueven paletas
 * (humanas por entrada, CPU por IA) y pelota; cuando la pelota sale, anota el
 * rival y vuelve a 'cuenta' con saque hacia quien anotó, o pasa a 'terminada'
 * si llegó al objetivo. En 'terminada' no cambia nada.
 */
export function avanzar(estado: EstadoPong, entradas: Entradas, config: ConfigPartida, rng: Rng): EstadoPong {
  const s = copiar(estado);
  if (s.fase === 'terminada') return s;
  const dt = DT;
  const jugando = s.fase === 'jugando';

  for (const lado of ['izquierda', 'derecha'] as const) {
    const paleta = s[lado];
    paleta.prevY = paleta.y;
    const dificultad = config.ia[lado];
    if (dificultad === null) {
      paleta.y = moverPaletaHumana(paleta.y, entradas[lado], dt);
    } else if (jugando) {
      pasoIA(paleta, lado, s.pelota, dificultad, dt, rng);
    }
  }

  if (!jugando) {
    s.cuentaT += dt;
    if (s.cuentaT + EPS >= DURACION_CUENTA) {
      s.fase = 'jugando';
      s.cuentaT = 0;
    }
    return s;
  }

  const p = s.pelota;
  moverPelota(p, dt);
  rebotarParedes(p);
  for (const lado of ['izquierda', 'derecha'] as const) {
    const paleta = s[lado];
    if (tocaPaleta(p, lado, paleta.y)) {
      golpear(p, lado, paleta.y, (paleta.y - paleta.prevY) / dt);
      s.rally += 1;
      if (s.rally > s.mejorRally) s.mejorRally = s.rally;
    }
  }

  const gano = anotador(p);
  if (gano !== null) anotar(s, gano, config, rng);
  return s;
}

function anotar(s: EstadoPong, lado: Lado, config: ConfigPartida, rng: Rng): void {
  s.puntos[lado] += 1;
  s.ultimoAnotador = lado;
  s.rally = 0;
  s.cuentaT = 0;
  if (s.puntos[lado] >= config.objetivo) {
    s.fase = 'terminada';
    s.ganador = lado;
    return;
  }
  s.fase = 'cuenta';
  // El saque sale hacia quien anotó.
  s.pelota = pelotaDeSaque(lado === 'izquierda' ? -1 : 1, rng);
}
