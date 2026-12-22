import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BASE_SPEED_MS,
  BonusApple,
  DIR_DELTA,
  Direction,
  GRID_COLS,
  GRID_ROWS,
  GridPoint,
  OPPOSITE_DIR,
  SnakeConfig,
  SnakePhase,
  SnakeSpeed,
  SnakeStats,
  WallMode,
} from './types';
import {
  playBonusSound,
  playCrashSound,
  playEatSound,
  playNewRecordSound,
} from './sound';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

interface FloatingScore {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

interface SnakeGameProps {
  darkMode: boolean;
  muted: boolean;
  stats: SnakeStats;
  onUpdateStats: (next: SnakeStats) => void;
  onBackToHub: () => void;
  onToggleDark: () => void;
  onToggleMute: () => void;
}

const COMBO_WINDOW_MS = 3800;

function createInitialSnake(): GridPoint[] {
  const cy = Math.floor(GRID_ROWS / 2);
  return [
    { x: 9, y: cy },
    { x: 8, y: cy },
    { x: 7, y: cy },
    { x: 6, y: cy },
  ];
}

function samePoint(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function pickFreeCell(occupied: GridPoint[], extra?: GridPoint | null): GridPoint {
  const blocked = new Set(occupied.map((p) => `${p.x},${p.y}`));
  if (extra) blocked.add(`${extra.x},${extra.y}`);

  const free: GridPoint[] = [];
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      if (!blocked.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

export function SnakeGame({
  darkMode,
  muted,
  stats,
  onUpdateStats,
  onBackToHub,
  onToggleDark,
  onToggleMute,
}: SnakeGameProps) {
  const [config, setConfig] = useState<SnakeConfig>({ wallMode: 'walls', speed: 'normal' });
  const [phase, setPhase] = useState<SnakePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [length, setLength] = useState(4);
  const [applesEaten, setApplesEaten] = useState(0);
  const [combo, setCombo] = useState(1);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [deathReason, setDeathReason] = useState<'wall' | 'tail' | null>(null);
  const [comboFill, setComboFill] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  // Refs mutables para simulación fluida a 60fps sin re-renders en cada frame
  const phaseRef = useRef<SnakePhase>(phase);
  const configRef = useRef<SnakeConfig>(config);
  const darkRef = useRef(darkMode);
  const mutedRef = useRef(muted);
  const statsRef = useRef(stats);

  phaseRef.current = phase;
  configRef.current = config;
  darkRef.current = darkMode;
  mutedRef.current = muted;
  statsRef.current = stats;

  const gameRef = useRef<{
    snake: GridPoint[];
    prevSnake: GridPoint[];
    dir: Direction;
    queue: Direction[];
    apple: GridPoint;
    bonus: BonusApple | null;
    growing: number;
    score: number;
    apples: number;
    combo: number;
    lastEatAt: number;
    stepAccum: number;
    lastFrameAt: number;
    particles: Particle[];
    popups: FloatingScore[];
    shake: number;
    crashFlash: number;
    crashHead: GridPoint | null;
    newRecordPlayed: boolean;
  }>({
    snake: createInitialSnake(),
    prevSnake: createInitialSnake(),
    dir: 'RIGHT',
    queue: [],
    apple: { x: 14, y: Math.floor(GRID_ROWS / 2) },
    bonus: null,
    growing: 0,
    score: 0,
    apples: 0,
    combo: 1,
    lastEatAt: 0,
    stepAccum: 0,
    lastFrameAt: 0,
    particles: [],
    popups: [],
    shake: 0,
    crashFlash: 0,
    crashHead: null,
    newRecordPlayed: false,
  });

  const enqueueDirection = useCallback((nextDir: Direction) => {
    const g = gameRef.current;
    const lastPlanned = g.queue.length > 0 ? g.queue[g.queue.length - 1] : g.dir;
    if (nextDir === lastPlanned || nextDir === OPPOSITE_DIR[lastPlanned]) return;
    if (g.queue.length < 2) {
      g.queue.push(nextDir);
    }
  }, []);

  const spawnBurst = (cx: number, cy: number, color: string, count: number) => {
    const g = gameRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 1.1 + Math.random() * 2.5;
      g.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 2 + Math.random() * 2.8,
        color,
        alpha: 1,
        decay: 0.028 + Math.random() * 0.018,
      });
    }
  };

  const startNewGame = useCallback(() => {
    const initial = createInitialSnake();
    const g = gameRef.current;
    g.snake = initial.map((p) => ({ ...p }));
    g.prevSnake = initial.map((p) => ({ ...p }));
    g.dir = 'RIGHT';
    g.queue = [];
    g.apple = pickFreeCell(initial);
    g.bonus = null;
    g.growing = 0;
    g.score = 0;
    g.apples = 0;
    g.combo = 1;
    g.lastEatAt = 0;
    g.stepAccum = 0;
    g.lastFrameAt = performance.now();
    g.particles = [];
    g.popups = [];
    g.shake = 0;
    g.crashFlash = 0;
    g.crashHead = null;
    g.newRecordPlayed = false;

    setScore(0);
    setLength(initial.length);
    setApplesEaten(0);
    setCombo(1);
    setComboFill(0);
    setIsNewRecord(false);
    setDeathReason(null);
    setPhase('PLAYING');
  }, []);

  const togglePause = useCallback(() => {
    setPhase((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') {
        gameRef.current.lastFrameAt = performance.now();
        return 'PLAYING';
      }
      return prev;
    });
  }, []);

  // Controles por teclado
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)
      ) {
        e.preventDefault();
      }

      if (phaseRef.current === 'PLAYING') {
        if (k === 'arrowup' || k === 'w') enqueueDirection('UP');
        else if (k === 'arrowdown' || k === 's') enqueueDirection('DOWN');
        else if (k === 'arrowleft' || k === 'a') enqueueDirection('LEFT');
        else if (k === 'arrowright' || k === 'd') enqueueDirection('RIGHT');
        else if (k === 'p' || k === ' ') togglePause();
        else if (k === 'r') startNewGame();
      } else if (phaseRef.current === 'PAUSED') {
        if (k === 'p' || k === ' ' || k === 'escape') togglePause();
        else if (k === 'r') startNewGame();
      } else if (phaseRef.current === 'GAME_OVER') {
        if (k === 'enter' || k === ' ' || k === 'r') startNewGame();
      } else if (phaseRef.current === 'TITLE_MENU') {
        if (k === 'enter' || k === ' ') startNewGame();
      }

      if (k === 'm') onToggleMute();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enqueueDirection, togglePause, startNewGame, onToggleMute]);

  // Autopilot suave para la demo viva de la pantalla inicial
  const chooseDemoDirection = (g: typeof gameRef.current): Direction => {
    const head = g.snake[0];
    const options: Direction[] = (['UP', 'DOWN', 'LEFT', 'RIGHT'] as Direction[]).filter(
      (d) => d !== OPPOSITE_DIR[g.dir]
    );
    const safe = options.filter((d) => {
      const nx = (head.x + DIR_DELTA[d].x + GRID_COLS) % GRID_COLS;
      const ny = (head.y + DIR_DELTA[d].y + GRID_ROWS) % GRID_ROWS;
      return !g.snake.slice(0, -1).some((s) => s.x === nx && s.y === ny);
    });
    const candidates = safe.length > 0 ? safe : options;
    candidates.sort((a, b) => {
      const ax = (head.x + DIR_DELTA[a].x + GRID_COLS) % GRID_COLS;
      const ay = (head.y + DIR_DELTA[a].y + GRID_ROWS) % GRID_ROWS;
      const bx = (head.x + DIR_DELTA[b].x + GRID_COLS) % GRID_COLS;
      const by = (head.y + DIR_DELTA[b].y + GRID_ROWS) % GRID_ROWS;
      const da = Math.abs(ax - g.apple.x) + Math.abs(ay - g.apple.y);
      const db = Math.abs(bx - g.apple.x) + Math.abs(by - g.apple.y);
      return da - db;
    });
    return candidates[0];
  };

  // Bucle principal de simulación + renderizado suave 60fps
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = boardWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let canvasSize = 480;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dim = Math.max(240, Math.floor(Math.min(rect.width - 16, rect.height - 16)));
      canvasSize = dim;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = dim * dpr;
      canvas.height = dim * dpr;
      canvas.style.width = `${dim}px`;
      canvas.style.height = `${dim}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const stepSimulation = (now: number, isDemo: boolean) => {
      const g = gameRef.current;
      g.prevSnake = g.snake.map((p) => ({ ...p }));

      if (isDemo) {
        g.dir = chooseDemoDirection(g);
      } else if (g.queue.length > 0) {
        const next = g.queue.shift()!;
        if (next !== OPPOSITE_DIR[g.dir]) g.dir = next;
      }

      const head = g.snake[0];
      let nx = head.x + DIR_DELTA[g.dir].x;
      let ny = head.y + DIR_DELTA[g.dir].y;

      const wrapWalls = isDemo || configRef.current.wallMode === 'wrap';
      if (wrapWalls) {
        nx = (nx + GRID_COLS) % GRID_COLS;
        ny = (ny + GRID_ROWS) % GRID_ROWS;
      } else if (nx < 0 || ny < 0 || nx >= GRID_COLS || ny >= GRID_ROWS) {
        // Colisión contra muro
        triggerGameOver('wall', head);
        return;
      }

      const willEatNormal = nx === g.apple.x && ny === g.apple.y;
      const willEatBonus = g.bonus !== null && nx === g.bonus.pos.x && ny === g.bonus.pos.y;
      const bodyToCheck = willEatNormal || willEatBonus || g.growing > 0 ? g.snake : g.snake.slice(0, -1);

      if (!isDemo && bodyToCheck.some((seg) => seg.x === nx && seg.y === ny)) {
        triggerGameOver('tail', { x: nx, y: ny });
        return;
      }

      const newHead = { x: nx, y: ny };
      g.snake.unshift(newHead);

      if (g.growing > 0) {
        g.growing--;
      } else if (!willEatNormal && !willEatBonus) {
        g.snake.pop();
      }

      const cellPx = canvasSize / GRID_COLS;

      if (willEatNormal) {
        if (isDemo) {
          g.apple = pickFreeCell(g.snake);
          if (g.snake.length > 10) g.snake.pop();
        } else {
          const withinCombo = g.lastEatAt > 0 && now - g.lastEatAt <= COMBO_WINDOW_MS;
          const nextCombo = withinCombo ? Math.min(5, g.combo + 1) : 1;
          g.combo = nextCombo;
          g.lastEatAt = now;
          const pts = 10 * nextCombo;
          g.score += pts;
          g.apples += 1;
          playEatSound(nextCombo, mutedRef.current);

          spawnBurst((nx + 0.5) * cellPx, (ny + 0.5) * cellPx, '#F43F5E', 12);
          g.popups.push({
            x: (nx + 0.5) * cellPx,
            y: (ny + 0.25) * cellPx,
            text: nextCombo > 1 ? `+${pts} x${nextCombo}` : `+${pts}`,
            color: darkRef.current ? '#FDA4AF' : '#E11D48',
            alpha: 1,
            vy: -0.95,
          });

          // Manzana dorada cada 5 manzanas
          if (g.apples % 5 === 0 && !g.bonus) {
            g.bonus = {
              pos: pickFreeCell(g.snake, g.apple),
              expiresAt: now + 7500,
              duration: 7500,
            };
          }

          g.apple = pickFreeCell(g.snake, g.bonus?.pos ?? null);

          if (!g.newRecordPlayed && statsRef.current.bestScore > 0 && g.score > statsRef.current.bestScore) {
            g.newRecordPlayed = true;
            setIsNewRecord(true);
            playNewRecordSound(mutedRef.current);
          }

          setScore(g.score);
          setLength(g.snake.length);
          setApplesEaten(g.apples);
          setCombo(g.combo);
        }
      }

      if (willEatBonus && !isDemo) {
        const withinCombo = g.lastEatAt > 0 && now - g.lastEatAt <= COMBO_WINDOW_MS;
        const nextCombo = withinCombo ? Math.min(5, g.combo + 1) : g.combo;
        g.combo = nextCombo;
        g.lastEatAt = now;
        const pts = 30 * nextCombo;
        g.score += pts;
        g.apples += 1;
        g.growing += 1; // La dorada hace crecer +2 total (1 actual + 1 extra)
        g.bonus = null;
        playBonusSound(mutedRef.current);

        spawnBurst((nx + 0.5) * cellPx, (ny + 0.5) * cellPx, '#F59E0B', 18);
        g.popups.push({
          x: (nx + 0.5) * cellPx,
          y: (ny + 0.2) * cellPx,
          text: `+${pts}`,
          color: '#F59E0B',
          alpha: 1,
          vy: -1.15,
        });

        if (!g.newRecordPlayed && statsRef.current.bestScore > 0 && g.score > statsRef.current.bestScore) {
          g.newRecordPlayed = true;
          setIsNewRecord(true);
          playNewRecordSound(mutedRef.current);
        }

        setScore(g.score);
        setLength(g.snake.length + g.growing);
        setApplesEaten(g.apples);
        setCombo(g.combo);
      }

      // Expirar manzana dorada
      if (g.bonus && now >= g.bonus.expiresAt) {
        g.bonus = null;
      }
    };

    const triggerGameOver = (reason: 'wall' | 'tail', hitPos: GridPoint) => {
      const g = gameRef.current;
      g.shake = 10;
      g.crashFlash = 0.65;
      g.crashHead = hitPos;
      playCrashSound(mutedRef.current);

      const cellPx = canvasSize / GRID_COLS;
      spawnBurst((hitPos.x + 0.5) * cellPx, (hitPos.y + 0.5) * cellPx, '#10B981', 16);

      const prev = statsRef.current;
      const beatBest = g.score > prev.bestScore;
      setIsNewRecord(beatBest && g.score > 0);
      setDeathReason(reason);
      setComboFill(0);
      setPhase('GAME_OVER');

      onUpdateStats({
        bestScore: Math.max(prev.bestScore, g.score),
        bestLength: Math.max(prev.bestLength, g.snake.length),
        gamesPlayed: prev.gamesPlayed + 1,
        totalApples: prev.totalApples + g.apples,
      });
    };

    const drawApple = (
      x: number,
      y: number,
      cellPx: number,
      now: number,
      golden: boolean,
      remainingRatio?: number
    ) => {
      const cx = (x + 0.5) * cellPx;
      const cy = (y + 0.5) * cellPx;
      const bob = Math.sin(now * 0.005) * (cellPx * 0.04);
      const r = cellPx * (golden ? 0.37 : 0.34);

      // Aro de cuenta regresiva en manzana dorada
      if (golden && remainingRatio !== undefined) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, cellPx * 0.48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, remainingRatio));
        ctx.strokeStyle = remainingRatio < 0.3 ? '#EF4444' : '#F59E0B';
        ctx.lineWidth = Math.max(2, cellPx * 0.07);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Resplandor suave
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.45, 0, Math.PI * 2);
      ctx.fillStyle = golden ? 'rgba(245, 158, 11, 0.22)' : 'rgba(225, 29, 72, 0.16)';
      ctx.fill();

      // Cuerpo de la manzana
      ctx.beginPath();
      ctx.arc(cx, cy + bob + cellPx * 0.02, r, 0, Math.PI * 2);
      ctx.fillStyle = golden ? '#F59E0B' : '#E11D48';
      ctx.fill();

      // Brillo especular
      ctx.beginPath();
      ctx.arc(cx - r * 0.32, cy + bob - r * 0.24, r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = golden ? 'rgba(255, 251, 235, 0.85)' : 'rgba(255, 228, 230, 0.78)';
      ctx.fill();

      // Tallo y hojita
      ctx.strokeStyle = golden ? '#78350F' : '#15803D';
      ctx.lineWidth = Math.max(1.5, cellPx * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy + bob - r * 0.78);
      ctx.quadraticCurveTo(cx + r * 0.22, cy + bob - r * 1.25, cx + r * 0.55, cy + bob - r * 1.15);
      ctx.stroke();

      ctx.fillStyle = golden ? '#FDE047' : '#22C55E';
      ctx.beginPath();
      ctx.ellipse(
        cx + r * 0.36,
        cy + bob - r * 0.96,
        r * 0.32,
        r * 0.17,
        -0.45,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    };

    const drawSnake = (progress: number, isGameOver: boolean, now: number) => {
      const g = gameRef.current;
      const cellPx = canvasSize / GRID_COLS;
      const dark = darkRef.current;
      const baseRadius = cellPx * 0.4;

      const interpPoint = (i: number): { x: number; y: number } => {
        const curr = g.snake[i];
        const prev = g.prevSnake[Math.min(i, g.prevSnake.length - 1)] ?? curr;
        // Evitar interpolar saltos de borde en modo "sin muros"
        if (Math.abs(curr.x - prev.x) > 1 || Math.abs(curr.y - prev.y) > 1) {
          return { x: (curr.x + 0.5) * cellPx, y: (curr.y + 0.5) * cellPx };
        }
        const t = phaseRef.current === 'PLAYING' || phaseRef.current === 'TITLE_MENU' ? progress : 1;
        return {
          x: (prev.x + (curr.x - prev.x) * t + 0.5) * cellPx,
          y: (prev.y + (curr.y - prev.y) * t + 0.5) * cellPx,
        };
      };

      const pts = g.snake.map((_, i) => interpPoint(i));

      // Dibujar segmentos desde la cola hacia la cabeza con suavizado
      for (let i = pts.length - 1; i >= 1; i--) {
        const p = pts[i];
        const next = pts[i - 1];
        const ratio = i / Math.max(1, pts.length - 1);
        const radius = baseRadius * (1 - ratio * 0.3);

        // Conector continuo cuando son adyacentes (sin teletransporte de borde)
        const currCell = g.snake[i];
        const nextCell = g.snake[i - 1];
        const adjacent = Math.abs(currCell.x - nextCell.x) <= 1 && Math.abs(currCell.y - nextCell.y) <= 1;
        const bodyColor = isGameOver
          ? dark
            ? '#64748B'
            : '#94A3B8'
          : i % 2 === 0
          ? dark
            ? '#10B981'
            : '#059669'
          : dark
          ? '#059669'
          : '#047857';

        if (adjacent) {
          ctx.save();
          ctx.strokeStyle = bodyColor;
          ctx.lineWidth = radius * 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(next.x, next.y);
          ctx.stroke();
          ctx.restore();
        }

        // Brillo sutil superior en el cuerpo
        if (!isGameOver) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y - radius * 0.14, radius * 0.42, 0, Math.PI * 2);
          ctx.fillStyle = dark ? 'rgba(110, 231, 183, 0.25)' : 'rgba(167, 243, 208, 0.38)';
          ctx.fill();
          ctx.restore();
        }
      }

      // Cabeza redondeada expresiva
      if (pts.length > 0) {
        const head = pts[0];
        const hr = baseRadius * 1.12;
        const dirVec = DIR_DELTA[g.dir];

        // Lengüita sutil cuando está cerca de la manzana
        if (!isGameOver && Math.hypot(g.snake[0].x - g.apple.x, g.snake[0].y - g.apple.y) <= 2.5) {
          const flick = Math.sin(now * 0.025) > -0.2;
          if (flick) {
            ctx.save();
            ctx.strokeStyle = '#F43F5E';
            ctx.lineWidth = Math.max(1.5, cellPx * 0.06);
            ctx.lineCap = 'round';
            const tx = head.x + dirVec.x * (hr + cellPx * 0.2);
            const ty = head.y + dirVec.y * (hr + cellPx * 0.2);
            ctx.beginPath();
            ctx.moveTo(head.x + dirVec.x * hr * 0.8, head.y + dirVec.y * hr * 0.8);
            ctx.lineTo(tx, ty);
            ctx.stroke();
            ctx.restore();
          }
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(head.x, head.y, hr, 0, Math.PI * 2);
        ctx.fillStyle = isGameOver ? (dark ? '#475569' : '#64748B') : dark ? '#34D399' : '#059669';
        ctx.fill();

        // Ojos orientados hacia la dirección actual
        const perpX = -dirVec.y;
        const perpY = dirVec.x;
        const eyeOffsetFwd = hr * 0.32;
        const eyeOffsetSide = hr * 0.42;
        const eyeR = Math.max(2.1, cellPx * 0.11);

        [-1, 1].forEach((side) => {
          const ex = head.x + dirVec.x * eyeOffsetFwd + perpX * eyeOffsetSide * side;
          const ey = head.y + dirVec.y * eyeOffsetFwd + perpY * eyeOffsetSide * side;

          if (isGameOver) {
            // Ojitos en X al chocar
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = Math.max(1.4, cellPx * 0.06);
            ctx.beginPath();
            ctx.moveTo(ex - eyeR * 0.65, ey - eyeR * 0.65);
            ctx.lineTo(ex + eyeR * 0.65, ey + eyeR * 0.65);
            ctx.moveTo(ex + eyeR * 0.65, ey - eyeR * 0.65);
            ctx.lineTo(ex - eyeR * 0.65, ey + eyeR * 0.65);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(ex + dirVec.x * eyeR * 0.32, ey + dirVec.y * eyeR * 0.32, eyeR * 0.54, 0, Math.PI * 2);
            ctx.fillStyle = '#0F172A';
            ctx.fill();
          }
        });
        ctx.restore();
      }
    };

    const render = (now: number) => {
      const g = gameRef.current;
      if (!g.lastFrameAt) g.lastFrameAt = now;
      const dt = Math.min(80, now - g.lastFrameAt);
      g.lastFrameAt = now;

      const isDemo = phaseRef.current === 'TITLE_MENU';
      const isPlaying = phaseRef.current === 'PLAYING';
      const speedBoost = isPlaying ? Math.min(34, Math.floor(g.apples / 3) * 4) : 0;
      const stepMs = isDemo ? 180 : Math.max(58, BASE_SPEED_MS[configRef.current.speed] - speedBoost);

      if (isPlaying || isDemo) {
        g.stepAccum += dt;
        while (g.stepAccum >= stepMs) {
          g.stepAccum -= stepMs;
          stepSimulation(now, isDemo);
          if (phaseRef.current !== 'PLAYING' && phaseRef.current !== 'TITLE_MENU') break;
        }
      }

      // Actualizar barra de combo
      if (isPlaying && g.lastEatAt > 0 && g.combo > 1) {
        const rem = Math.max(0, 1 - (now - g.lastEatAt) / COMBO_WINDOW_MS);
        setComboFill(rem);
        if (rem <= 0) {
          g.combo = 1;
          setCombo(1);
        }
      }

      const progress = Math.min(1, g.stepAccum / stepMs);
      const dark = darkRef.current;
      const cellPx = canvasSize / GRID_COLS;

      // Micro screen-shake
      const shakeX = g.shake > 0.2 ? (Math.random() - 0.5) * g.shake : 0;
      const shakeY = g.shake > 0.2 ? (Math.random() - 0.5) * g.shake : 0;
      g.shake *= 0.84;
      g.crashFlash *= 0.9;

      ctx.save();
      ctx.clearRect(0, 0, canvasSize, canvasSize);
      ctx.translate(shakeX, shakeY);

      // Fondo damero sutil inspirado en el LCD moderno
      for (let y = 0; y < GRID_ROWS; y++) {
        for (let x = 0; x < GRID_COLS; x++) {
          const even = (x + y) % 2 === 0;
          ctx.fillStyle = dark
            ? even
              ? '#0F1A16'
              : '#13211C'
            : even
            ? '#F6FAF7'
            : '#EDF4F0';
          ctx.fillRect(x * cellPx, y * cellPx, cellPx, cellPx);
        }
      }

      // Manzanas
      drawApple(g.apple.x, g.apple.y, cellPx, now, false);
      if (g.bonus) {
        const ratio = Math.max(0, (g.bonus.expiresAt - now) / g.bonus.duration);
        drawApple(g.bonus.pos.x, g.bonus.pos.y, cellPx, now, true, ratio);
      }

      // Viborita
      drawSnake(progress, phaseRef.current === 'GAME_OVER', now);

      // Partículas de comida/choque
      for (let i = g.particles.length - 1; i >= 0; i--) {
        const p = g.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0.02) {
          g.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Textos flotantes de puntaje (+10, +20 x2...)
      for (let i = g.popups.length - 1; i >= 0; i--) {
        const pop = g.popups[i];
        pop.y += pop.vy;
        pop.alpha -= 0.022;
        if (pop.alpha <= 0.02) {
          g.popups.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = pop.alpha;
        ctx.font = `700 ${Math.max(12, Math.floor(cellPx * 0.56))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // Destello breve al chocar
      if (g.crashFlash > 0.02) {
        ctx.fillStyle = `rgba(225, 29, 72, ${g.crashFlash * 0.25})`;
        ctx.fillRect(-12, -12, canvasSize + 24, canvasSize + 24);
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Gestos táctiles (swipe) en el tablero
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || phase !== 'PLAYING') return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.hypot(dx, dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      enqueueDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      enqueueDirection(dy > 0 ? 'DOWN' : 'UP');
    }
  };

  const wallLabel = config.wallMode === 'walls' ? 'Con paredes' : 'Sin muros';
  const speedLabel =
    config.speed === 'slow' ? 'Suave' : config.speed === 'normal' ? 'Clásica' : 'Veloz';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F4F5F7] dark:bg-[#0B0F17] transition-colors duration-200">
      {/* Cabecera de 3 zonas */}
      <header className="flex shrink-0 items-center justify-between gap-8 border-b border-slate-200/85 dark:border-slate-800/90 bg-white/85 dark:bg-[#0F172A]/85 px-5 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Sala</span>
          </button>
          <span aria-hidden="true" className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
          <span
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Viborita
          </span>
        </div>

        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => setPhase('TITLE_MENU')}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ajustes
          </button>
          <button
            type="button"
            onClick={togglePause}
            disabled={phase !== 'PLAYING' && phase !== 'PAUSED'}
            className="hover:text-slate-900 dark:hover:text-white disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {phase === 'PAUSED' ? 'Reanudar' : 'Pausar'}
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
            onClick={startNewGame}
            className="rounded-lg bg-emerald-600 dark:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {phase === 'TITLE_MENU' ? 'Jugar' : 'Reiniciar'}
          </button>
        </div>
      </header>

      {/* Área principal */}
      <main className="mx-auto flex min-h-0 w-full max-w-[1320px] flex-1 flex-col gap-4 p-3 sm:p-4 lg:flex-row lg:gap-5 lg:p-5">
        {/* Canvas del juego */}
        <section
          ref={boardWrapRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative flex min-h-[340px] flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#E7ECE9] dark:bg-[#0D1613] ring-1 ring-slate-200/85 dark:ring-emerald-950/70 select-none"
        >
          <canvas
            ref={canvasRef}
            className={`rounded-xl shadow-[0_18px_46px_-20px_rgba(15,23,42,0.22)] dark:shadow-[0_22px_54px_-22px_rgba(0,0,0,0.75)] ring-2 ${
              config.wallMode === 'walls'
                ? 'ring-emerald-700/25 dark:ring-emerald-500/30'
                : 'ring-dashed ring-emerald-500/40 dark:ring-emerald-400/35'
            }`}
          />

          {/* Overlay de Inicio (con demo viva atrás) */}
          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/20 dark:bg-black/45 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-sm rounded-2xl bg-white/95 dark:bg-[#101C18]/95 p-6 shadow-2xl ring-1 ring-slate-200 dark:ring-emerald-900/60 anim-modal-rise space-y-5">
                <div className="space-y-1 text-center">
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Clásico estilo Nokia 1100
                  </p>
                  <h1
                    style={{ fontFamily: 'var(--font-display)' }}
                    className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                  >
                    Viborita
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Come manzanas, suma combos y evita chocar contra tu propia cola.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Bordes del tablero
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-[#0B1411] p-1">
                      {(
                        [
                          { value: 'walls', label: 'Con paredes' },
                          { value: 'wrap', label: 'Sin muros' },
                        ] as Array<{ value: WallMode; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setConfig((c) => ({ ...c, wallMode: opt.value }))}
                          className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                            config.wallMode === opt.value
                              ? 'bg-white dark:bg-emerald-900/50 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Velocidad
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-[#0B1411] p-1">
                      {(
                        [
                          { value: 'slow', label: 'Suave' },
                          { value: 'normal', label: 'Clásica' },
                          { value: 'fast', label: 'Veloz' },
                        ] as Array<{ value: SnakeSpeed; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setConfig((c) => ({ ...c, speed: opt.value }))}
                          className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                            config.speed === opt.value
                              ? 'bg-white dark:bg-emerald-900/50 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startNewGame}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Empezar partida</span>
                </button>
              </div>
            </div>
          )}

          {/* Overlay de Pausa */}
          {phase === 'PAUSED' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/25 dark:bg-black/45 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#101C18] p-6 text-center shadow-2xl ring-1 ring-slate-200 dark:ring-emerald-900/60 anim-modal-rise space-y-4">
                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold text-slate-900 dark:text-white"
                >
                  En pausa
                </h2>
                <button
                  type="button"
                  onClick={togglePause}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Continuar</span>
                </button>
              </div>
            </div>
          )}

          {/* Overlay de Fin de Partida */}
          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/30 dark:bg-black/50 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#101C18] p-6 text-center shadow-2xl ring-1 ring-slate-200 dark:ring-emerald-900/60 anim-modal-rise">
                {isNewRecord && (
                  <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>¡Nuevo récord personal!</span>
                  </div>
                )}

                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  Fin de la partida
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {deathReason === 'wall'
                    ? 'Chocaste contra el borde del tablero.'
                    : 'Te mordiste la propia cola.'}
                </p>

                <div className="mt-5 grid grid-cols-3 divide-x divide-slate-200 dark:divide-emerald-900/50 rounded-xl bg-slate-50 dark:bg-[#0B1411] py-3.5">
                  <div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {score}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Puntos</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                      {Math.max(stats.bestScore, score)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Récord</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                      {length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Largo</div>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Jugar de nuevo</span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPhase('TITLE_MENU')}
                      className="rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      Cambiar modo
                    </button>
                    <button
                      type="button"
                      onClick={onBackToHub}
                      className="rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      Volver a Sala
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Panel lateral de marcador y controles */}
        <aside className="flex w-full shrink-0 flex-col gap-4 rounded-2xl bg-white dark:bg-[#131B2A] p-5 shadow-[0_12px_32px_-18px_rgba(15,23,42,0.12)] dark:shadow-[0_16px_42px_-20px_rgba(0,0,0,0.65)] ring-1 ring-slate-200/85 dark:ring-slate-800 lg:w-[276px]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {wallLabel} · {speedLabel}
            </span>
            <span className="font-mono tabular-nums">×{combo}</span>
          </div>

          {/* Puntuación grande */}
          <div className="border-t border-b border-slate-100 dark:border-slate-800 py-4">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Puntuación
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-mono text-4xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
                {score}
              </span>
              <span className="font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                Récord {Math.max(stats.bestScore, score)}
              </span>
            </div>

            {/* Barra de tiempo de combo */}
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width] duration-100 ease-linear"
                style={{ width: `${combo > 1 ? Math.round(comboFill * 100) : 0}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
              <span>{combo > 1 ? `Combo activo ×${combo}` : 'Come seguido para combo'}</span>
              <span className="font-mono tabular-nums">+10 / +30</span>
            </div>
          </div>

          {/* Métricas compactas */}
          <div className="grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-800 text-center">
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {length}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Largo</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                {applesEaten}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Manzanas</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                {stats.gamesPlayed}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Partidas</div>
            </div>
          </div>

          {/* Botones de acción rápida */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={togglePause}
              disabled={phase !== 'PLAYING' && phase !== 'PAUSED'}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors cursor-pointer"
            >
              {phase === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{phase === 'PAUSED' ? 'Seguir' : 'Pausa'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Activar' : 'Silenciar'}</span>
            </button>
          </div>

          {/* Cruceta táctil para móvil */}
          <div className="mx-auto grid grid-cols-3 gap-1.5 pt-1 sm:hidden">
            <div />
            <button
              type="button"
              onClick={() => enqueueDirection('UP')}
              aria-label="Arriba"
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:bg-emerald-600 active:text-white transition-colors"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <div />
            <button
              type="button"
              onClick={() => enqueueDirection('LEFT')}
              aria-label="Izquierda"
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:bg-emerald-600 active:text-white transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => enqueueDirection('DOWN')}
              aria-label="Abajo"
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:bg-emerald-600 active:text-white transition-colors"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => enqueueDirection('RIGHT')}
              aria-label="Derecha"
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:bg-emerald-600 active:text-white transition-colors"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>

          {/* Leyenda de manzanas y atajos */}
          <div className="mt-auto hidden space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400 lg:block">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                <span>Manzana roja</span>
              </span>
              <span className="font-mono tabular-nums">+10 pts</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span>Manzana dorada</span>
              </span>
              <span className="font-mono tabular-nums">+30 pts</span>
            </div>
            <p className="pt-1 text-[11px] text-slate-400 dark:text-slate-500">
              Flechas o WASD · Espacio pausa · R reiniciar
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
