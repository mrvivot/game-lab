import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { CellValue, Coord, Player, ThreatInfo, WinResult } from '../game/types';
import { MarkSvg } from './MarkSvg';

interface BoardProps {
  board: CellValue[][];
  currentPlayer: Player;
  canInteract: boolean;
  lastMove: Coord | null;
  moveSequenceKey: number;
  winResult: WinResult | null;
  threats: ThreatInfo[];
  hintCell: Coord | null;
  focusedMove: Coord | null;
  onPlace: (row: number, col: number) => void;
  zoomCommand?: { id: number; action: 'in' | 'out' | 'reset' } | null;
}

const MIN_ZOOM = 0.72;
const MAX_ZOOM = 2.4;

function getHoshiPoints(size: number): Set<string> {
  const pts = new Set<string>();
  const center = Math.floor(size / 2);
  pts.add(`${center},${center}`);
  if (size === 15) {
    [3, 11].forEach((r) => [3, 11].forEach((c) => pts.add(`${r},${c}`)));
  } else if (size === 19) {
    [3, 9, 15].forEach((r) => [3, 9, 15].forEach((c) => pts.add(`${r},${c}`)));
  } else if (size === 12) {
    [3, 8].forEach((r) => [3, 8].forEach((c) => pts.add(`${r},${c}`)));
  }
  return pts;
}

export function Board({
  board,
  currentPlayer,
  canInteract,
  lastMove,
  moveSequenceKey,
  winResult,
  threats,
  hintCell,
  focusedMove,
  onPlace,
  zoomCommand,
}: BoardProps) {
  const size = board.length;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cellSize, setCellSize] = useState(38);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, moved: false });

  // Recalcular tamaño base de celda para que el tablero llene con armonía el viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const coordMargin = 34;
      const available = Math.min(rect.width - coordMargin - 24, rect.height - coordMargin - 24);
      const computed = Math.floor(available / size);
      // Tamaño mínimo cómodo para clic/tacto; si el móvil es muy angosto, permite hacer pan/zoom
      const minCell = size >= 19 ? 24 : 28;
      const maxCell = size <= 12 ? 48 : size === 15 ? 44 : 36;
      setCellSize(Math.max(minCell, Math.min(maxCell, computed)));
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size]);

  // Resetear vista al cambiar el tamaño del tablero
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [size]);

  const applyZoom = useCallback((nextZoom: number) => {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    if (clamped <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  // Comandos externos de atajo de teclado
  useEffect(() => {
    if (!zoomCommand) return;
    if (zoomCommand.action === 'in') applyZoom(zoom + 0.25);
    else if (zoomCommand.action === 'out') applyZoom(zoom - 0.25);
    else {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomCommand?.id]);

  // Manejar rueda del ratón para zoom suave
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || zoom > 1.01) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.14 : -0.14;
      applyZoom(zoom + delta);
    }
  };

  // Drag-to-pan con umbral para no bloquear clics rápidos
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (!dragRef.current.moved && Math.hypot(dx, dy) > 7) {
      dragRef.current.moved = true;
      setIsDragging(true);
    }
    if (dragRef.current.moved) {
      const limit = Math.max(180, cellSize * size * 0.45 * zoom);
      setPan({
        x: Math.max(-limit, Math.min(limit, dragRef.current.originX + dx)),
        y: Math.max(-limit, Math.min(limit, dragRef.current.originY + dy)),
      });
    }
  };

  const endDrag = () => {
    dragRef.current.active = false;
    // Pequeño retraso para que el onClick del botón ignore el evento si hubo arrastre
    window.setTimeout(() => {
      dragRef.current.moved = false;
      setIsDragging(false);
    }, 0);
  };

  const handleCellClick = (row: number, col: number) => {
    if (dragRef.current.moved || !canInteract) return;
    onPlace(row, col);
  };

  const hoshiPoints = useMemo(() => getHoshiPoints(size), [size]);

  const winCellSet = useMemo(() => {
    const s = new Set<string>();
    winResult?.line.forEach((pt) => s.add(`${pt.row},${pt.col}`));
    return s;
  }, [winResult]);

  const threatCellSet = useMemo(() => {
    const s = new Set<string>();
    threats.forEach((t) => t.cells.forEach((pt) => s.add(`${pt.row},${pt.col}`)));
    return s;
  }, [threats]);

  const gridPx = cellSize * size;
  const colLabels = useMemo(
    () => Array.from({ length: size }, (_, i) => String.fromCharCode(65 + i)),
    [size]
  );

  // Coordenadas del trazo ganador SVG
  const winLineCoords = useMemo(() => {
    if (!winResult || winResult.line.length < 2) return null;
    const first = winResult.line[0];
    const last = winResult.line[winResult.line.length - 1];
    return {
      x1: (first.col + 0.5) * cellSize,
      y1: (first.row + 0.5) * cellSize,
      x2: (last.col + 0.5) * cellSize,
      y2: (last.row + 0.5) * cellSize,
    };
  }, [winResult, cellSize]);

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
      className={`relative flex h-full w-full items-center justify-center overflow-hidden select-none rounded-2xl bg-[#ECEEF2] dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800/90 ${
        isDragging ? 'cursor-grabbing' : 'cursor-default'
      }`}
    >
      {/* Lienzo transformable con GPU */}
      <div
        className="relative flex flex-col items-center justify-center will-change-transform"
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Cabecera de columnas (A..O) */}
        <div className="flex items-center" style={{ paddingLeft: 26, marginBottom: 6 }}>
          {colLabels.map((letter) => (
            <div
              key={letter}
              style={{ width: cellSize }}
              className="text-center font-mono text-[10px] font-medium tracking-wider text-slate-400 dark:text-slate-500"
            >
              {letter}
            </div>
          ))}
        </div>

        <div className="flex items-stretch">
          {/* Etiquetas de filas (1..15) */}
          <div className="flex flex-col justify-around pr-1.5" style={{ width: 26 }}>
            {Array.from({ length: size }, (_, r) => (
              <div
                key={r}
                style={{ height: cellSize }}
                className="flex items-center justify-end font-mono text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500"
              >
                {r + 1}
              </div>
            ))}
          </div>

          {/* Superficie del tablero gigante */}
          <div
            className="relative rounded-xl bg-white dark:bg-[#161F30] shadow-[0_14px_40px_-16px_rgba(15,23,42,0.16)] dark:shadow-[0_18px_46px_-18px_rgba(0,0,0,0.65)] ring-1 ring-slate-200 dark:ring-slate-700/80 overflow-hidden"
            style={{ width: gridPx, height: gridPx }}
          >
            {/* Rejilla de celdas */}
            <div
              className="grid h-full w-full"
              style={{
                gridTemplateColumns: `repeat(${size}, ${cellSize}px)`,
                gridTemplateRows: `repeat(${size}, ${cellSize}px)`,
              }}
            >
              {board.map((rowArr, r) =>
                rowArr.map((cell, c) => {
                  const key = `${r},${c}`;
                  const isLast = lastMove?.row === r && lastMove?.col === c;
                  const isWin = winCellSet.has(key);
                  const isThreat = !winResult && threatCellSet.has(key);
                  const isHint = hintCell?.row === r && hintCell?.col === c && cell === null;
                  const isFocused = focusedMove?.row === r && focusedMove?.col === c;
                  const isHoshi = hoshiPoints.has(key);

                  const borderRight = c < size - 1 ? 'border-r border-slate-200/85 dark:border-slate-700/65' : '';
                  const borderBottom = r < size - 1 ? 'border-b border-slate-200/85 dark:border-slate-700/65' : '';

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!canInteract || cell !== null}
                      onClick={() => handleCellClick(r, c)}
                      aria-label={`Casilla ${colLabels[c]}${r + 1}${cell ? `, ocupada por ${cell}` : ', vacía'}`}
                      className={`group relative flex items-center justify-center focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 transition-colors duration-150 ${borderRight} ${borderBottom} ${
                        cell === null && canInteract
                          ? 'hover:bg-slate-100/90 dark:hover:bg-slate-800/75 cursor-pointer'
                          : ''
                      } ${
                        isWin
                          ? winResult?.winner === 'X'
                            ? 'bg-blue-500/12 dark:bg-blue-500/20'
                            : 'bg-rose-500/12 dark:bg-rose-500/20'
                          : isThreat
                          ? 'bg-amber-400/14 dark:bg-amber-500/14'
                          : isLast
                          ? 'bg-slate-100/85 dark:bg-slate-800/80'
                          : isFocused
                          ? 'bg-blue-500/10 dark:bg-blue-400/15'
                          : ''
                      }`}
                    >
                      {/* Punto guía Hoshi en casilla vacía */}
                      {cell === null && isHoshi && !isHint && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600 transition-transform duration-150 group-hover:scale-0"
                        />
                      )}

                      {/* Onda expansiva de la última jugada */}
                      {isLast && cell && (
                        <span
                          key={`ripple-${moveSequenceKey}-${r}-${c}`}
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-0 rounded-full border-2 anim-ripple ${
                            cell === 'X'
                              ? 'border-blue-500/70 dark:border-blue-400/80'
                              : 'border-rose-500/70 dark:border-rose-400/80'
                          }`}
                        />
                      )}

                      {/* Marca sutil de última jugada */}
                      {isLast && cell && !isWin && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-[3px] rounded-md ring-1.5 ${
                            cell === 'X'
                              ? 'ring-blue-500/50 dark:ring-blue-400/55'
                              : 'ring-rose-500/50 dark:ring-rose-400/55'
                          }`}
                        />
                      )}

                      {/* Indicador de pista sugerida */}
                      {isHint && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-[14%] rounded-full border-2 border-dashed border-amber-500 dark:border-amber-400 anim-hint-ring"
                        />
                      )}

                      {/* Ficha colocada */}
                      {cell ? (
                        <div
                          className={`flex h-full w-full items-center justify-center ${
                            isWin ? 'anim-win-cell' : isLast ? 'anim-mark-pop' : ''
                          }`}
                        >
                          <MarkSvg
                            player={cell}
                            animate={isLast}
                            strokeWidth={size >= 19 ? 11 : 10}
                            className="h-[72%] w-[72%]"
                          />
                        </div>
                      ) : (
                        canInteract && (
                          <div className="pointer-events-none flex h-full w-full items-center justify-center opacity-0 transition-opacity duration-100 group-hover:opacity-100">
                            <MarkSvg
                              player={currentPlayer}
                              ghost
                              strokeWidth={size >= 19 ? 10 : 9}
                              className="h-[68%] w-[68%]"
                            />
                          </div>
                        )
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Línea ganadora animada sobre las 5 fichas */}
            {winResult && winLineCoords && (
              <svg
                className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                viewBox={`0 0 ${gridPx} ${gridPx}`}
                aria-hidden="true"
              >
                <line
                  x1={winLineCoords.x1}
                  y1={winLineCoords.y1}
                  x2={winLineCoords.x2}
                  y2={winLineCoords.y2}
                  stroke={winResult.winner === 'X' ? '#2563EB' : '#E11D48'}
                  strokeWidth={Math.max(8, cellSize * 0.24)}
                  strokeLinecap="round"
                  opacity="0.22"
                  pathLength={1}
                  className="anim-win-line"
                />
                <line
                  x1={winLineCoords.x1}
                  y1={winLineCoords.y1}
                  x2={winLineCoords.x2}
                  y2={winLineCoords.y2}
                  stroke={winResult.winner === 'X' ? '#2563EB' : '#E11D48'}
                  strokeWidth={Math.max(4.5, cellSize * 0.13)}
                  strokeLinecap="round"
                  pathLength={1}
                  className="anim-win-line"
                />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Controles discretos de zoom en esquina inferior derecha */}
      <div
        className="absolute right-3 bottom-3 z-20 flex items-center gap-1 rounded-xl bg-white/92 dark:bg-[#1E293B]/92 p-1 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700/80 backdrop-blur-sm"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => applyZoom(zoom - 0.25)}
          disabled={zoom <= MIN_ZOOM}
          title="Alejar (−)"
          aria-label="Alejar tablero"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="min-w-[42px] text-center font-mono text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-300">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => applyZoom(zoom + 0.25)}
          disabled={zoom >= MAX_ZOOM}
          title="Acercar (+)"
          aria-label="Acercar tablero"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            title="Ajustar vista"
            aria-label="Ajustar vista"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
