import { ArrowRight, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { FutbolStats } from '../futbol/types';
import { ScoreStats } from '../game/types';
import { PongStats } from '../pong/types';
import { SnakeStats } from '../viborita/types';

export type GameId = 'quinto' | 'viborita' | 'pong' | 'futbol';

interface HubScreenProps {
  darkMode: boolean;
  muted: boolean;
  quintoStats: ScoreStats;
  snakeStats: SnakeStats;
  pongStats: PongStats;
  futbolStats: FutbolStats;
  onSelectGame: (id: GameId) => void;
  onToggleDark: () => void;
  onToggleMute: () => void;
}

function QuintoArtwork() {
  const cells: Array<{ r: number; c: number; p: 'X' | 'O'; win?: boolean }> = [
    { r: 1, c: 2, p: 'O' },
    { r: 1, c: 3, p: 'O' },
    { r: 2, c: 1, p: 'X', win: true },
    { r: 2, c: 2, p: 'X', win: true },
    { r: 2, c: 3, p: 'X', win: true },
    { r: 2, c: 4, p: 'X', win: true },
    { r: 2, c: 5, p: 'X', win: true },
    { r: 3, c: 2, p: 'O' },
    { r: 3, c: 4, p: 'O' },
    { r: 0, c: 4, p: 'O' },
    { r: 3, c: 1, p: 'X' },
  ];

  return (
    <div className="relative flex h-52 w-full items-center justify-center overflow-hidden rounded-xl bg-[#EEF2F7] dark:bg-[#0D1422] p-4">
      <div className="relative h-full w-full max-w-[300px] overflow-hidden rounded-xl bg-white dark:bg-[#151F30] shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700/70 transition-transform duration-300 group-hover:scale-[1.03]">
        <svg viewBox="0 0 280 160" className="h-full w-full" aria-hidden="true">
          {/* Líneas de grilla */}
          {[40, 80, 120, 160, 200, 240].map((x) => (
            <line
              key={`v-${x}`}
              x1={x}
              y1="0"
              x2={x}
              y2="160"
              stroke="currentColor"
              className="text-slate-200/90 dark:text-slate-700/70"
              strokeWidth="1"
            />
          ))}
          {[40, 80, 120].map((y) => (
            <line
              key={`h-${y}`}
              x1="0"
              y1={y}
              x2="280"
              y2={y}
              stroke="currentColor"
              className="text-slate-200/90 dark:text-slate-700/70"
              strokeWidth="1"
            />
          ))}

          {/* Resaltado de fila ganadora */}
          <rect
            x="40"
            y="80"
            width="200"
            height="40"
            className="fill-blue-500/10 dark:fill-blue-500/18"
          />

          {/* Fichas */}
          {cells.map((cell, idx) => {
            const cx = cell.c * 40 + 20;
            const cy = cell.r * 40 + 20;
            if (cell.p === 'X') {
              return (
                <g key={idx} className="text-[#2563EB] dark:text-[#60A5FA]">
                  <line
                    x1={cx - 9}
                    y1={cy - 9}
                    x2={cx + 9}
                    y2={cy + 9}
                    stroke="currentColor"
                    strokeWidth="3.8"
                    strokeLinecap="round"
                  />
                  <line
                    x1={cx + 9}
                    y1={cy - 9}
                    x2={cx - 9}
                    y2={cy + 9}
                    stroke="currentColor"
                    strokeWidth="3.8"
                    strokeLinecap="round"
                  />
                </g>
              );
            }
            return (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r="9.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.8"
                className="text-[#E11D48] dark:text-[#FB7185]"
              />
            );
          })}

          {/* Línea ganadora */}
          <line
            x1="54"
            y1="100"
            x2="226"
            y2="100"
            stroke="#2563EB"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.18"
          />
          <line
            x1="54"
            y1="100"
            x2="226"
            y2="100"
            stroke="#2563EB"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="transition-all duration-300 group-hover:opacity-100"
          />
        </svg>
      </div>
    </div>
  );
}

function ViboritaArtwork() {
  return (
    <div className="relative flex h-52 w-full items-center justify-center overflow-hidden rounded-xl bg-[#ECF3EE] dark:bg-[#0D1A15] p-4">
      <div className="relative h-full w-full max-w-[300px] overflow-hidden rounded-xl bg-[#F8FCF9] dark:bg-[#10211A] shadow-sm ring-1 ring-emerald-200/80 dark:ring-emerald-900/60 transition-transform duration-300 group-hover:scale-[1.03]">
        <svg viewBox="0 0 280 160" className="h-full w-full" aria-hidden="true">
          {/* Cuadrícula sutil estilo clásico modernizado */}
          {Array.from({ length: 13 }, (_, i) => (
            <line
              key={`gv-${i}`}
              x1={(i + 1) * 20}
              y1="0"
              x2={(i + 1) * 20}
              y2="160"
              stroke="currentColor"
              className="text-emerald-900/[0.05] dark:text-emerald-300/[0.06]"
              strokeWidth="1"
            />
          ))}
          {Array.from({ length: 7 }, (_, i) => (
            <line
              key={`gh-${i}`}
              x1="0"
              y1={(i + 1) * 20}
              x2="280"
              y2={(i + 1) * 20}
              stroke="currentColor"
              className="text-emerald-900/[0.05] dark:text-emerald-300/[0.06]"
              strokeWidth="1"
            />
          ))}

          {/* Sombra sutil del cuerpo */}
          <path
            d="M 48 114 L 110 114 L 110 56 L 178 56"
            fill="none"
            stroke="#064E3B"
            strokeWidth="20"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.14"
            transform="translate(0, 4)"
          />

          {/* Cuerpo de la viborita */}
          <path
            d="M 48 110 L 110 110 L 110 52 L 178 52"
            fill="none"
            stroke="#10B981"
            strokeWidth="18"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Brillo interior */}
          <path
            d="M 48 110 L 110 110 L 110 52 L 178 52"
            fill="none"
            stroke="#34D399"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.65"
          />

          {/* Cabeza */}
          <circle cx="182" cy="52" r="10.5" fill="#059669" />
          <circle cx="185" cy="48" r="2.6" fill="#FFFFFF" />
          <circle cx="186" cy="48" r="1.3" fill="#0F172A" />
          <circle cx="185" cy="56" r="2.6" fill="#FFFFFF" />
          <circle cx="186" cy="56" r="1.3" fill="#0F172A" />

          {/* Manzana roja brillante */}
          <g transform="translate(226, 52)">
            <circle cx="0" cy="0" r="16" fill="#F43F5E" opacity="0.15" />
            <circle cx="0" cy="1" r="9.5" fill="#E11D48" />
            <circle cx="-3" cy="-2" r="2.4" fill="#FDA4AF" opacity="0.85" />
            <path d="M 0 -8 Q 2 -14 7 -13" fill="none" stroke="#16A34A" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="4.5" cy="-12" rx="4" ry="2.2" fill="#22C55E" transform="rotate(-25 4.5 -12)" />
          </g>

          {/* Destello de comida cerca */}
          <circle cx="226" cy="112" r="5" fill="#F59E0B" opacity="0.85" />
          <circle cx="226" cy="112" r="10" fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.55" />
        </svg>
      </div>
    </div>
  );
}

function PongArtwork() {
  return (
    <div className="relative flex h-52 w-full items-center justify-center overflow-hidden rounded-xl bg-[#E7F0F5] dark:bg-[#0A1820] p-4">
      <div className="relative h-full w-full max-w-[300px] overflow-hidden rounded-xl bg-[#F0F7FA] dark:bg-[#0E202A] shadow-sm ring-1 ring-sky-200/80 dark:ring-sky-900/60 transition-transform duration-300 group-hover:scale-[1.03]">
        <svg viewBox="0 0 280 160" className="h-full w-full" aria-hidden="true">
          {/* Línea central y círculo */}
          <line
            x1="0"
            y1="80"
            x2="280"
            y2="80"
            stroke="currentColor"
            className="text-sky-900/[0.08] dark:text-sky-200/[0.09]"
            strokeWidth="1.5"
          />
          <circle
            cx="140"
            cy="80"
            r="26"
            fill="none"
            stroke="currentColor"
            className="text-sky-500/20 dark:text-sky-400/20"
            strokeWidth="1.5"
          />
          <line
            x1="140"
            y1="10"
            x2="140"
            y2="150"
            stroke="currentColor"
            className="text-sky-900/20 dark:text-sky-100/25"
            strokeWidth="2.5"
            strokeDasharray="6 7"
          />

          {/* Estela curva de la pelota */}
          <path
            d="M 48 106 Q 112 78 182 54"
            fill="none"
            stroke="#F97316"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.16"
          />
          <path
            d="M 92 88 Q 134 70 182 54"
            fill="none"
            stroke="#F97316"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.32"
          />

          {/* Paleta izquierda */}
          <rect x="26" y="74" width="10" height="46" rx="5" fill="#0284C7" />
          {/* Paleta derecha */}
          <rect x="244" y="34" width="10" height="46" rx="5" fill="#E11D48" />

          {/* Pelota */}
          <circle cx="186" cy="53" r="13" fill="#F97316" opacity="0.18" />
          <circle cx="186" cy="53" r="7.5" fill="#F97316" />
          <circle cx="183.5" cy="50.5" r="2.2" fill="#FFF7ED" opacity="0.9" />

          {/* Anillo de impacto en paleta */}
          <circle cx="38" cy="108" r="11" fill="none" stroke="#38BDF8" strokeWidth="1.8" opacity="0.55" />
        </svg>
      </div>
    </div>
  );
}

function FutbolArtwork() {
  return (
    <div className="relative flex h-52 w-full items-center justify-center overflow-hidden rounded-xl bg-[#E6F2EA] dark:bg-[#0B1C14] p-4">
      <div className="relative h-full w-full max-w-[300px] overflow-hidden rounded-xl bg-[#1E824A] shadow-sm ring-1 ring-emerald-700/30 transition-transform duration-300 group-hover:scale-[1.03]">
        <svg viewBox="0 0 280 160" className="h-full w-full" aria-hidden="true">
          {/* Franjas de césped */}
          {[0, 56, 112, 168, 224].map((x) => (
            <rect key={x} x={x} y="0" width="28" height="160" fill="#228D51" opacity="0.55" />
          ))}

          {/* Líneas de cancha */}
          <rect x="12" y="12" width="256" height="136" fill="none" stroke="rgba(255,255,255,0.82)" strokeWidth="2" />
          <line x1="140" y1="12" x2="140" y2="148" stroke="rgba(255,255,255,0.82)" strokeWidth="2" />
          <circle cx="140" cy="80" r="24" fill="none" stroke="rgba(255,255,255,0.82)" strokeWidth="2" />
          <circle cx="140" cy="80" r="2.5" fill="#FFFFFF" />
          <rect x="12" y="42" width="44" height="76" fill="none" stroke="rgba(255,255,255,0.82)" strokeWidth="2" />
          <rect x="224" y="42" width="44" height="76" fill="none" stroke="rgba(255,255,255,0.82)" strokeWidth="2" />

          {/* Línea de pase */}
          <path
            d="M 96 64 Q 140 52 182 78"
            fill="none"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="2"
            strokeDasharray="4 4"
          />

          {/* Equipo Azul */}
          <circle cx="34" cy="80" r="7.5" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="96" cy="64" r="7.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="88" cy="112" r="7.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="164" cy="48" r="7.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="182" cy="78" r="8" fill="#2563EB" stroke="#FACC15" strokeWidth="2.4" />

          {/* Equipo Rojo */}
          <circle cx="246" cy="80" r="7.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="196" cy="54" r="7.5" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="198" cy="108" r="7.5" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="122" cy="96" r="7.5" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.8" />

          {/* Balón */}
          <circle cx="195" cy="80" r="4.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.2" />
          <circle cx="195" cy="80" r="1.8" fill="#0F172A" />
        </svg>
      </div>
    </div>
  );
}

export function HubScreen({
  darkMode,
  muted,
  quintoStats,
  snakeStats,
  pongStats,
  futbolStats,
  onSelectGame,
  onToggleDark,
  onToggleMute,
}: HubScreenProps) {
  const quintoTotal = quintoStats.xWins + quintoStats.oWins + quintoStats.draws;

  return (
    <div className="flex min-h-full flex-col bg-[#F4F5F7] dark:bg-[#0B0F17] transition-colors duration-200">
      {/* Cabecera de la plataforma */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-8 border-b border-slate-200/80 dark:border-slate-800/80 px-6 py-5">
        <span
          style={{ fontFamily: 'var(--font-display)' }}
          className="text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          Sala
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Catálogo de juegos */}
      <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col justify-center px-6 py-10">
        <div className="mb-9 max-w-xl space-y-3">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Colección arcade · 4 juegos disponibles
          </p>
          <h1
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl"
          >
            Elige tu próxima partida
          </h1>
          <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
            Clásicos rápidos con controles precisos, animaciones fluidas y récords guardados en este dispositivo.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Quinto */}
          <button
            type="button"
            onClick={() => onSelectGame('quinto')}
            className="group flex flex-col rounded-2xl bg-white dark:bg-[#131B2A] p-5 text-left shadow-[0_14px_38px_-20px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.65)] ring-1 ring-slate-200/85 dark:ring-slate-800 hover:ring-blue-400/70 dark:hover:ring-blue-500/60 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <QuintoArtwork />

            <div className="mt-5 flex flex-1 flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Estrategia</span>
                  <span aria-hidden="true">·</span>
                  <span>1–2 jugadores</span>
                </div>
                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  Quinto
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Ta te ti en tablero gigante de 12×12, 15×15 o 19×19. Conecta cinco fichas en línea contra la CPU o con un amigo.
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {quintoTotal > 0 ? `${quintoTotal} ${quintoTotal === 1 ? 'partida' : 'partidas'} jugadas` : 'Sin partidas aún'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                  <span>Jugar</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>

          {/* Card 2: Viborita */}
          <button
            type="button"
            onClick={() => onSelectGame('viborita')}
            className="group flex flex-col rounded-2xl bg-white dark:bg-[#131B2A] p-5 text-left shadow-[0_14px_38px_-20px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.65)] ring-1 ring-slate-200/85 dark:ring-slate-800 hover:ring-emerald-400/70 dark:hover:ring-emerald-500/60 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <ViboritaArtwork />

            <div className="mt-5 flex flex-1 flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Arcade clásico</span>
                  <span aria-hidden="true">·</span>
                  <span>1 jugador</span>
                </div>
                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  Viborita
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Inspirado en el clásico del Nokia 1100. Come manzanas, suma combos, haz crecer tu cola y evita morderte.
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {snakeStats.bestScore > 0 ? `Récord: ${snakeStats.bestScore} pts` : 'Sin récord aún'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  <span>Jugar</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>

          {/* Card 3: Pong */}
          <button
            type="button"
            onClick={() => onSelectGame('pong')}
            className="group flex flex-col rounded-2xl bg-white dark:bg-[#131B2A] p-5 text-left shadow-[0_14px_38px_-20px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.65)] ring-1 ring-slate-200/85 dark:ring-slate-800 hover:ring-sky-400/70 dark:hover:ring-sky-500/60 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            <PongArtwork />

            <div className="mt-5 flex flex-1 flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Tenis de mesa</span>
                  <span aria-hidden="true">·</span>
                  <span>1–2 jugadores</span>
                </div>
                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  Pong
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Duelo rápido con efectos, remates y estela luminosa. Juega contra la CPU o frente a otro jugador en el mismo dispositivo.
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {pongStats.bestRally > 0 ? `Racha máx: ${pongStats.bestRally} golpes` : 'Sin partidos aún'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                  <span>Jugar</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>

          {/* Card 4: Fútbol 5 */}
          <button
            type="button"
            onClick={() => onSelectGame('futbol')}
            className="group flex flex-col rounded-2xl bg-white dark:bg-[#131B2A] p-5 text-left shadow-[0_14px_38px_-20px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.65)] ring-1 ring-slate-200/85 dark:ring-slate-800 hover:ring-emerald-400/70 dark:hover:ring-emerald-500/60 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <FutbolArtwork />

            <div className="mt-5 flex flex-1 flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Deportes</span>
                  <span aria-hidden="true">·</span>
                  <span>5 vs 5</span>
                </div>
                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  Fútbol 5
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Vista cenital horizontal con 3 botones: pase corto, pase largo y remate en ataque; quitar, barrer y cambiar en defensa.
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {futbolStats.matchesPlayed > 0
                    ? `${futbolStats.wins}G · ${futbolStats.goalsScored} goles`
                    : 'Sin partidos aún'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  <span>Jugar</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>
        </div>
      </main>
    </div>
  );
}
