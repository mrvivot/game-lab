import { Eye, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { formatDuration, GameMode, Player, ScoreStats, WinResult } from '../game/types';
import { MarkSvg } from './MarkSvg';

interface GameOverModalProps {
  winResult: WinResult | null;
  isDraw: boolean;
  mode: GameMode;
  humanStartsAs: Player;
  movesCount: number;
  elapsedSeconds: number;
  stats: ScoreStats;
  onRematch: () => void;
  onOpenMenu: () => void;
  onInspect: () => void;
}

export function GameOverModal({
  winResult,
  isDraw,
  mode,
  humanStartsAs,
  movesCount,
  elapsedSeconds,
  stats,
  onRematch,
  onOpenMenu,
  onInspect,
}: GameOverModalProps) {
  const winner = winResult?.winner ?? null;

  let title = 'Empate';
  let subtitle = 'El tablero se completó sin una línea de cinco.';

  if (winner) {
    if (mode === 'cpu') {
      const humanWon = winner === humanStartsAs;
      title = humanWon ? '¡Victoria!' : 'Gana la CPU';
      subtitle = humanWon
        ? `Conectaste 5 fichas ${winner} en línea antes que la CPU.`
        : `La CPU completó 5 fichas ${winner} consecutivas.`;
    } else {
      title = `¡Gana ${winner}!`;
      subtitle = `El jugador ${winner} alineó 5 fichas consecutivas.`;
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/25 dark:bg-black/45 p-4 backdrop-blur-[2px] anim-backdrop-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131B2A] p-7 shadow-2xl ring-1 ring-slate-200 dark:ring-slate-700/80 anim-modal-rise">
        <div className="flex flex-col items-center text-center">
          {/* Icono central */}
          <div
            className={`mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${
              isDraw
                ? 'bg-slate-100 dark:bg-slate-800'
                : winner === 'X'
                ? 'bg-blue-50 dark:bg-blue-500/15'
                : 'bg-rose-50 dark:bg-rose-500/15'
            }`}
          >
            {winner ? (
              <MarkSvg player={winner} animate strokeWidth={11} className="h-10 w-10" />
            ) : (
              <span
                style={{ fontFamily: 'var(--font-display)' }}
                className="text-2xl font-bold text-slate-600 dark:text-slate-300"
              >
                =
              </span>
            )}
          </div>

          <h2
            id="gameover-title"
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            {title}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{subtitle}</p>

          {/* Resumen de partida en cifras tabulares */}
          <div className="mt-6 grid w-full grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 rounded-xl bg-slate-50 dark:bg-[#0D1422] py-3.5 text-center">
            <div>
              <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                {movesCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Jugadas</div>
            </div>
            <div>
              <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatDuration(elapsedSeconds)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Tiempo</div>
            </div>
            <div>
              <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                {stats.xWins} – {stats.oWins}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Marcador</div>
            </div>
          </div>

          {/* Botones de acción */}
          <div className="mt-6 flex w-full flex-col gap-2.5">
            <button
              type="button"
              onClick={onRematch}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Revancha</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onInspect}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Ver tablero</span>
              </button>
              <button
                type="button"
                onClick={onOpenMenu}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Cambiar modo</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
