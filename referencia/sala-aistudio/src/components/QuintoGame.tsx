import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  Lightbulb,
  Moon,
  RotateCcw,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  checkWinFromMove,
  cloneBoard,
  createEmptyBoard,
  detectThreats,
  isBoardFull,
  pickBestMove,
} from '../game/engine';
import {
  playDrawSound,
  playHintSound,
  playPlaceSound,
  playThreatSound,
  playUndoSound,
  playWinSound,
} from '../game/sound';
import {
  CellValue,
  Coord,
  formatDuration,
  GameConfig,
  GamePhase,
  MoveRecord,
  Player,
  ScoreStats,
  toCoordLabel,
  WinResult,
} from '../game/types';
import { Board } from './Board';
import { GameOverModal } from './GameOverModal';
import { MarkSvg } from './MarkSvg';
import { TitleScreen } from './TitleScreen';
import { VictoryConfetti } from './VictoryConfetti';

const STORAGE_CONFIG_KEY = 'quinto_config_v1';

const DEFAULT_CONFIG: GameConfig = {
  mode: 'cpu',
  difficulty: 'medium',
  boardSize: 15,
  humanStartsAs: 'X',
};

const DEFAULT_STATS: ScoreStats = {
  xWins: 0,
  oWins: 0,
  draws: 0,
  streak: 0,
  streakPlayer: null,
};

function readConfig(): GameConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

interface QuintoGameProps {
  darkMode: boolean;
  muted: boolean;
  stats: ScoreStats;
  onUpdateStats: (updater: (prev: ScoreStats) => ScoreStats) => void;
  onBackToHub: () => void;
  onToggleDark: () => void;
  onToggleMute: () => void;
}

export function QuintoGame({
  darkMode,
  muted,
  stats,
  onUpdateStats,
  onBackToHub,
  onToggleDark,
  onToggleMute,
}: QuintoGameProps) {
  const [config, setConfig] = useState<GameConfig>(() => readConfig());
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [board, setBoard] = useState<CellValue[][]>(() => createEmptyBoard(config.boardSize));
  const [currentPlayer, setCurrentPlayer] = useState<Player>('X');
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [moveSequenceKey, setMoveSequenceKey] = useState(0);
  const [winResult, setWinResult] = useState<WinResult | null>(null);
  const [isDraw, setIsDraw] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [hintCell, setHintCell] = useState<Coord | null>(null);
  const [focusedMove, setFocusedMove] = useState<Coord | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [zoomCommand, setZoomCommand] = useState<{ id: number; action: 'in' | 'out' | 'reset' } | null>(null);

  const aiTimerRef = useRef<number | null>(null);
  const prevThreatCountRef = useRef(0);
  const historyEndRef = useRef<HTMLDivElement | null>(null);

  const cpuPlayer: Player = config.humanStartsAs === 'X' ? 'O' : 'X';

  useEffect(() => {
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [moves.length]);

  const threats = useMemo(() => (winResult ? [] : detectThreats(board)), [board, winResult]);

  useEffect(() => {
    if (phase === 'PLAYING' && threats.length > prevThreatCountRef.current && threats.length > 0) {
      playThreatSound(muted);
    }
    prevThreatCountRef.current = threats.length;
  }, [threats.length, phase, muted]);

  const clearAiTimer = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    setAiThinking(false);
  }, []);

  const recordOutcome = useCallback(
    (winner: Player | null) => {
      onUpdateStats((prev) => {
        if (!winner) {
          return { ...prev, draws: prev.draws + 1, streak: 0, streakPlayer: null };
        }
        const nextStreak = prev.streakPlayer === winner ? prev.streak + 1 : 1;
        return {
          ...prev,
          xWins: winner === 'X' ? prev.xWins + 1 : prev.xWins,
          oWins: winner === 'O' ? prev.oWins + 1 : prev.oWins,
          streak: nextStreak,
          streakPlayer: winner,
        };
      });
    },
    [onUpdateStats]
  );

  const applyMove = useCallback(
    (row: number, col: number, player: Player) => {
      if (board[row]?.[col] !== null || phase !== 'PLAYING') return;

      const nextBoard = cloneBoard(board);
      nextBoard[row][col] = player;

      const newMove: MoveRecord = {
        index: moves.length + 1,
        player,
        row,
        col,
        label: toCoordLabel(row, col),
      };

      setBoard(nextBoard);
      setMoves((prev) => [...prev, newMove]);
      setMoveSequenceKey((k) => k + 1);
      setHintCell(null);
      setFocusedMove(null);

      const win = checkWinFromMove(nextBoard, row, col);
      if (win) {
        playPlaceSound(player, muted);
        window.setTimeout(() => playWinSound(muted), 110);
        setWinResult(win);
        setPhase('GAME_OVER');
        setAiThinking(false);
        recordOutcome(win.winner);
        window.setTimeout(() => setModalOpen(true), 680);
        return;
      }

      if (isBoardFull(nextBoard)) {
        playPlaceSound(player, muted);
        window.setTimeout(() => playDrawSound(muted), 120);
        setIsDraw(true);
        setPhase('GAME_OVER');
        setAiThinking(false);
        recordOutcome(null);
        window.setTimeout(() => setModalOpen(true), 520);
        return;
      }

      playPlaceSound(player, muted);
      setCurrentPlayer(player === 'X' ? 'O' : 'X');
    },
    [board, moves.length, phase, muted, recordOutcome]
  );

  const startGame = useCallback(
    (overrideConfig?: GameConfig) => {
      const cfg = overrideConfig ?? config;
      clearAiTimer();
      setBoard(createEmptyBoard(cfg.boardSize));
      setCurrentPlayer('X');
      setMoves([]);
      setMoveSequenceKey((k) => k + 1);
      setWinResult(null);
      setIsDraw(false);
      setModalOpen(false);
      setHintCell(null);
      setFocusedMove(null);
      setElapsedSeconds(0);
      prevThreatCountRef.current = 0;
      setPhase('PLAYING');
    },
    [clearAiTimer, config]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || config.mode !== 'cpu' || currentPlayer !== cpuPlayer) {
      return;
    }

    setAiThinking(true);
    const delay = moves.length === 0 ? 340 : 420 + Math.floor(Math.random() * 190);

    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      const move = pickBestMove(cloneBoard(board), cpuPlayer, config.difficulty);
      setAiThinking(false);
      applyMove(move.row, move.col, cpuPlayer);
    }, delay);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [phase, config.mode, config.difficulty, currentPlayer, cpuPlayer, board, moves.length, applyMove]);

  const handleCellPlace = useCallback(
    (row: number, col: number) => {
      if (phase !== 'PLAYING' || aiThinking) return;
      if (config.mode === 'cpu' && currentPlayer === cpuPlayer) return;
      applyMove(row, col, currentPlayer);
    },
    [phase, aiThinking, config.mode, currentPlayer, cpuPlayer, applyMove]
  );

  const handleUndo = useCallback(() => {
    if (phase !== 'PLAYING' || moves.length === 0) return;
    clearAiTimer();

    const stepsToUndo = config.mode === 'cpu' && moves.length >= 2 && currentPlayer === config.humanStartsAs ? 2 : 1;
    const targetMoves = moves.slice(0, Math.max(0, moves.length - stepsToUndo));

    const rebuilt = createEmptyBoard(config.boardSize);
    targetMoves.forEach((m) => {
      rebuilt[m.row][m.col] = m.player;
    });

    const nextPlayer: Player =
      targetMoves.length === 0
        ? 'X'
        : targetMoves[targetMoves.length - 1].player === 'X'
        ? 'O'
        : 'X';

    setBoard(rebuilt);
    setMoves(targetMoves);
    setCurrentPlayer(nextPlayer);
    setHintCell(null);
    setFocusedMove(null);
    setMoveSequenceKey((k) => k + 1);
    playUndoSound(muted);
  }, [phase, moves, config.mode, config.humanStartsAs, config.boardSize, currentPlayer, clearAiTimer, muted]);

  const handleHint = useCallback(() => {
    if (phase !== 'PLAYING' || aiThinking) return;
    if (config.mode === 'cpu' && currentPlayer === cpuPlayer) return;
    const suggestion = pickBestMove(cloneBoard(board), currentPlayer, 'hard');
    setHintCell(suggestion);
    playHintSound(muted);
  }, [phase, aiThinking, config.mode, currentPlayer, cpuPlayer, board, muted]);

  useEffect(() => {
    if (phase === 'TITLE_MENU') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
        handleUndo();
      } else if (key === 'h') {
        handleHint();
      } else if (key === 'r') {
        startGame();
      } else if (key === 'm') {
        onToggleMute();
      } else if (key === '+' || key === '=') {
        setZoomCommand({ id: Date.now(), action: 'in' });
      } else if (key === '-' || key === '_') {
        setZoomCommand({ id: Date.now(), action: 'out' });
      } else if (key === '0') {
        setZoomCommand({ id: Date.now(), action: 'reset' });
      } else if (key === 'escape' && modalOpen) {
        setModalOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleUndo, handleHint, startGame, onToggleMute, modalOpen]);

  const lastMove = moves.length > 0 ? moves[moves.length - 1] : null;
  const canHumanPlay =
    phase === 'PLAYING' && !aiThinking && (config.mode === 'local' || currentPlayer !== cpuPlayer);

  const playerLabel = (p: Player) => {
    if (config.mode === 'local') return `Jugador ${p}`;
    return p === config.humanStartsAs ? `Tú (${p})` : `CPU (${p})`;
  };

  if (phase === 'TITLE_MENU') {
    return (
      <TitleScreen
        config={config}
        stats={stats}
        darkMode={darkMode}
        muted={muted}
        onChangeConfig={setConfig}
        onStart={() => startGame()}
        onToggleDark={onToggleDark}
        onToggleMute={onToggleMute}
        onResetStats={() => onUpdateStats(() => DEFAULT_STATS)}
        onBackToHub={onBackToHub}
      />
    );
  }

  const difficultyText =
    config.difficulty === 'easy' ? 'Fácil' : config.difficulty === 'medium' ? 'Medio' : 'Difícil';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F4F5F7] dark:bg-[#0B0F17] transition-colors duration-200">
      <VictoryConfetti winner={winResult?.winner ?? null} active={phase === 'GAME_OVER' && Boolean(winResult)} />

      {/* Top Bar de 3 zonas */}
      <header className="flex shrink-0 items-center justify-between gap-8 border-b border-slate-200/85 dark:border-slate-800/90 bg-white/85 dark:bg-[#0F172A]/85 px-5 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              clearAiTimer();
              setModalOpen(false);
              onBackToHub();
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Sala</span>
          </button>
          <span aria-hidden="true" className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
          <button
            type="button"
            onClick={() => {
              clearAiTimer();
              setModalOpen(false);
              setPhase('TITLE_MENU');
            }}
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            Quinto
          </button>
        </div>

        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => {
              clearAiTimer();
              setModalOpen(false);
              setPhase('TITLE_MENU');
            }}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Configurar
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={phase !== 'PLAYING' || moves.length === 0}
            className="hover:text-slate-900 dark:hover:text-white disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Deshacer
          </button>
          <button
            type="button"
            onClick={handleHint}
            disabled={!canHumanPlay}
            className="hover:text-slate-900 dark:hover:text-white disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pista
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? 'Sin sonido' : 'Sonido'}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Modo claro' : 'Modo oscuro'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => startGame()}
            className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Nueva partida
          </button>
        </div>
      </header>

      {/* Mesa principal */}
      <main className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 p-3 sm:p-4 lg:flex-row lg:gap-5 lg:p-5">
        <section className="relative min-h-[380px] flex-1 min-w-0">
          <Board
            board={board}
            currentPlayer={currentPlayer}
            canInteract={canHumanPlay}
            lastMove={lastMove}
            moveSequenceKey={moveSequenceKey}
            winResult={winResult}
            threats={threats}
            hintCell={hintCell}
            focusedMove={focusedMove}
            onPlace={handleCellPlace}
            zoomCommand={zoomCommand}
          />
        </section>

        <aside className="flex w-full shrink-0 flex-col gap-4 rounded-2xl bg-white dark:bg-[#131B2A] p-5 shadow-[0_12px_32px_-18px_rgba(15,23,42,0.12)] dark:shadow-[0_16px_42px_-20px_rgba(0,0,0,0.65)] ring-1 ring-slate-200/85 dark:ring-slate-800 lg:w-[292px] lg:overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {config.boardSize} × {config.boardSize} · {config.mode === 'cpu' ? `CPU ${difficultyText}` : '2 jugadores'}
            </span>
            <span className="font-mono tabular-nums">{formatDuration(elapsedSeconds)}</span>
          </div>

          <div className="flex items-center justify-between border-t border-b border-slate-100 dark:border-slate-800 py-4">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors duration-200 ${
                  phase === 'GAME_OVER' && isDraw
                    ? 'bg-slate-100 dark:bg-slate-800'
                    : (winResult?.winner ?? currentPlayer) === 'X'
                    ? 'bg-blue-50 dark:bg-blue-500/15'
                    : 'bg-rose-50 dark:bg-rose-500/15'
                }`}
              >
                {phase === 'GAME_OVER' && isDraw ? (
                  <span className="text-lg font-bold text-slate-500">=</span>
                ) : (
                  <MarkSvg
                    player={winResult?.winner ?? currentPlayer}
                    strokeWidth={11}
                    className="h-7 w-7"
                  />
                )}
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {phase === 'GAME_OVER'
                    ? 'Resultado'
                    : aiThinking
                    ? 'Pensando jugada…'
                    : 'Turno actual'}
                </div>
                <div
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-lg font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  {phase === 'GAME_OVER'
                    ? isDraw
                      ? 'Empate'
                      : `Gana ${winResult?.winner}`
                    : playerLabel(currentPlayer)}
                </div>
              </div>
            </div>

            {phase === 'GAME_OVER' && !modalOpen && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Resumen
              </button>
            )}
          </div>

          {threats.length > 0 && phase === 'PLAYING' && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 ring-1 ring-amber-200/80 dark:ring-amber-500/25">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <span className="font-semibold">Amenaza de 4</span>
                <span className="text-amber-800/90 dark:text-amber-200/85">
                  {' '}
                  · {threats.some((t) => t.kind === 'open-four') ? 'Cuatro abierto en juego' : `Cuidado con ${threats[0].player}`}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-800 text-center">
            <div className="py-1">
              <div className="font-mono text-xl font-semibold tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                {stats.xWins}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Victorias X</div>
            </div>
            <div className="py-1">
              <div className="font-mono text-xl font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                {stats.draws}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Empates</div>
            </div>
            <div className="py-1">
              <div className="font-mono text-xl font-semibold tabular-nums text-[#E11D48] dark:text-[#FB7185]">
                {stats.oWins}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Victorias O</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={phase !== 'PLAYING' || moves.length === 0}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Deshacer</span>
            </button>
            <button
              type="button"
              onClick={handleHint}
              disabled={!canHumanPlay}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Pista</span>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:hidden">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Activar audio' : 'Silenciar'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearAiTimer();
                setModalOpen(false);
                setPhase('TITLE_MENU');
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Configurar</span>
            </button>
          </div>

          <div className="hidden min-h-0 flex-1 flex-col border-t border-slate-100 dark:border-slate-800 pt-3 lg:flex">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Movimientos</span>
              <span className="font-mono tabular-nums">{moves.length}</span>
            </div>

            {moves.length === 0 ? (
              <p className="py-4 text-xs text-slate-400 dark:text-slate-500">
                Haz clic en cualquier casilla para iniciar la partida.
              </p>
            ) : (
              <div className="thin-scroll flex-1 overflow-y-auto pr-1 space-y-1">
                {moves.map((m) => (
                  <button
                    key={m.index}
                    type="button"
                    onMouseEnter={() => setFocusedMove({ row: m.row, col: m.col })}
                    onMouseLeave={() => setFocusedMove(null)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                      m.index === moves.length
                        ? 'bg-slate-100 dark:bg-slate-800/90 font-semibold text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-6 text-left font-mono text-[11px] tabular-nums text-slate-400">
                        {m.index}.
                      </span>
                      <MarkSvg player={m.player} className="h-3.5 w-3.5" strokeWidth={12} />
                      <span>{m.player}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {m.label}
                    </span>
                  </button>
                ))}
                <div ref={historyEndRef} />
              </div>
            )}
          </div>

          <div className="hidden border-t border-slate-100 dark:border-slate-800 pt-2.5 text-[11px] text-slate-400 dark:text-slate-500 lg:flex lg:items-center lg:justify-between">
            <span>Z deshacer · H pista · R reiniciar</span>
            <span>Rueda: zoom</span>
          </div>
        </aside>
      </main>

      {phase === 'GAME_OVER' && modalOpen && (
        <GameOverModal
          winResult={winResult}
          isDraw={isDraw}
          mode={config.mode}
          humanStartsAs={config.humanStartsAs}
          movesCount={moves.length}
          elapsedSeconds={elapsedSeconds}
          stats={stats}
          onRematch={() => startGame()}
          onOpenMenu={() => {
            clearAiTimer();
            setModalOpen(false);
            setPhase('TITLE_MENU');
          }}
          onInspect={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
