// Menú inicial de Quinto en HTML plano: modo, dificultad, tamaño y marca del
// humano. Lee y guarda la config en localStorage; la validación es parseConfig.
// También muestra las estadísticas guardadas y permite reiniciarlas.
import { CLAVE_CONFIG, parseConfig } from '../logic/config';
import type { GameConfig, ScoreStats } from '../logic/types';
import { cargarStats, reiniciarStats, textoRacha } from './estadisticas';

export function cargarConfig(): GameConfig {
  try {
    return parseConfig(localStorage.getItem(CLAVE_CONFIG));
  } catch {
    return parseConfig(null);
  }
}

export function guardarConfig(config: GameConfig): void {
  try {
    localStorage.setItem(CLAVE_CONFIG, JSON.stringify(config));
  } catch {
    // Sin localStorage (modo privado, cuota): se juega igual, sin guardar.
  }
}

function grupo<T extends string | number>(
  leyenda: string,
  nombre: string,
  opciones: Array<{ valor: T; texto: string }>,
  actual: T,
  alCambiar: (valor: T) => void
): HTMLFieldSetElement {
  const fs = document.createElement('fieldset');
  fs.style.border = '1px solid #444';
  fs.style.borderRadius = '8px';
  fs.style.margin = '0.6rem auto';
  fs.style.maxWidth = '360px';
  const lg = document.createElement('legend');
  lg.textContent = leyenda;
  fs.append(lg);
  for (const op of opciones) {
    const label = document.createElement('label');
    label.style.margin = '0 0.6rem';
    label.style.whiteSpace = 'nowrap';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = nombre;
    input.value = String(op.valor);
    input.checked = op.valor === actual;
    input.addEventListener('change', () => {
      if (input.checked) alCambiar(op.valor);
    });
    label.append(input, ` ${op.texto}`);
    fs.append(label);
  }
  return fs;
}

/** Dibuja el menú en `raiz`. `alEmpezar` recibe la config elegida (ya guardada). */
export function mostrarMenuConfig(raiz: HTMLElement, alEmpezar: (config: GameConfig) => void): void {
  const config: GameConfig = cargarConfig();
  raiz.replaceChildren();

  const titulo = document.createElement('h1');
  titulo.textContent = 'Quinto';
  titulo.style.margin = '0.5rem 0';

  const dificultad = grupo(
    'Dificultad',
    'quinto-dificultad',
    [
      { valor: 'easy', texto: 'Fácil' },
      { valor: 'medium', texto: 'Media' },
      { valor: 'hard', texto: 'Difícil' },
    ],
    config.difficulty,
    (v) => {
      config.difficulty = v;
    }
  );
  const marca = grupo(
    'Tu marca (X mueve primero)',
    'quinto-marca',
    [
      { valor: 'X', texto: 'X' },
      { valor: 'O', texto: 'O' },
    ],
    config.humanStartsAs,
    (v) => {
      config.humanStartsAs = v;
    }
  );
  const soloCpu = (): void => {
    dificultad.disabled = config.mode !== 'cpu';
    marca.disabled = config.mode !== 'cpu';
  };
  const modo = grupo(
    'Modo',
    'quinto-modo',
    [
      { valor: 'cpu', texto: 'Contra la CPU' },
      { valor: 'local', texto: 'Dos jugadores' },
    ],
    config.mode,
    (v) => {
      config.mode = v;
      soloCpu();
    }
  );
  const tamano = grupo(
    'Tamaño del tablero',
    'quinto-tamano',
    [
      { valor: 12, texto: '12×12' },
      { valor: 15, texto: '15×15' },
      { valor: 19, texto: '19×19' },
    ],
    config.boardSize,
    (v) => {
      config.boardSize = v;
    }
  );
  soloCpu();

  const estadisticas = bloqueEstadisticas();

  const acciones = document.createElement('div');
  acciones.style.margin = '1rem 0';
  const empezar = document.createElement('button');
  empezar.type = 'button';
  empezar.textContent = 'Empezar';
  empezar.style.margin = '0 0.3rem';
  empezar.addEventListener('click', () => {
    guardarConfig(config);
    alEmpezar({ ...config });
  });
  const volver = document.createElement('button');
  volver.type = 'button';
  volver.textContent = 'Volver a la Sala';
  volver.style.margin = '0 0.3rem';
  volver.addEventListener('click', () => {
    location.hash = '';
  });
  acciones.append(empezar, volver);

  raiz.append(titulo, modo, dificultad, tamano, marca, estadisticas, acciones);
}

/** Estadísticas guardadas (victorias de X y O, empates, racha) con botón para reiniciarlas. */
function bloqueEstadisticas(): HTMLFieldSetElement {
  const fs = document.createElement('fieldset');
  fs.style.border = '1px solid #444';
  fs.style.borderRadius = '8px';
  fs.style.margin = '0.6rem auto';
  fs.style.maxWidth = '360px';
  const lg = document.createElement('legend');
  lg.textContent = 'Estadísticas';
  const lista = document.createElement('dl');
  lista.style.display = 'grid';
  lista.style.gridTemplateColumns = 'auto auto';
  lista.style.justifyContent = 'center';
  lista.style.gap = '0.2rem 1rem';
  lista.style.margin = '0.3rem 0 0.6rem';
  const reiniciar = document.createElement('button');
  reiniciar.type = 'button';
  reiniciar.textContent = 'Reiniciar estadísticas';
  reiniciar.addEventListener('click', () => mostrar(reiniciarStats()));
  fs.append(lg, lista, reiniciar);

  function mostrar(stats: ScoreStats): void {
    const filas: Array<[string, string]> = [
      ['Victorias de X', String(stats.xWins)],
      ['Victorias de O', String(stats.oWins)],
      ['Empates', String(stats.draws)],
      ['Racha actual', textoRacha(stats)],
    ];
    lista.replaceChildren(
      ...filas.flatMap(([nombre, valor]) => {
        const dt = document.createElement('dt');
        dt.textContent = nombre;
        dt.style.textAlign = 'left';
        const dd = document.createElement('dd');
        dd.textContent = valor;
        dd.style.margin = '0';
        dd.style.textAlign = 'right';
        dd.style.fontVariantNumeric = 'tabular-nums';
        return [dt, dd];
      })
    );
  }

  mostrar(cargarStats());
  return fs;
}
