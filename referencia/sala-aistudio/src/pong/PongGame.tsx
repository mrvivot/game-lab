import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BALL_RADIUS,
  BASE_BALL_SPEED,
  COURT_H,
  COURT_W,
  MAX_BALL_SPEED,
  PADDLE_H,
  PADDLE_MARGIN,
  PADDLE_W,
  PongConfig,
  PongDifficulty,
  PongMode,
  PongPhase,
  PongStats,
  PongTargetScore,
} from './types';
import {
  playCountdownTick,
  playPaddleHit,
  playPongWinSound,
  playScoreSound,
  playWallHit,
} from './sound';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  decay: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

interface TrailPoint {
  x: number;
  y: number;
}

interface PongGameProps {
  darkMode: boolean;
  muted: boolean;
  stats: PongStats;
  onUpdateStats: (next: PongStats) => void;
  onBackToHub: () => void;
  onToggleDark: () => void;
  onToggleMute: () => void;
}

const PADDLE_SPEED = 560;

function predictBallY(bx: number, by: number, vx: number, vy: number, targetX: number): number {
  if (vx === 0) return COURT_H / 2;
  const time = (targetX - bx) / vx;
  if (time <= 0) return COURT_H / 2;

  let y = by + vy * time;
  const minY = BALL_RADIUS;
  const maxY = COURT_H - BALL_RADIUS;
  const span = maxY - minY;

  // Reflejar virtualmente entre paredes superior e inferior
  let rel = (y - minY) % (span * 2);
  if (rel < 0) rel += span * 2;
  if (rel > span) rel = span * 2 - rel;
  return minY + rel;
}

export function PongGame({
  darkMode,
  muted,
  stats,
  onUpdateStats,
  onBackToHub,
  onToggleDark,
  onToggleMute,
}: PongGameProps) {
  const [config, setConfig] = useState<PongConfig>({
    mode: 'cpu',
    difficulty: 'medium',
    targetScore: 7,
  });
  const [phase, setPhase] = useState<PongPhase>('TITLE_MENU');
  const [scoreL, setScoreL] = useState(0);
  const [scoreR, setScoreR] = useState(0);
  const [rally, setRally] = useState(0);
  const [maxRallyMatch, setMaxRallyMatch] = useState(0);
  const [winner, setWinner] = useState<'L' | 'R' | null>(null);
  const [countdownNum, setCountdownNum] = useState(3);
  const [lastScorer, setLastScorer] = useState<'L' | 'R' | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const phaseRef = useRef<PongPhase>(phase);
  const configRef = useRef<PongConfig>(config);
  const darkRef = useRef(darkMode);
  const mutedRef = useRef(muted);
  const statsRef = useRef(stats);

  phaseRef.current = phase;
  configRef.current = config;
  darkRef.current = darkMode;
  mutedRef.current = muted;
  statsRef.current = stats;

  const keysRef = useRef<Set<string>>(new Set());
  const touchTargetsRef = useRef<{ left: number | null; right: number | null }>({
    left: null,
    right: null,
  });

  const simRef = useRef({
    p1Y: COURT_H / 2 - PADDLE_H / 2,
    p2Y: COURT_H / 2 - PADDLE_H / 2,
    p1PrevY: COURT_H / 2 - PADDLE_H / 2,
    p2PrevY: COURT_H / 2 - PADDLE_H / 2,
    p1Recoil: 0,
    p2Recoil: 0,
    p1Glow: 0,
    p2Glow: 0,
    ballX: COURT_W / 2,
    ballY: COURT_H / 2,
    vx: BASE_BALL_SPEED,
    vy: 140,
    serveDir: 1 as 1 | -1,
    serveAngle: 0.16,
    spin: 0,
    isSmashBall: false,
    scoreL: 0,
    scoreR: 0,
    rally: 0,
    maxRally: 0,
    aiTargetY: COURT_H / 2,
    aiTimer: 0,
    aiError: 0,
    countdownAccum: 0,
    lastCountdownShown: 3,
    trail: [] as TrailPoint[],
    sparks: [] as Spark[],
    ripples: [] as Ripple[],
    shake: 0,
    netPulse: 0,
    goalFlashL: 0,
    goalFlashR: 0,
    lastFrameAt: 0,
    scorePopup: null as { text: string; color: string; alpha: number; y: number } | null,
  });

  const prepareServe = useCallback((direction: 1 | -1, forDemo = false) => {
    const s = simRef.current;
    s.ballX = COURT_W / 2;
    s.ballY = COURT_H / 2;
    s.serveDir = direction;
    s.serveAngle = (Math.random() - 0.5) * 0.52;
    s.vx = Math.cos(s.serveAngle) * BASE_BALL_SPEED * direction;
    s.vy = Math.sin(s.serveAngle) * BASE_BALL_SPEED;
    s.spin = 0;
    s.isSmashBall = false;
    s.trail = [];
    s.rally = 0;
    s.countdownAccum = 0;
    s.lastCountdownShown = 3;
    if (!forDemo) {
      setRally(0);
      setCountdownNum(3);
    }
  }, []);

  const startMatch = useCallback(() => {
    const s = simRef.current;
    s.p1Y = COURT_H / 2 - PADDLE_H / 2;
    s.p2Y = COURT_H / 2 - PADDLE_H / 2;
    s.p1PrevY = s.p1Y;
    s.p2PrevY = s.p2Y;
    s.p1Recoil = 0;
    s.p2Recoil = 0;
    s.p1Glow = 0;
    s.p2Glow = 0;
    s.scoreL = 0;
    s.scoreR = 0;
    s.maxRally = 0;
    s.sparks = [];
    s.ripples = [];
    s.shake = 0;
    s.netPulse = 0;
    s.goalFlashL = 0;
    s.goalFlashR = 0;
    s.scorePopup = null;
    s.lastFrameAt = performance.now();

    setScoreL(0);
    setScoreR(0);
    setRally(0);
    setMaxRallyMatch(0);
    setWinner(null);
    setLastScorer(null);

    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    prepareServe(dir, false);
    playCountdownTick(false, mutedRef.current);
    setPhase('COUNTDOWN');
  }, [prepareServe]);

  const togglePause = useCallback(() => {
    setPhase((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') {
        simRef.current.lastFrameAt = performance.now();
        return 'PLAYING';
      }
      return prev;
    });
  }, []);

  // Controles de teclado
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', ' '].includes(k)) {
        e.preventDefault();
      }
      keysRef.current.add(k);

      if (k === ' ' || k === 'p') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          togglePause();
        } else if (phaseRef.current === 'TITLE_MENU' || phaseRef.current === 'GAME_OVER') {
          startMatch();
        }
      } else if (k === 'r' && phaseRef.current !== 'TITLE_MENU') {
        startMatch();
      } else if (k === 'm') {
        onToggleMute();
      }
    };

    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onDown, { passive: false });
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [togglePause, startMatch, onToggleMute]);

  // Multi-touch / arrastre directo sobre cada mitad de la cancha
  const updateTouchTargets = (touches: React.TouchList) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    let left: number | null = null;
    let right: number | null = null;

    for (let i = 0; i < touches.length; i++) {
      const t = touches[i];
      const normX = (t.clientX - rect.left) / rect.width;
      const normY = ((t.clientY - rect.top) / rect.height) * COURT_H;
      if (configRef.current.mode === 'cpu') {
        left = normY - PADDLE_H / 2;
      } else if (normX < 0.5) {
        left = normY - PADDLE_H / 2;
      } else {
        right = normY - PADDLE_H / 2;
      }
    }
    touchTargetsRef.current = { left, right };
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (phaseRef.current === 'PLAYING' || phaseRef.current === 'COUNTDOWN') {
      updateTouchTargets(e.touches);
    }
  };
  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (phaseRef.current === 'PLAYING' || phaseRef.current === 'COUNTDOWN') {
      updateTouchTargets(e.touches);
    }
  };
  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    updateTouchTargets(e.touches);
  };

  // Arrastre con ratón para comodidad en modo CPU o probar rápidamente
  const pointerDragRef = useRef(false);
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') return;
    pointerDragRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = ((e.clientY - rect.top) / rect.height) * COURT_H - PADDLE_H / 2;
    if (configRef.current.mode === 'cpu' || normX < 0.5) {
      touchTargetsRef.current.left = normY;
    } else {
      touchTargetsRef.current.right = normY;
    }
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerDragRef.current || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = ((e.clientY - rect.top) / rect.height) * COURT_H - PADDLE_H / 2;
    if (configRef.current.mode === 'cpu' || normX < 0.5) {
      touchTargetsRef.current.left = normY;
    } else {
      touchTargetsRef.current.right = normY;
    }
  };
  const handlePointerUp = () => {
    pointerDragRef.current = false;
    touchTargetsRef.current.left = null;
    touchTargetsRef.current.right = null;
  };

  // Bucle principal de simulación y renderizado 60fps
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const pad = 20;
      const availW = Math.max(280, rect.width - pad);
      const availH = Math.max(200, rect.height - pad);
      const aspect = COURT_W / COURT_H;

      let cssW = availW;
      let cssH = cssW / aspect;
      if (cssH > availH) {
        cssH = availH;
        cssW = cssH * aspect;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(COURT_W * dpr);
      canvas.height = Math.round(COURT_H * dpr);
      canvas.style.width = `${Math.floor(cssW)}px`;
      canvas.style.height = `${Math.floor(cssH)}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const spawnSparks = (x: number, y: number, color: string, count: number, dirX: number) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = (Math.random() - 0.5) * Math.PI * 0.9;
        const speed = 110 + Math.random() * 290;
        s.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed * (dirX || (Math.random() < 0.5 ? 1 : -1)),
          vy: Math.sin(angle) * speed,
          r: 2 + Math.random() * 2.8,
          color,
          alpha: 1,
          decay: 1.9 + Math.random() * 1.4,
        });
      }
    };

    const clampPaddle = (y: number) => Math.max(8, Math.min(COURT_H - PADDLE_H - 8, y));

    const moveAI = (side: 'L' | 'R', dt: number, difficulty: PongDifficulty) => {
      const s = simRef.current;
      const isRight = side === 'R';
      const incoming = isRight ? s.vx > 0 : s.vx < 0;
      const paddleX = isRight ? COURT_W - PADDLE_MARGIN - PADDLE_W : PADDLE_MARGIN + PADDLE_W;
      const currentY = isRight ? s.p2Y : s.p1Y;

      s.aiTimer -= dt;
      if (s.aiTimer <= 0) {
        if (difficulty === 'easy') {
          s.aiTimer = 0.24;
          s.aiError = (Math.random() - 0.5) * 66;
        } else if (difficulty === 'medium') {
          s.aiTimer = 0.14;
          s.aiError = (Math.random() - 0.5) * 34;
        } else {
          s.aiTimer = 0.06;
          s.aiError = (Math.random() - 0.5) * 12;
        }

        s.aiTargetY = incoming
          ? predictBallY(s.ballX, s.ballY, s.vx, s.vy, paddleX) + s.aiError
          : COURT_H / 2 + s.aiError * 0.4;
      }

      const speedCap =
        difficulty === 'easy'
          ? 320
          : difficulty === 'medium'
          ? 445
          : 590;

      const center = currentY + PADDLE_H / 2;
      const diff = s.aiTargetY - center;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), speedCap * dt);
      if (isRight) s.p2Y = clampPaddle(currentY + step);
      else s.p1Y = clampPaddle(currentY + step);
    };

    const tick = (now: number) => {
      const s = simRef.current;
      if (!s.lastFrameAt) s.lastFrameAt = now;
      const dt = Math.min(0.032, (now - s.lastFrameAt) / 1000);
      s.lastFrameAt = now;

      const curPhase = phaseRef.current;
      const cfg = configRef.current;
      const isDemo = curPhase === 'TITLE_MENU';
      const isPlaying = curPhase === 'PLAYING';
      const isCountdown = curPhase === 'COUNTDOWN';

      // Cuenta regresiva del saque
      if (isCountdown) {
        s.countdownAccum += dt;
        const stepDur = 0.44;
        const remaining = 3 - Math.floor(s.countdownAccum / stepDur);
        if (remaining !== s.lastCountdownShown && remaining >= 1) {
          s.lastCountdownShown = remaining;
          setCountdownNum(remaining);
          playCountdownTick(false, mutedRef.current);
        }
        if (s.countdownAccum >= stepDur * 3) {
          playCountdownTick(true, mutedRef.current);
          setPhase('PLAYING');
        }
      }

      // Movimiento de paletas (disponible durante Playing y Countdown)
      if (isPlaying || isCountdown) {
        s.p1PrevY = s.p1Y;
        s.p2PrevY = s.p2Y;
        const keys = keysRef.current;

        // Jugador Izquierdo
        if (touchTargetsRef.current.left !== null) {
          const diff = touchTargetsRef.current.left - s.p1Y;
          s.p1Y = clampPaddle(s.p1Y + diff * Math.min(1, dt * 18));
        } else {
          const up =
            cfg.mode === 'cpu'
              ? keys.has('w') || keys.has('arrowup')
              : keys.has('w');
          const down =
            cfg.mode === 'cpu'
              ? keys.has('s') || keys.has('arrowdown')
              : keys.has('s');
          if (up) s.p1Y = clampPaddle(s.p1Y - PADDLE_SPEED * dt);
          if (down) s.p1Y = clampPaddle(s.p1Y + PADDLE_SPEED * dt);
        }

        // Jugador Derecho (Humano o CPU)
        if (cfg.mode === 'cpu') {
          if (isPlaying) moveAI('R', dt, cfg.difficulty);
        } else {
          if (touchTargetsRef.current.right !== null) {
            const diff = touchTargetsRef.current.right - s.p2Y;
            s.p2Y = clampPaddle(s.p2Y + diff * Math.min(1, dt * 18));
          } else {
            if (keys.has('arrowup')) s.p2Y = clampPaddle(s.p2Y - PADDLE_SPEED * dt);
            if (keys.has('arrowdown')) s.p2Y = clampPaddle(s.p2Y + PADDLE_SPEED * dt);
          }
        }
      } else if (isDemo) {
        s.p1PrevY = s.p1Y;
        s.p2PrevY = s.p2Y;
        moveAI('L', dt, 'medium');
        moveAI('R', dt, 'medium');
      }

      // Física de la pelota
      if (isPlaying || isDemo) {
        const p1VelY = (s.p1Y - s.p1PrevY) / Math.max(0.001, dt);
        const p2VelY = (s.p2Y - s.p2PrevY) / Math.max(0.001, dt);

        // Efecto de curva sutil (Magnus spin)
        s.vy += s.spin * dt * 165;
        s.spin *= 0.99;

        s.ballX += s.vx * dt;
        s.ballY += s.vy * dt;

        // Estela
        s.trail.push({ x: s.ballX, y: s.ballY });
        const maxTrail = s.isSmashBall ? 16 : 10;
        while (s.trail.length > maxTrail) s.trail.shift();

        // Rebote con paredes superior e inferior
        if (s.ballY - BALL_RADIUS <= 0) {
          s.ballY = BALL_RADIUS;
          s.vy = Math.abs(s.vy);
          if (!isDemo) {
            playWallHit(mutedRef.current);
            s.ripples.push({ x: s.ballX, y: 2, r: 4, maxR: 42, color: '#94A3B8', alpha: 0.5 });
            spawnSparks(s.ballX, 4, '#CBD5E1', 5, 0);
          }
        } else if (s.ballY + BALL_RADIUS >= COURT_H) {
          s.ballY = COURT_H - BALL_RADIUS;
          s.vy = -Math.abs(s.vy);
          if (!isDemo) {
            playWallHit(mutedRef.current);
            s.ripples.push({ x: s.ballX, y: COURT_H - 2, r: 4, maxR: 42, color: '#94A3B8', alpha: 0.5 });
            spawnSparks(s.ballX, COURT_H - 4, '#CBD5E1', 5, 0);
          }
        }

        // Colisión paleta izquierda
        const p1Right = PADDLE_MARGIN + PADDLE_W;
        if (
          s.vx < 0 &&
          s.ballX - BALL_RADIUS <= p1Right &&
          s.ballX + BALL_RADIUS >= PADDLE_MARGIN &&
          s.ballY + BALL_RADIUS >= s.p1Y &&
          s.ballY - BALL_RADIUS <= s.p1Y + PADDLE_H
        ) {
          const hitOffset = (s.ballY - (s.p1Y + PADDLE_H / 2)) / (PADDLE_H / 2);
          const clampedOffset = Math.max(-1, Math.min(1, hitOffset));
          const isSmash = Math.abs(p1VelY) > 260 && Math.abs(clampedOffset) > 0.3;
          const currSpeed = Math.hypot(s.vx, s.vy);
          const nextSpeed = Math.min(MAX_BALL_SPEED, currSpeed + (isSmash ? 78 : 34));
          const angle = clampedOffset * (Math.PI / 3.4);

          s.ballX = p1Right + BALL_RADIUS + 1;
          s.vx = Math.cos(angle) * nextSpeed;
          s.vy = Math.sin(angle) * nextSpeed;
          s.spin = Math.max(-1.2, Math.min(1.2, p1VelY / 420));
          s.isSmashBall = isSmash || nextSpeed > BASE_BALL_SPEED * 1.55;
          s.p1Recoil = 1;
          s.p1Glow = 1;

          if (!isDemo) {
            s.rally += 1;
            if (s.rally > s.maxRally) {
              s.maxRally = s.rally;
              setMaxRallyMatch(s.rally);
            }
            setRally(s.rally);
            s.shake = isSmash ? 8.5 : 3.2;
            const speedRatio = (nextSpeed - BASE_BALL_SPEED) / (MAX_BALL_SPEED - BASE_BALL_SPEED);
            playPaddleHit(speedRatio, isSmash, mutedRef.current);
            const fxColor = isSmash ? '#F97316' : '#38BDF8';
            s.ripples.push({ x: p1Right, y: s.ballY, r: 8, maxR: isSmash ? 78 : 52, color: fxColor, alpha: 0.72 });
            spawnSparks(p1Right, s.ballY, fxColor, isSmash ? 14 : 7, 1);
          }
        }

        // Colisión paleta derecha
        const p2Left = COURT_W - PADDLE_MARGIN - PADDLE_W;
        if (
          s.vx > 0 &&
          s.ballX + BALL_RADIUS >= p2Left &&
          s.ballX - BALL_RADIUS <= COURT_W - PADDLE_MARGIN &&
          s.ballY + BALL_RADIUS >= s.p2Y &&
          s.ballY - BALL_RADIUS <= s.p2Y + PADDLE_H
        ) {
          const hitOffset = (s.ballY - (s.p2Y + PADDLE_H / 2)) / (PADDLE_H / 2);
          const clampedOffset = Math.max(-1, Math.min(1, hitOffset));
          const isSmash = Math.abs(p2VelY) > 260 && Math.abs(clampedOffset) > 0.3;
          const currSpeed = Math.hypot(s.vx, s.vy);
          const nextSpeed = Math.min(MAX_BALL_SPEED, currSpeed + (isSmash ? 78 : 34));
          const angle = clampedOffset * (Math.PI / 3.4);

          s.ballX = p2Left - BALL_RADIUS - 1;
          s.vx = -Math.cos(angle) * nextSpeed;
          s.vy = Math.sin(angle) * nextSpeed;
          s.spin = Math.max(-1.2, Math.min(1.2, p2VelY / 420));
          s.isSmashBall = isSmash || nextSpeed > BASE_BALL_SPEED * 1.55;
          s.p2Recoil = 1;
          s.p2Glow = 1;

          if (!isDemo) {
            s.rally += 1;
            if (s.rally > s.maxRally) {
              s.maxRally = s.rally;
              setMaxRallyMatch(s.rally);
            }
            setRally(s.rally);
            s.shake = isSmash ? 8.5 : 3.2;
            const speedRatio = (nextSpeed - BASE_BALL_SPEED) / (MAX_BALL_SPEED - BASE_BALL_SPEED);
            playPaddleHit(speedRatio, isSmash, mutedRef.current);
            const fxColor = isSmash ? '#F97316' : '#FB7185';
            s.ripples.push({ x: p2Left, y: s.ballY, r: 8, maxR: isSmash ? 78 : 52, color: fxColor, alpha: 0.72 });
            spawnSparks(p2Left, s.ballY, fxColor, isSmash ? 14 : 7, -1);
          }
        }

        // Anotación
        if (s.ballX + BALL_RADIUS < 0 || s.ballX - BALL_RADIUS > COURT_W) {
          const scoredLeft = s.ballX > COURT_W / 2;
          if (isDemo) {
            prepareServe(scoredLeft ? -1 : 1, true);
          } else {
            if (scoredLeft) {
              s.scoreL += 1;
              setScoreL(s.scoreL);
              s.goalFlashR = 1;
              setLastScorer('L');
              spawnSparks(COURT_W - 10, s.ballY, '#38BDF8', 22, -1);
              s.scorePopup = { text: '+1', color: '#0284C7', alpha: 1, y: COURT_H / 2 };
            } else {
              s.scoreR += 1;
              setScoreR(s.scoreR);
              s.goalFlashL = 1;
              setLastScorer('R');
              spawnSparks(10, s.ballY, '#FB7185', 22, 1);
              s.scorePopup = { text: '+1', color: '#E11D48', alpha: 1, y: COURT_H / 2 };
            }

            s.netPulse = 1;
            s.shake = 10;

            const reachedTarget =
              s.scoreL >= cfg.targetScore || s.scoreR >= cfg.targetScore;

            if (reachedTarget) {
              const winSide: 'L' | 'R' = s.scoreL >= cfg.targetScore ? 'L' : 'R';
              setWinner(winSide);
              setPhase('GAME_OVER');
              playPongWinSound(mutedRef.current);

              const prev = statsRef.current;
              onUpdateStats({
                p1Wins: winSide === 'L' ? prev.p1Wins + 1 : prev.p1Wins,
                p2Wins: winSide === 'R' ? prev.p2Wins + 1 : prev.p2Wins,
                gamesPlayed: prev.gamesPlayed + 1,
                bestRally: Math.max(prev.bestRally, s.maxRally),
              });
            } else {
              playScoreSound(scoredLeft, mutedRef.current);
              prepareServe(scoredLeft ? -1 : 1, false);
              setPhase('COUNTDOWN');
            }
          }
        }
      }

      // Decaimiento de animaciones
      s.p1Recoil *= 0.8;
      s.p2Recoil *= 0.8;
      s.p1Glow *= 0.91;
      s.p2Glow *= 0.91;
      s.shake *= 0.84;
      s.netPulse *= 0.92;
      s.goalFlashL *= 0.9;
      s.goalFlashR *= 0.9;

      // Renderizado
      const dark = darkRef.current;
      ctx.save();

      // Fondo de la mesa de tenis
      const bg = dark ? '#0D1E26' : '#EAF2F6';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, COURT_W, COURT_H);

      // Vibración sutil de impacto
      if (s.shake > 0.2) {
        ctx.translate(
          (Math.random() - 0.5) * s.shake,
          (Math.random() - 0.5) * s.shake
        );
      }

      // Líneas exteriores y línea central sutil tipo mesa profesional
      ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, COURT_H / 2);
      ctx.lineTo(COURT_W, COURT_H / 2);
      ctx.stroke();

      // Círculo central
      ctx.beginPath();
      ctx.arc(COURT_W / 2, COURT_H / 2, 68 + s.netPulse * 14, 0, Math.PI * 2);
      ctx.strokeStyle = dark
        ? `rgba(56, 189, 248, ${0.14 + s.netPulse * 0.25})`
        : `rgba(2, 132, 199, ${0.12 + s.netPulse * 0.22})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Red central segmentada
      ctx.strokeStyle = dark
        ? `rgba(226, 232, 240, ${0.28 + s.netPulse * 0.45})`
        : `rgba(30, 41, 59, ${0.18 + s.netPulse * 0.35})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 14]);
      ctx.beginPath();
      ctx.moveTo(COURT_W / 2, 16);
      ctx.lineTo(COURT_W / 2, COURT_H - 16);
      ctx.stroke();
      ctx.setLineDash([]);

      // Marcador gigante integrado y discreto dentro de la mesa
      ctx.save();
      ctx.font = '700 84px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = dark ? 'rgba(56, 189, 248, 0.13)' : 'rgba(2, 132, 199, 0.12)';
      ctx.fillText(String(s.scoreL), COURT_W / 2 - 140, COURT_H / 2 - 170);
      ctx.fillStyle = dark ? 'rgba(251, 113, 133, 0.13)' : 'rgba(225, 29, 72, 0.11)';
      ctx.fillText(String(s.scoreR), COURT_W / 2 + 140, COURT_H / 2 - 170);
      ctx.restore();

      // Destellos de gol en borde
      if (s.goalFlashL > 0.02) {
        const g = ctx.createLinearGradient(0, 0, 140, 0);
        g.addColorStop(0, `rgba(225, 29, 72, ${s.goalFlashL * 0.32})`);
        g.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 140, COURT_H);
      }
      if (s.goalFlashR > 0.02) {
        const g = ctx.createLinearGradient(COURT_W, 0, COURT_W - 140, 0);
        g.addColorStop(0, `rgba(2, 132, 199, ${s.goalFlashR * 0.32})`);
        g.addColorStop(1, 'rgba(2, 132, 199, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(COURT_W - 140, 0, 140, COURT_H);
      }

      // Ondas expansivas de impacto
      for (let i = s.ripples.length - 1; i >= 0; i--) {
        const rip = s.ripples[i];
        rip.r += (rip.maxR - rip.r) * 0.18 + 1.5;
        rip.alpha *= 0.88;
        if (rip.alpha <= 0.03) {
          s.ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.strokeStyle = rip.color;
        ctx.globalAlpha = rip.alpha;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      // Flecha de dirección de saque durante la cuenta regresiva
      if (isCountdown) {
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(251, 146, 60, 0.65)' : 'rgba(234, 88, 12, 0.55)';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(COURT_W / 2, COURT_H / 2);
        ctx.lineTo(
          COURT_W / 2 + Math.cos(s.serveAngle) * 76 * s.serveDir,
          COURT_H / 2 + Math.sin(s.serveAngle) * 76
        );
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Estela de la pelota
      for (let i = 0; i < s.trail.length; i++) {
        const pt = s.trail[i];
        const ratio = (i + 1) / s.trail.length;
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_RADIUS * ratio * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = s.isSmashBall
          ? `rgba(249, 115, 22, ${ratio * 0.34})`
          : dark
          ? `rgba(253, 186, 116, ${ratio * 0.25})`
          : `rgba(249, 115, 22, ${ratio * 0.2})`;
        ctx.fill();
        ctx.restore();
      }

      // Dibujar paletas con recoil squash/stretch
      const drawPaddle = (x: number, y: number, color: string, glowColor: string, recoil: number, glow: number, side: 'L' | 'R') => {
        const w = PADDLE_W - recoil * 4;
        const h = PADDLE_H + recoil * 12;
        const px = side === 'L' ? x - recoil * 3 : x + recoil * 3;
        const py = y - recoil * 6;
        const rad = 7;

        ctx.save();
        if (glow > 0.05) {
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = 18 * glow;
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(px, py, w, h, rad);
        ctx.fill();

        // Highlight sutil interno
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.roundRect(px + (side === 'L' ? 3 : w - 6), py + 10, 3, h - 20, 2);
        ctx.fill();
        ctx.restore();
      };

      drawPaddle(
        PADDLE_MARGIN,
        s.p1Y,
        dark ? '#38BDF8' : '#0284C7',
        '#38BDF8',
        s.p1Recoil,
        s.p1Glow,
        'L'
      );
      drawPaddle(
        COURT_W - PADDLE_MARGIN - PADDLE_W,
        s.p2Y,
        dark ? '#FB7185' : '#E11D48',
        '#FB7185',
        s.p2Recoil,
        s.p2Glow,
        'R'
      );

      // Pelota de tenis de mesa
      ctx.save();
      ctx.beginPath();
      ctx.arc(s.ballX, s.ballY, BALL_RADIUS + (s.isSmashBall ? 9 : 5), 0, Math.PI * 2);
      ctx.fillStyle = s.isSmashBall ? 'rgba(249, 115, 22, 0.28)' : 'rgba(249, 115, 22, 0.16)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(s.ballX, s.ballY, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = s.isSmashBall ? '#EA580C' : '#F97316';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(s.ballX - 3, s.ballY - 3, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 247, 237, 0.9)';
      ctx.fill();
      ctx.restore();

      // Chispas
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.alpha -= sp.decay * dt;
        if (sp.alpha <= 0.02) {
          s.sparks.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = sp.alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Popup breve de punto
      if (s.scorePopup && s.scorePopup.alpha > 0.02) {
        s.scorePopup.y -= 48 * dt;
        s.scorePopup.alpha -= 1.3 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.scorePopup.alpha);
        ctx.font = '800 30px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = s.scorePopup.color;
        ctx.fillText(s.scorePopup.text, COURT_W / 2, s.scorePopup.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [prepareServe, onUpdateStats]);

  const diffLabel =
    config.difficulty === 'easy' ? 'Fácil' : config.difficulty === 'medium' ? 'Medio' : 'Difícil';
  const p1Name = config.mode === 'cpu' ? 'Tú' : 'Jugador 1';
  const p2Name = config.mode === 'cpu' ? `CPU (${diffLabel})` : 'Jugador 2';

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
            Pong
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
            onClick={startMatch}
            className="rounded-lg bg-sky-600 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 dark:hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {phase === 'TITLE_MENU' ? 'Jugar' : 'Reiniciar'}
          </button>
        </div>
      </header>

      {/* Mesa principal */}
      <main className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col gap-4 p-3 sm:p-4 lg:flex-row lg:gap-5 lg:p-5">
        <section
          ref={wrapRef}
          className="relative flex min-h-[280px] flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#DCE6EC] dark:bg-[#081318] ring-1 ring-slate-200/85 dark:ring-sky-950/70 select-none"
        >
          <canvas
            ref={canvasRef}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="touch-none rounded-xl shadow-[0_20px_54px_-22px_rgba(15,23,42,0.28)] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)] ring-1 ring-slate-300/60 dark:ring-sky-900/60"
          />

          {/* Número de cuenta regresiva del saque */}
          {phase === 'COUNTDOWN' && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div
                key={`cd-${countdownNum}-${scoreL}-${scoreR}`}
                style={{ fontFamily: 'var(--font-display)' }}
                className="text-7xl font-extrabold text-sky-600/90 dark:text-sky-300/95 anim-mark-pop drop-shadow-sm"
              >
                {countdownNum}
              </div>
              {lastScorer && (
                <div className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Punto para {lastScorer === 'L' ? p1Name : p2Name}
                </div>
              )}
            </div>
          )}

          {/* Overlay de configuración inicial */}
          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/20 dark:bg-black/45 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-sm rounded-2xl bg-white/95 dark:bg-[#0F1C23]/95 p-6 shadow-2xl ring-1 ring-slate-200 dark:ring-sky-900/60 anim-modal-rise space-y-5">
                <div className="space-y-1 text-center">
                  <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
                    Tenis de mesa · Efecto y remates
                  </p>
                  <h1
                    style={{ fontFamily: 'var(--font-display)' }}
                    className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                  >
                    Pong
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Mueve tu paleta al golpear para dar efecto y acelerar la pelota.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Modo */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Modo de juego
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-[#091318] p-1">
                      {(
                        [
                          { value: 'cpu', label: 'Vs. CPU', icon: Bot },
                          { value: 'local', label: '2 Jugadores', icon: Users },
                        ] as Array<{ value: PongMode; label: string; icon: typeof Bot }>
                      ).map(({ value, label, icon: Icon }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setConfig((c) => ({ ...c, mode: value }))}
                          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                            config.mode === value
                              ? 'bg-white dark:bg-sky-900/50 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Dificultad solo en CPU */}
                  {config.mode === 'cpu' && (
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Nivel de la CPU
                      </span>
                      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-[#091318] p-1">
                        {(
                          [
                            { value: 'easy', label: 'Fácil' },
                            { value: 'medium', label: 'Medio' },
                            { value: 'hard', label: 'Difícil' },
                          ] as Array<{ value: PongDifficulty; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setConfig((c) => ({ ...c, difficulty: opt.value }))}
                            className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                              config.difficulty === opt.value
                                ? 'bg-white dark:bg-sky-900/50 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Puntos para ganar */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Primero en llegar a
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-[#091318] p-1">
                      {([5, 7, 11] as PongTargetScore[]).map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setConfig((c) => ({ ...c, targetScore: pts }))}
                          className={`rounded-lg py-2 text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                            config.targetScore === pts
                              ? 'bg-white dark:bg-sky-900/50 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {pts} pts
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startMatch}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Empezar partido</span>
                </button>
              </div>
            </div>
          )}

          {/* Pausa */}
          {phase === 'PAUSED' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/25 dark:bg-black/45 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#0F1C23] p-6 text-center shadow-2xl ring-1 ring-slate-200 dark:ring-sky-900/60 anim-modal-rise space-y-4">
                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold text-slate-900 dark:text-white"
                >
                  En pausa
                </h2>
                <button
                  type="button"
                  onClick={togglePause}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-700 transition-colors cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Continuar</span>
                </button>
              </div>
            </div>
          )}

          {/* Fin de partido */}
          {phase === 'GAME_OVER' && winner && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/30 dark:bg-black/50 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0F1C23] p-6 text-center shadow-2xl ring-1 ring-slate-200 dark:ring-sky-900/60 anim-modal-rise">
                <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Partido finalizado</span>
                </div>
                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  {winner === 'L' ? `¡Gana ${p1Name}!` : `¡Gana ${p2Name}!`}
                </h2>

                <div className="mt-5 grid grid-cols-3 divide-x divide-slate-200 dark:divide-sky-900/50 rounded-xl bg-slate-50 dark:bg-[#091318] py-3.5">
                  <div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                      {scoreL}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{p1Name}</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      {scoreR}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{config.mode === 'cpu' ? 'CPU' : 'J2'}</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                      {maxRallyMatch}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Mejor racha</div>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={startMatch}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-700 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Revancha</span>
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

        {/* Panel lateral compacto */}
        <aside className="flex w-full shrink-0 flex-col gap-4 rounded-2xl bg-white dark:bg-[#131B2A] p-5 shadow-[0_12px_32px_-18px_rgba(15,23,42,0.12)] dark:shadow-[0_16px_42px_-20px_rgba(0,0,0,0.65)] ring-1 ring-slate-200/85 dark:ring-slate-800 lg:w-[276px]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{config.mode === 'cpu' ? `Vs. CPU · ${diffLabel}` : '2 jugadores'}</span>
            <span className="font-mono tabular-nums">A {config.targetScore} pts</span>
          </div>

          {/* Marcador en vivo */}
          <div className="grid grid-cols-2 divide-x divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800 py-4 text-center">
            <div>
              <div className="font-mono text-4xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
                {scoreL}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                {p1Name}
              </div>
            </div>
            <div>
              <div className="font-mono text-4xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {scoreR}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                {config.mode === 'cpu' ? 'CPU' : 'Jugador 2'}
              </div>
            </div>
          </div>

          {/* Intercambio actual y récords */}
          <div className="grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-800 text-center">
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-orange-600 dark:text-orange-400">
                {rally}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Racha</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {Math.max(stats.bestRally, maxRallyMatch)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Récord</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                {stats.gamesPlayed}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Partidos</div>
            </div>
          </div>

          {/* Acciones */}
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

          {/* Guía de controles */}
          <div className="mt-auto space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                <span>{p1Name}</span>
              </span>
              <span className="font-mono text-[11px]">
                {config.mode === 'cpu' ? 'W/S · ↑/↓' : 'W / S'}
              </span>
            </div>
            {config.mode === 'local' && (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  <span>Jugador 2</span>
                </span>
                <span className="font-mono text-[11px]">↑ / ↓</span>
              </div>
            )}
            <p className="pt-1 text-[11px] text-slate-400 dark:text-slate-500">
              También puedes deslizar el dedo o arrastrar el ratón en cada lado de la mesa.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
