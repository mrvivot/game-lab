import { useEffect, useState } from 'react';
import { Bot, ChevronLeft, Play, Users, RotateCcw, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { BoardSize, Difficulty, GameConfig, GameMode, Player, ScoreStats } from '../game/types';
import { MarkSvg } from './MarkSvg';

interface TitleScreenProps {
  config: GameConfig;
  stats: ScoreStats;
  darkMode: boolean;
  muted: boolean;
  onChangeConfig: (next: GameConfig) => void;
  onStart: () => void;
  onToggleDark: () => void;
  onToggleMute: () => void;
  onResetStats: () => void;
  onBackToHub?: () => void;
}

const PREVIEW_SIZE = 7;
const DEMO_SEQUENCE: Array<{ r: number; c: number; p: Player }> = [
  { r: 3, c: 3, p: 'X' },
  { r: 2, c: 4, p: 'O' },
  { r: 3, c: 2, p: 'X' },
  { r: 4, c: 3, p: 'O' },
  { r: 3, c: 4, p: 'X' },
  { r: 2, c: 2, p: 'O' },
  { r: 3, c: 1, p: 'X' },
  { r: 4, c: 2, p: 'O' },
  { r: 3, c: 5, p: 'X' },
];

export function TitleScreen({
  config,
  stats,
  darkMode,
  muted,
  onChangeConfig,
  onStart,
  onToggleDark,
  onToggleMute,
  onResetStats,
  onBackToHub,
}: TitleScreenProps) {
  const [step, setStep] = useState(5);

  useEffect(() => {
    const id = window.setInterval(() => {
      setStep((prev) => (prev >= DEMO_SEQUENCE.length + 2 ? 1 : prev + 1));
    }, 900);
    return () => window.clearInterval(id);
  }, []);

  const visibleMarks = DEMO_SEQUENCE.slice(0, Math.min(step, DEMO_SEQUENCE.length));
  const showWin = step >= DEMO_SEQUENCE.length;
  const totalGames = stats.xWins + stats.oWins + stats.draws;

  const setField = <K extends keyof GameConfig>(key: K, value: GameConfig[K]) => {
    onChangeConfig({ ...config, [key]: value });
  };

  return (
    <div className="flex min-h-full flex-col bg-[#F4F5F7] dark:bg-[#0B0F17] transition-colors duration-200">
      {/* Cabecera minimalista de 3 zonas */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-8 px-6 py-5">
        <div className="flex items-center gap-3 shrink-0">
          {onBackToHub && (
            <>
              <button
                type="button"
                onClick={onBackToHub}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Sala</span>
              </button>
              <span aria-hidden="true" className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
            </>
          )}
          <span
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Quinto
          </span>
        </div>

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

      {/* Contenido principal equilibrado */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 pb-12 pt-4">
        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Columna izquierda: Título y configuración */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Ta te ti estratégico · 5 en línea
              </p>
              <h1
                style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[54px] lg:leading-[1.06]"
              >
                Conecta cinco antes que tu rival
              </h1>
              <p className="max-w-md text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                Un tablero gigante donde cada jugada cuenta. Alterna ataques y bloqueos en horizontal, vertical o diagonal.
              </p>
            </div>

            {/* Panel de configuración limpio */}
            <div className="space-y-5 rounded-2xl bg-white dark:bg-[#131B2A] p-6 shadow-[0_14px_38px_-18px_rgba(15,23,42,0.12)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.6)] ring-1 ring-slate-200/80 dark:ring-slate-800">
              {/* Modo de juego */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Modo de juego
                </label>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#0D1422] p-1">
                  {(
                    [
                      { value: 'cpu', label: 'Vs. CPU', icon: Bot },
                      { value: 'local', label: '2 Jugadores', icon: Users },
                    ] as Array<{ value: GameMode; label: string; icon: typeof Bot }>
                  ).map(({ value, label, icon: Icon }) => {
                    const active = config.mode === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setField('mode', value)}
                        className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tamaño de tablero */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Tamaño del tablero
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#0D1422] p-1">
                  {([12, 15, 19] as BoardSize[]).map((sz) => {
                    const active = config.boardSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setField('boardSize', sz)}
                        className={`rounded-lg px-3 py-2 text-sm font-semibold tabular-nums whitespace-nowrap transition-all duration-150 cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {sz} × {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dificultad de la IA (solo en modo CPU) */}
              {config.mode === 'cpu' && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Nivel de la CPU
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#0D1422] p-1">
                    {(
                      [
                        { value: 'easy', label: 'Fácil' },
                        { value: 'medium', label: 'Medio' },
                        { value: 'hard', label: 'Difícil' },
                      ] as Array<{ value: Difficulty; label: string }>
                    ).map(({ value, label }) => {
                      const active = config.difficulty === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setField('difficulty', value)}
                          className={`rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Selector de ficha inicial cuando juegas vs CPU */}
              {config.mode === 'cpu' && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Tu ficha
                  </span>
                  <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-[#0D1422] p-1">
                    {(['X', 'O'] as Player[]).map((p) => {
                      const active = config.humanStartsAs === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setField('humanStartsAs', p)}
                          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          <MarkSvg player={p} className="h-3.5 w-3.5" strokeWidth={13} />
                          <span>{p === 'X' ? 'X (Abre)' : 'O (Segunda)'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onStart}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-6 py-3.5 text-[15px] font-semibold text-white shadow-sm hover:bg-slate-800 dark:hover:bg-blue-500 active:scale-[0.99] transition-all duration-150 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Empezar partida</span>
              </button>
            </div>

            {/* Marcador histórico discreto sin píldoras */}
            {totalGames > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 dark:border-slate-800 pt-4 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-3 tabular-nums">
                  <span>
                    X: <strong className="font-semibold text-slate-800 dark:text-slate-200">{stats.xWins}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    O: <strong className="font-semibold text-slate-800 dark:text-slate-200">{stats.oWins}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Empates: <strong className="font-semibold text-slate-800 dark:text-slate-200">{stats.draws}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onResetStats}
                  className="inline-flex items-center gap-1.5 font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reiniciar marcador</span>
                </button>
              </div>
            )}
          </div>

          {/* Columna derecha: Demostración animada viva del tablero 5 en raya */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative w-full max-w-[440px] aspect-square rounded-3xl bg-white dark:bg-[#131B2A] p-5 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.18)] dark:shadow-[0_28px_70px_-24px_rgba(0,0,0,0.7)] ring-1 ring-slate-200/90 dark:ring-slate-800">
              <div
                className="relative grid h-full w-full overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-700/70"
                style={{
                  gridTemplateColumns: `repeat(${PREVIEW_SIZE}, 1fr)`,
                  gridTemplateRows: `repeat(${PREVIEW_SIZE}, 1fr)`,
                }}
              >
                {Array.from({ length: PREVIEW_SIZE * PREVIEW_SIZE }, (_, idx) => {
                  const r = Math.floor(idx / PREVIEW_SIZE);
                  const c = idx % PREVIEW_SIZE;
                  const markIdx = visibleMarks.findIndex((m) => m.r === r && m.c === c);
                  const mark = markIdx >= 0 ? visibleMarks[markIdx] : null;
                  const isLatest = markIdx === visibleMarks.length - 1;
                  const isWinCell = showWin && mark?.p === 'X' && r === 3 && c >= 1 && c <= 5;

                  return (
                    <div
                      key={idx}
                      className={`relative flex items-center justify-center border-r border-b border-slate-200/75 dark:border-slate-700/60 transition-colors duration-200 ${
                        c === PREVIEW_SIZE - 1 ? 'border-r-0' : ''
                      } ${r === PREVIEW_SIZE - 1 ? 'border-b-0' : ''} ${
                        isWinCell ? 'bg-blue-500/12 dark:bg-blue-500/20' : ''
                      }`}
                    >
                      {mark && (
                        <div className={`flex h-full w-full items-center justify-center ${isLatest ? 'anim-mark-pop' : ''}`}>
                          <MarkSvg
                            player={mark.p}
                            animate={isLatest}
                            strokeWidth={10.5}
                            className="h-[68%] w-[68%]"
                          />
                        </div>
                      )}
                      {isLatest && mark && (
                        <span
                          key={`demo-ripple-${step}`}
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-0 rounded-full border-2 anim-ripple ${
                            mark.p === 'X' ? 'border-blue-500/60' : 'border-rose-500/60'
                          }`}
                        />
                      )}
                    </div>
                  );
                })}

                {showWin && (
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    viewBox="0 0 700 700"
                    aria-hidden="true"
                  >
                    <line
                      x1="150"
                      y1="350"
                      x2="550"
                      y2="350"
                      stroke="#2563EB"
                      strokeWidth="12"
                      strokeLinecap="round"
                      opacity="0.22"
                      pathLength={1}
                      className="anim-win-line"
                    />
                    <line
                      x1="150"
                      y1="350"
                      x2="550"
                      y2="350"
                      stroke="#2563EB"
                      strokeWidth="6"
                      strokeLinecap="round"
                      pathLength={1}
                      className="anim-win-line"
                    />
                  </svg>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
