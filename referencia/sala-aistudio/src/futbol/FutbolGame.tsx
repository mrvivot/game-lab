import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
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
  BALL_RADIUS,
  BASE_FORMATION_BLUE,
  BASE_FORMATION_RED,
  BallState,
  FIELD_BOTTOM,
  FIELD_H,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_TOP,
  FIELD_W,
  FutbolConfig,
  FutbolDifficulty,
  FutbolPhase,
  FutbolStats,
  GOAL_BOTTOM,
  GOAL_DEPTH,
  GOAL_TOP,
  PITCH_H,
  PITCH_W,
  PitchPlayer,
  PLAYER_RADIUS,
  Team,
} from './types';
import {
  playGoalCheer,
  playKickSound,
  playPostClang,
  playSlideSound,
  playTackleSound,
  playWhistleSound,
} from './sound';

interface TurfParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  decay: number;
}

interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

interface FutbolGameProps {
  darkMode: boolean;
  muted: boolean;
  stats: FutbolStats;
  onUpdateStats: (next: FutbolStats) => void;
  onBackToHub: () => void;
  onToggleDark: () => void;
  onToggleMute: () => void;
}

function createTeamPlayers(): PitchPlayer[] {
  const list: PitchPlayer[] = [];
  BASE_FORMATION_BLUE.forEach((f) => {
    list.push({
      id: `blue-${f.role}`,
      team: 'blue',
      role: f.role,
      number: f.num,
      x: FIELD_LEFT + f.rx * FIELD_W,
      y: FIELD_TOP + f.ry * FIELD_H,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      radius: f.role === 'GK' ? PLAYER_RADIUS + 1 : PLAYER_RADIUS,
      tackleTimer: 0,
      tackleCooldown: 0,
      tackleDirX: 1,
      tackleDirY: 0,
      stunTimer: 0,
      kickAnim: 0,
    });
  });
  BASE_FORMATION_RED.forEach((f) => {
    list.push({
      id: `red-${f.role}`,
      team: 'red',
      role: f.role,
      number: f.num,
      x: FIELD_LEFT + f.rx * FIELD_W,
      y: FIELD_TOP + f.ry * FIELD_H,
      vx: 0,
      vy: 0,
      facingX: -1,
      facingY: 0,
      radius: f.role === 'GK' ? PLAYER_RADIUS + 1 : PLAYER_RADIUS,
      tackleTimer: 0,
      tackleCooldown: 0,
      tackleDirX: -1,
      tackleDirY: 0,
      stunTimer: 0,
      kickAnim: 0,
    });
  });
  return list;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function FutbolGame({
  darkMode,
  muted,
  stats,
  onUpdateStats,
  onBackToHub,
  onToggleDark,
  onToggleMute,
}: FutbolGameProps) {
  const [config, setConfig] = useState<FutbolConfig>({
    difficulty: 'medium',
    durationSec: 120,
  });
  const [phase, setPhase] = useState<FutbolPhase>('TITLE_MENU');
  const [scoreBlue, setScoreBlue] = useState(0);
  const [scoreRed, setScoreRed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(120);
  const [possession, setPossession] = useState<'attack' | 'defense'>('attack');
  const [lastGoalTeam, setLastGoalTeam] = useState<Team | null>(null);
  const [shotChargeUi, setShotChargeUi] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);

  const phaseRef = useRef(phase);
  const configRef = useRef(config);
  const mutedRef = useRef(muted);
  const statsRef = useRef(stats);

  phaseRef.current = phase;
  configRef.current = config;
  mutedRef.current = muted;
  statsRef.current = stats;

  const keysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  const simRef = useRef({
    players: createTeamPlayers(),
    ball: {
      x: PITCH_W / 2,
      y: PITCH_H / 2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: BALL_RADIUS,
      ownerId: null,
      lastTouchTeam: null,
      spinAngle: 0,
    } as BallState,
    controlledId: 'blue-FWD',
    ownerCooldown: 0,
    scoreBlue: 0,
    scoreRed: 0,
    timeLeft: 120,
    bannerTimer: 0,
    goalTeam: null as Team | null,
    netRippleL: 0,
    netRippleR: 0,
    netHitYL: PITCH_H / 2,
    netHitYR: PITCH_H / 2,
    shake: 0,
    chargingShot: false,
    shotCharge: 0,
    particles: [] as TurfParticle[],
    skids: [] as SkidMark[],
    aiDecisionTimer: 0,
    lastFrameAt: 0,
    lastClockSent: 120,
    lastPossessionSent: 'attack' as 'attack' | 'defense',
  });

  const resetPositions = useCallback((kickoffTeam: Team) => {
    const s = simRef.current;
    const fresh = createTeamPlayers();
    // Dar ligera ventaja al equipo que saca
    fresh.forEach((p) => {
      if (p.role === 'FWD' && p.team === kickoffTeam) {
        p.x = kickoffTeam === 'blue' ? PITCH_W / 2 - 22 : PITCH_W / 2 + 22;
      }
      if (p.role === 'FWD' && p.team !== kickoffTeam) {
        p.x = p.team === 'blue' ? PITCH_W / 2 - 96 : PITCH_W / 2 + 96;
      }
    });
    s.players = fresh;
    s.ball = {
      x: PITCH_W / 2,
      y: PITCH_H / 2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: BALL_RADIUS,
      ownerId: null,
      lastTouchTeam: kickoffTeam,
      spinAngle: 0,
    };
    s.controlledId = 'blue-FWD';
    s.ownerCooldown = 0.08;
    s.chargingShot = false;
    s.shotCharge = 0;
    s.skids = [];
    setShotChargeUi(0);
  }, []);

  const startMatch = useCallback(() => {
    const s = simRef.current;
    s.scoreBlue = 0;
    s.scoreRed = 0;
    s.timeLeft = configRef.current.durationSec;
    s.lastClockSent = configRef.current.durationSec;
    s.particles = [];
    s.skids = [];
    s.goalTeam = null;
    s.bannerTimer = 0.8;
    s.lastFrameAt = performance.now();

    resetPositions('blue');
    setScoreBlue(0);
    setScoreRed(0);
    setTimeLeft(configRef.current.durationSec);
    setLastGoalTeam(null);
    playWhistleSound(false, mutedRef.current);
    setPhase('KICKOFF');
  }, [resetPositions]);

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

  const spawnDust = (x: number, y: number, color: string, count: number, spread = 120) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * spread;
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3.2,
        color,
        alpha: 0.9,
        decay: 1.5 + Math.random() * 1.2,
      });
    }
  };

  const findBestTeammate = (passer: PitchPlayer, preferLong: boolean): PitchPlayer | null => {
    const mates = simRef.current.players.filter(
      (p) => p.team === passer.team && p.id !== passer.id
    );
    if (mates.length === 0) return null;

    let best: PitchPlayer | null = null;
    let bestScore = -Infinity;

    for (const m of mates) {
      const dx = m.x - passer.x;
      const dy = m.y - passer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 20) continue;

      const align = (dx / dist) * passer.facingX + (dy / dist) * passer.facingY;
      const forwardBias = passer.team === 'blue' ? dx / FIELD_W : -dx / FIELD_W;

      let score = align * 120 + forwardBias * 40;
      if (preferLong) {
        score += dist * 0.25 + (m.role === 'GK' ? -150 : 0);
      } else {
        score += (1 - Math.min(1, dist / 560)) * 95 + (m.role === 'GK' ? -60 : 0);
      }

      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }

    return best ?? mates[0];
  };

  const isPlayerTeamInPossession = (s: typeof simRef.current): boolean => {
    if (!s.ball.ownerId) return false;
    return s.ball.ownerId.startsWith('blue-');
  };

  const executePass = useCallback((passer: PitchPlayer, isLong: boolean) => {
    const s = simRef.current;
    const target = findBestTeammate(passer, isLong);
    let tx = passer.x + passer.facingX * (isLong ? 300 : 170);
    let ty = passer.y + passer.facingY * (isLong ? 300 : 170);

    if (target) {
      tx = target.x + target.vx * 0.22;
      ty = target.y + target.vy * 0.22;
    }

    const dx = tx - s.ball.x;
    const dy = ty - s.ball.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = isLong ? Math.min(600, Math.max(430, dist * 1.38)) : Math.min(540, Math.max(360, dist * 2.1));

    s.ball.ownerId = null;
    s.ball.lastTouchTeam = passer.team;
    s.ball.vx = (dx / dist) * speed;
    s.ball.vy = (dy / dist) * speed;
    s.ball.vz = isLong ? 255 : 42;
    s.ownerCooldown = 0.2;
    passer.kickAnim = 1;
    passer.facingX = dx / dist;
    passer.facingY = dy / dist;

    // Al pasar el usuario, pre-enfocar rápidamente al receptor si es compañero
    if (passer.team === 'blue' && target && target.role !== 'GK' && phaseRef.current === 'PLAYING') {
      s.controlledId = target.id;
    }

    if (phaseRef.current === 'PLAYING') {
      playKickSound(isLong ? 0.72 : 0.35, mutedRef.current);
      spawnDust(s.ball.x, s.ball.y, '#ECFDF5', isLong ? 7 : 4, 80);
    }
  }, []);

  const executeShot = useCallback((shooter: PitchPlayer, chargeRatio: number) => {
    const s = simRef.current;
    const goalX = shooter.team === 'blue' ? FIELD_RIGHT : FIELD_LEFT;
    let aimY = shooter.y + shooter.facingY * 180;
    // Asistencia leve hacia la portería rival para disparos más gratificantes
    if (Math.abs(aimY - PITCH_H / 2) > 130) {
      aimY = PITCH_H / 2 + Math.sign(aimY - PITCH_H / 2) * 52;
    } else {
      aimY = Math.max(GOAL_TOP + 12, Math.min(GOAL_BOTTOM - 12, aimY));
    }

    const dx = goalX - s.ball.x;
    const dy = aimY - s.ball.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = 570 + chargeRatio * 290;

    s.ball.ownerId = null;
    s.ball.lastTouchTeam = shooter.team;
    s.ball.vx = (dx / dist) * speed;
    s.ball.vy = (dy / dist) * speed;
    s.ball.vz = 90 + chargeRatio * 145;
    s.ownerCooldown = 0.22;
    shooter.kickAnim = 1;
    shooter.facingX = dx / dist;
    shooter.facingY = dy / dist;
    s.chargingShot = false;
    s.shotCharge = 0;
    setShotChargeUi(0);

    if (phaseRef.current === 'PLAYING') {
      s.shake = 3.5 + chargeRatio * 5;
      playKickSound(0.6 + chargeRatio * 0.4, mutedRef.current);
      spawnDust(s.ball.x, s.ball.y, '#FEF08A', 10, 140);
    }
  }, []);

  const executeStandTackle = useCallback((defender: PitchPlayer) => {
    const s = simRef.current;
    if (defender.stunTimer > 0 || defender.tackleCooldown > 0) return;

    const toBallX = s.ball.x - defender.x;
    const toBallY = s.ball.y - defender.y;
    const dist = Math.hypot(toBallX, toBallY);
    const dirX = dist > 4 ? toBallX / dist : defender.facingX;
    const dirY = dist > 4 ? toBallY / dist : defender.facingY;

    defender.facingX = dirX;
    defender.facingY = dirY;
    defender.vx = dirX * 340;
    defender.vy = dirY * 340;
    defender.tackleCooldown = 0.42;
    defender.kickAnim = 0.8;

    playTackleSound(mutedRef.current);

    if (dist <= defender.radius + s.ball.radius + 30 && s.ball.z < 20) {
      const prevOwner = s.ball.ownerId ? s.players.find((p) => p.id === s.ball.ownerId) : null;
      if (prevOwner && prevOwner.team !== defender.team) {
        prevOwner.stunTimer = 0.46;
      }
      s.ball.ownerId = defender.id;
      s.ball.lastTouchTeam = defender.team;
      s.ball.vx = 0;
      s.ball.vy = 0;
      s.ownerCooldown = 0.14;
      spawnDust(s.ball.x, s.ball.y, '#FFFFFF', 6, 95);
    }
  }, []);

  const executeSlideTackle = useCallback((defender: PitchPlayer) => {
    const s = simRef.current;
    if (defender.stunTimer > 0 || defender.tackleCooldown > 0 || defender.tackleTimer > 0) return;

    const toBallX = s.ball.x - defender.x;
    const toBallY = s.ball.y - defender.y;
    const dist = Math.hypot(toBallX, toBallY);
    const dirX = dist > 10 && dist < 170 ? toBallX / dist : defender.facingX;
    const dirY = dist > 10 && dist < 170 ? toBallY / dist : defender.facingY;

    defender.facingX = dirX;
    defender.facingY = dirY;
    defender.tackleDirX = dirX;
    defender.tackleDirY = dirY;
    defender.tackleTimer = 0.28;
    defender.tackleCooldown = 0.82;
    defender.stunTimer = 0.12;

    playSlideSound(mutedRef.current);
    spawnDust(defender.x, defender.y, '#A7F3D0', 9, 110);
  }, []);

  const switchToNearestDefender = useCallback(() => {
    const s = simRef.current;
    const candidates = s.players.filter((p) => p.team === 'blue' && p.role !== 'GK');
    candidates.sort(
      (a, b) =>
        Math.hypot(a.x - s.ball.x, a.y - s.ball.y) -
        Math.hypot(b.x - s.ball.x, b.y - s.ball.y)
    );
    const pick = candidates[0]?.id === s.controlledId && candidates[1] ? candidates[1] : candidates[0];
    if (pick) s.controlledId = pick.id;
  }, []);

  // Handlers de los 3 botones contextuales
  const triggerBtn1 = useCallback(() => {
    const s = simRef.current;
    if (phaseRef.current !== 'PLAYING') return;
    const player = s.players.find((p) => p.id === s.controlledId);
    if (!player) return;

    if (s.ball.ownerId === player.id) {
      executePass(player, false);
    } else if (isPlayerTeamInPossession(s)) {
      const owner = s.players.find((p) => p.id === s.ball.ownerId);
      if (owner) executePass(owner, false);
    } else {
      executeStandTackle(player);
    }
  }, [executePass, executeStandTackle]);

  const triggerBtn2 = useCallback(() => {
    const s = simRef.current;
    if (phaseRef.current !== 'PLAYING') return;
    const player = s.players.find((p) => p.id === s.controlledId);
    if (!player) return;

    if (s.ball.ownerId === player.id) {
      executePass(player, true);
    } else if (isPlayerTeamInPossession(s)) {
      const owner = s.players.find((p) => p.id === s.ball.ownerId);
      if (owner) executePass(owner, true);
    } else {
      executeSlideTackle(player);
    }
  }, [executePass, executeSlideTackle]);

  const pressBtn3 = useCallback(() => {
    const s = simRef.current;
    if (phaseRef.current !== 'PLAYING') return;
    const player = s.players.find((p) => p.id === s.controlledId);
    if (!player) return;

    if (s.ball.ownerId === player.id || isPlayerTeamInPossession(s)) {
      if (s.ball.ownerId && s.ball.ownerId.startsWith('blue-')) {
        s.controlledId = s.ball.ownerId;
      }
      s.chargingShot = true;
      s.shotCharge = 0.08;
      setShotChargeUi(0.08);
    } else {
      switchToNearestDefender();
    }
  }, [switchToNearestDefender]);

  const releaseBtn3 = useCallback(() => {
    const s = simRef.current;
    if (!s.chargingShot) return;
    const owner = s.ball.ownerId ? s.players.find((p) => p.id === s.ball.ownerId) : null;
    if (owner && owner.team === 'blue') {
      executeShot(owner, Math.min(1, s.shotCharge));
    } else {
      s.chargingShot = false;
      s.shotCharge = 0;
      setShotChargeUi(0);
    }
  }, [executeShot]);

  // Teclado
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      const alreadyDown = keysRef.current.has(k);
      keysRef.current.add(k);

      if (alreadyDown) return;

      if (k === 'z' || k === 'j') triggerBtn1();
      else if (k === 'x' || k === 'k') triggerBtn2();
      else if (k === 'c' || k === 'l') pressBtn3();
      else if (k === 'q' || k === 'tab') {
        e.preventDefault();
        switchToNearestDefender();
      } else if (k === 'p' || k === ' ') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') togglePause();
      } else if (k === 'r' && phaseRef.current !== 'TITLE_MENU') {
        startMatch();
      } else if (k === 'm') {
        onToggleMute();
      }
    };

    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      if (k === 'c' || k === 'l') releaseBtn3();
    };

    window.addEventListener('keydown', onDown, { passive: false });
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [triggerBtn1, triggerBtn2, pressBtn3, releaseBtn3, switchToNearestDefender, togglePause, startMatch, onToggleMute]);

  // Joystick virtual táctil para móvil
  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    joyPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoyFromPointer(e);
  };
  const updateJoyFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 4 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 4 ? Math.sin(ang) * clamped : 0;
    setJoyKnob({ x: kx, y: ky });
    joyVecRef.current = {
      x: dist > 4 ? kx / maxR : 0,
      y: dist > 4 ? ky / maxR : 0,
    };
  };
  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    updateJoyFromPointer(e);
  };
  const handleJoyEnd = () => {
    joyPointerIdRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  // Bucle principal de simulación 60fps
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const pad = 16;
      const availW = Math.max(300, rect.width - pad);
      const availH = Math.max(190, rect.height - pad);
      const aspect = PITCH_W / PITCH_H;

      let cssW = availW;
      let cssH = cssW / aspect;
      if (cssH > availH) {
        cssH = availH;
        cssW = cssH * aspect;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(PITCH_W * dpr);
      canvas.height = Math.round(PITCH_H * dpr);
      canvas.style.width = `${Math.floor(cssW)}px`;
      canvas.style.height = `${Math.floor(cssH)}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const getHomeSpot = (p: PitchPlayer, ballX: number, ballY: number): { x: number; y: number } => {
      const form = p.team === 'blue' ? BASE_FORMATION_BLUE : BASE_FORMATION_RED;
      const f = form.find((x) => x.role === p.role) ?? form[0];
      const baseX = FIELD_LEFT + f.rx * FIELD_W;
      const baseY = FIELD_TOP + f.ry * FIELD_H;
      const bxNorm = (ballX - FIELD_LEFT) / FIELD_W;
      const byNorm = (ballY - FIELD_TOP) / FIELD_H;

      if (p.role === 'GK') {
        const clampedY = Math.max(GOAL_TOP + 16, Math.min(GOAL_BOTTOM - 16, ballY));
        return { x: baseX, y: clampedY };
      }

      const shiftX = (bxNorm - 0.5) * 190;
      const shiftY = (byNorm - 0.5) * 105;
      const attackPush =
        p.team === 'blue'
          ? isPlayerTeamInPossession(simRef.current)
            ? 75
            : -45
          : simRef.current.ball.ownerId?.startsWith('red-')
          ? -75
          : 45;

      return {
        x: Math.max(FIELD_LEFT + 60, Math.min(FIELD_RIGHT - 60, baseX + shiftX + attackPush)),
        y: Math.max(FIELD_TOP + 34, Math.min(FIELD_BOTTOM - 34, baseY + shiftY)),
      };
    };

    const tick = (now: number) => {
      const s = simRef.current;
      if (!s.lastFrameAt) s.lastFrameAt = now;
      const dt = Math.min(0.033, (now - s.lastFrameAt) / 1000);
      s.lastFrameAt = now;

      const curPhase = phaseRef.current;
      const cfg = configRef.current;
      const isDemo = curPhase === 'TITLE_MENU';
      const isPlaying = curPhase === 'PLAYING';

      // Banners temporales
      if (curPhase === 'KICKOFF') {
        s.bannerTimer -= dt;
        if (s.bannerTimer <= 0) setPhase('PLAYING');
      } else if (curPhase === 'GOAL') {
        s.bannerTimer -= dt;
        if (s.bannerTimer <= 0) {
          if (s.timeLeft <= 0) {
            setPhase('GAME_OVER');
          } else {
            resetPositions(s.goalTeam === 'blue' ? 'red' : 'blue');
            s.goalTeam = null;
            setLastGoalTeam(null);
            s.bannerTimer = 0.72;
            playWhistleSound(false, mutedRef.current);
            setPhase('KICKOFF');
          }
        }
      }

      // Cronómetro
      if (isPlaying) {
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        if (Math.abs(s.timeLeft - s.lastClockSent) >= 0.45 || s.timeLeft === 0) {
          s.lastClockSent = s.timeLeft;
          setTimeLeft(s.timeLeft);
        }
        if (s.timeLeft <= 0) {
          playWhistleSound(true, mutedRef.current);
          setPhase('GAME_OVER');
          const prev = statsRef.current;
          onUpdateStats({
            wins: s.scoreBlue > s.scoreRed ? prev.wins + 1 : prev.wins,
            draws: s.scoreBlue === s.scoreRed ? prev.draws + 1 : prev.draws,
            losses: s.scoreBlue < s.scoreRed ? prev.losses + 1 : prev.losses,
            goalsScored: prev.goalsScored + s.scoreBlue,
            matchesPlayed: prev.matchesPlayed + 1,
          });
        }
      }

      // Carga de remate
      if (isPlaying && s.chargingShot) {
        s.shotCharge = Math.min(1, s.shotCharge + dt * 1.45);
        setShotChargeUi(s.shotCharge);
      }

      // Actualizar cooldowns y jugadores
      if (isPlaying || isDemo) {
        s.ownerCooldown = Math.max(0, s.ownerCooldown - dt);
        s.aiDecisionTimer -= dt;
        const ball = s.ball;

        const difficultySpeed =
          cfg.difficulty === 'easy' ? 0.8 : cfg.difficulty === 'medium' ? 0.94 : 1.07;

        const redChaser = s.players
          .filter((p) => p.team === 'red' && p.role !== 'GK')
          .sort(
            (a, b) =>
              Math.hypot(a.x - ball.x, a.y - ball.y) -
              Math.hypot(b.x - ball.x, b.y - ball.y)
          )[0];

        const blueAutoChaser = s.players
          .filter((p) => p.team === 'blue' && p.role !== 'GK' && p.id !== s.controlledId)
          .sort(
            (a, b) =>
              Math.hypot(a.x - ball.x, a.y - ball.y) -
              Math.hypot(b.x - ball.x, b.y - ball.y)
          )[0];

        // En demo, ambos equipos corren con IA
        const blueDemoChaser = isDemo
          ? s.players
              .filter((p) => p.team === 'blue' && p.role !== 'GK')
              .sort(
                (a, b) =>
                  Math.hypot(a.x - ball.x, a.y - ball.y) -
                  Math.hypot(b.x - ball.x, b.y - ball.y)
              )[0]
          : null;

        for (const p of s.players) {
          p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
          p.stunTimer = Math.max(0, p.stunTimer - dt);
          p.kickAnim = Math.max(0, p.kickAnim - dt * 4.5);

          // Ejecución de barrida
          if (p.tackleTimer > 0) {
            p.tackleTimer = Math.max(0, p.tackleTimer - dt);
            const slideSpeed = 410;
            const prevX = p.x;
            const prevY = p.y;
            p.x += p.tackleDirX * slideSpeed * dt;
            p.y += p.tackleDirY * slideSpeed * dt;

            s.skids.push({ x1: prevX, y1: prevY, x2: p.x, y2: p.y, alpha: 0.42 });
            if (s.skids.length > 55) s.skids.shift();

            // Robo de balón durante barrida
            const dBall = Math.hypot(ball.x - p.x, ball.y - p.y);
            if (dBall <= p.radius + ball.radius + 14 && ball.z < 18) {
              const prevOwner = ball.ownerId ? s.players.find((pl) => pl.id === ball.ownerId) : null;
              if (!prevOwner || prevOwner.team !== p.team) {
                if (prevOwner) prevOwner.stunTimer = 0.65;
                ball.ownerId = null;
                ball.lastTouchTeam = p.team;
                ball.vx = p.tackleDirX * 260;
                ball.vy = p.tackleDirY * 260;
                ball.vz = 32;
                s.ownerCooldown = 0.16;
                spawnDust(ball.x, ball.y, '#FFFFFF', 8, 120);
              }
            }
          } else if (p.stunTimer > 0) {
            p.vx *= 0.85;
            p.vy *= 0.85;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
          } else if (!isDemo && p.id === s.controlledId) {
            // Control manual del jugador
            let ix = joyVecRef.current.x;
            let iy = joyVecRef.current.y;
            const keys = keysRef.current;
            if (keys.has('w') || keys.has('arrowup')) iy -= 1;
            if (keys.has('s') || keys.has('arrowdown')) iy += 1;
            if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
            if (keys.has('d') || keys.has('arrowright')) ix += 1;

            const mag = Math.hypot(ix, iy);
            const maxSpd = ball.ownerId === p.id ? 218 : 244;
            if (mag > 0.08) {
              const nx = ix / Math.max(1, mag);
              const ny = iy / Math.max(1, mag);
              p.vx = nx * maxSpd;
              p.vy = ny * maxSpd;
              p.facingX = nx;
              p.facingY = ny;
            } else {
              p.vx *= 0.72;
              p.vy *= 0.72;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
          } else {
            // IA para arqueros, compañeros y rivales
            const hasBall = ball.ownerId === p.id;
            const isRed = p.team === 'red';
            const teamMul = isRed ? difficultySpeed : 0.96;

            if (p.role === 'GK') {
              const home = getHomeSpot(p, ball.x, ball.y);
              const targetX =
                ball.ownerId === p.id
                  ? home.x
                  : Math.abs(ball.x - home.x) < 120 && !ball.ownerId && ball.z < 20
                  ? ball.x
                  : home.x;
              const dx = targetX - p.x;
              const dy = home.y - p.y;
              const dist = Math.hypot(dx, dy);
              const spd = 215 * teamMul;
              if (dist > 4) {
                p.vx = (dx / dist) * Math.min(spd, dist * 7);
                p.vy = (dy / dist) * Math.min(spd, dist * 7);
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.facingX = isRed ? -1 : 1;
                p.facingY = 0;
              }
              if (hasBall && s.aiDecisionTimer <= 0) {
                executePass(p, Math.random() < 0.55);
              }
            } else if (hasBall) {
              // Atacar portería contraria
              const goalX = isRed ? FIELD_LEFT : FIELD_RIGHT;
              const dx = goalX - p.x;
              const dy = PITCH_H / 2 - p.y;
              const distGoal = Math.hypot(dx, dy);
              const spd = 200 * teamMul;
              p.vx = (dx / distGoal) * spd;
              p.vy = (dy / distGoal) * spd;
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.facingX = dx / distGoal;
              p.facingY = dy / distGoal;

              if (s.aiDecisionTimer <= 0) {
                if (distGoal < 245 && Math.random() < (isRed ? 0.55 : 0.4)) {
                  executeShot(p, 0.35 + Math.random() * 0.5);
                } else if (Math.random() < 0.28) {
                  executePass(p, Math.random() < 0.35);
                }
              }
            } else {
              // Perseguir balón o mantener formación
              const shouldChase =
                (isRed && p.id === redChaser?.id) ||
                (isDemo && !isRed && p.id === blueDemoChaser?.id) ||
                (!isDemo && !isRed && !isPlayerTeamInPossession(s) && p.id === blueAutoChaser?.id && Math.hypot(p.x - ball.x, p.y - ball.y) < 165);

              const target = shouldChase ? { x: ball.x, y: ball.y } : getHomeSpot(p, ball.x, ball.y);
              const dx = target.x - p.x;
              const dy = target.y - p.y;
              const dist = Math.hypot(dx, dy);
              const spd = (shouldChase ? 212 : 178) * teamMul;

              if (dist > 6) {
                p.vx = (dx / dist) * Math.min(spd, dist * 5);
                p.vy = (dy / dist) * Math.min(spd, dist * 5);
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.facingX = dx / dist;
                p.facingY = dy / dist;
              } else {
                p.vx *= 0.8;
                p.vy *= 0.8;
              }

              // Intento de robo rival
              if (
                shouldChase &&
                isRed &&
                ball.ownerId?.startsWith('blue-') &&
                dist < p.radius + ball.radius + 20 &&
                p.tackleCooldown <= 0 &&
                s.aiDecisionTimer <= 0
              ) {
                const tackleChance =
                  cfg.difficulty === 'easy' ? 0.16 : cfg.difficulty === 'medium' ? 0.32 : 0.48;
                if (Math.random() < tackleChance) {
                  if (Math.random() < 0.25) executeSlideTackle(p);
                  else executeStandTackle(p);
                }
              }
            }
          }

          // Mantener dentro del perímetro del estadio
          p.x = Math.max(FIELD_LEFT + p.radius - 2, Math.min(FIELD_RIGHT - p.radius + 2, p.x));
          p.y = Math.max(FIELD_TOP + p.radius - 2, Math.min(FIELD_BOTTOM - p.radius + 2, p.y));
        }

        if (s.aiDecisionTimer <= 0) {
          s.aiDecisionTimer = cfg.difficulty === 'easy' ? 0.48 : cfg.difficulty === 'medium' ? 0.32 : 0.22;
        }

        // Separación suave entre jugadores para que no se encimen
        for (let i = 0; i < s.players.length; i++) {
          for (let j = i + 1; j < s.players.length; j++) {
            const a = s.players[i];
            const b = s.players[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = a.radius + b.radius + 1;
            if (d > 0.01 && d < minD) {
              const push = (minD - d) * 0.5;
              const nx = dx / d;
              const ny = dy / d;
              a.x -= nx * push;
              a.y -= ny * push;
              b.x += nx * push;
              b.y += ny * push;
            }
          }
        }

        // Física del balón
        if (ball.ownerId) {
          const owner = s.players.find((p) => p.id === ball.ownerId);
          if (!owner || owner.stunTimer > 0) {
            ball.ownerId = null;
          } else {
            const targetX = owner.x + owner.facingX * (owner.radius + ball.radius + 1.5);
            const targetY = owner.y + owner.facingY * (owner.radius + ball.radius + 1.5);
            ball.x += (targetX - ball.x) * Math.min(1, dt * 22);
            ball.y += (targetY - ball.y) * Math.min(1, dt * 22);
            ball.z = 0;
            ball.vz = 0;
            ball.vx = owner.vx;
            ball.vy = owner.vy;
            ball.spinAngle += Math.hypot(owner.vx, owner.vy) * dt * 0.055;
          }
        } else {
          // Movimiento libre en 3D (x, y, z)
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.z += ball.vz * dt;
          ball.vz -= 690 * dt; // Gravedad

          if (ball.z <= 0) {
            ball.z = 0;
            if (Math.abs(ball.vz) > 85) {
              ball.vz = -ball.vz * 0.44;
            } else {
              ball.vz = 0;
            }
            ball.vx *= 0.965;
            ball.vy *= 0.965;
          } else {
            ball.vx *= 0.99;
            ball.vy *= 0.99;
          }

          ball.spinAngle += Math.hypot(ball.vx, ball.vy) * dt * 0.04;

          // Verificar posesión o atajada
          if (s.ownerCooldown <= 0 && ball.z < 20) {
            for (const p of s.players) {
              if (p.stunTimer > 0 || p.tackleTimer > 0) continue;
              const d = Math.hypot(ball.x - p.x, ball.y - p.y);
              if (d <= p.radius + ball.radius + 4) {
                const ballSpd = Math.hypot(ball.vx, ball.vy);
                if (p.role === 'GK' && ballSpd > 380) {
                  // Atajada espectacular del arquero con rebote
                  const nx = (ball.x - p.x) / Math.max(1, d);
                  const ny = (ball.y - p.y) / Math.max(1, d);
                  ball.vx = nx * ballSpd * 0.52;
                  ball.vy = ny * ballSpd * 0.52;
                  ball.vz = 90;
                  s.ownerCooldown = 0.2;
                  s.shake = 4.5;
                  if (isPlaying) playTackleSound(mutedRef.current);
                  spawnDust(ball.x, ball.y, '#FFFFFF', 8, 120);
                } else {
                  ball.ownerId = p.id;
                  ball.lastTouchTeam = p.team;
                  s.ownerCooldown = 0.14;
                  if (!isDemo && p.team === 'blue' && p.role !== 'GK') {
                    s.controlledId = p.id;
                  }
                }
                break;
              }
            }
          }
        }

        // Límites de cancha (paredes tipo fútbol 5 + arcos abiertos)
        if (ball.y - ball.radius < FIELD_TOP) {
          ball.y = FIELD_TOP + ball.radius;
          ball.vy = Math.abs(ball.vy) * 0.72;
        } else if (ball.y + ball.radius > FIELD_BOTTOM) {
          ball.y = FIELD_BOTTOM - ball.radius;
          ball.vy = -Math.abs(ball.vy) * 0.72;
        }

        const inGoalY = ball.y > GOAL_TOP + 6 && ball.y < GOAL_BOTTOM - 6;

        // Postes metálicos
        const posts = [
          { x: FIELD_LEFT, y: GOAL_TOP },
          { x: FIELD_LEFT, y: GOAL_BOTTOM },
          { x: FIELD_RIGHT, y: GOAL_TOP },
          { x: FIELD_RIGHT, y: GOAL_BOTTOM },
        ];
        for (const post of posts) {
          const dx = ball.x - post.x;
          const dy = ball.y - post.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.01 && d < ball.radius + 6) {
            const nx = dx / d;
            const ny = dy / d;
            ball.x = post.x + nx * (ball.radius + 7);
            ball.y = post.y + ny * (ball.radius + 7);
            const dot = ball.vx * nx + ball.vy * ny;
            ball.vx = (ball.vx - 2 * dot * nx) * 0.78;
            ball.vy = (ball.vy - 2 * dot * ny) * 0.78;
            ball.ownerId = null;
            s.shake = 6;
            if (isPlaying) playPostClang(mutedRef.current);
            spawnDust(post.x, post.y, '#F8FAFC', 8, 130);
          }
        }

        // Detección de GOL
        if (inGoalY && ball.x < FIELD_LEFT - 10) {
          s.netRippleL = 1;
          s.netHitYL = ball.y;
          if (isDemo) {
            resetPositions('blue');
          } else {
            s.scoreRed += 1;
            setScoreRed(s.scoreRed);
            s.goalTeam = 'red';
            setLastGoalTeam('red');
            s.bannerTimer = 1.65;
            s.shake = 10;
            playGoalCheer(false, mutedRef.current);
            playWhistleSound(true, mutedRef.current);
            spawnDust(FIELD_LEFT, ball.y, '#FB7185', 22, 180);
            setPhase('GOAL');
          }
        } else if (inGoalY && ball.x > FIELD_RIGHT + 10) {
          s.netRippleR = 1;
          s.netHitYR = ball.y;
          if (isDemo) {
            resetPositions('red');
          } else {
            s.scoreBlue += 1;
            setScoreBlue(s.scoreBlue);
            s.goalTeam = 'blue';
            setLastGoalTeam('blue');
            s.bannerTimer = 1.65;
            s.shake = 10;
            playGoalCheer(true, mutedRef.current);
            playWhistleSound(true, mutedRef.current);
            spawnDust(FIELD_RIGHT, ball.y, '#60A5FA', 26, 200);
            setPhase('GOAL');
          }
        } else if (!inGoalY) {
          if (ball.x - ball.radius < FIELD_LEFT) {
            ball.x = FIELD_LEFT + ball.radius;
            ball.vx = Math.abs(ball.vx) * 0.72;
          } else if (ball.x + ball.radius > FIELD_RIGHT) {
            ball.x = FIELD_RIGHT - ball.radius;
            ball.vx = -Math.abs(ball.vx) * 0.72;
          }
        }

        // Actualizar estado visual de los 3 botones (ataque vs defensa)
        const nextPoss: 'attack' | 'defense' = isPlayerTeamInPossession(s) ? 'attack' : 'defense';
        if (nextPoss !== s.lastPossessionSent) {
          s.lastPossessionSent = nextPoss;
          setPossession(nextPoss);
          if (nextPoss === 'defense' && s.chargingShot) {
            s.chargingShot = false;
            s.shotCharge = 0;
            setShotChargeUi(0);
          }
        }
      }

      // Decaimiento de efectos visuales
      s.netRippleL *= 0.9;
      s.netRippleR *= 0.9;
      s.shake *= 0.84;

      // Renderizado del estadio
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Contorno exterior del estadio
      ctx.fillStyle = '#145332';
      ctx.fillRect(0, 0, PITCH_W, PITCH_H);

      // Franjas de césped cortado
      const stripeCount = 10;
      const stripeW = FIELD_W / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#1F854C' : '#1B7944';
        ctx.fillRect(FIELD_LEFT + i * stripeW, FIELD_TOP, stripeW + 1, FIELD_H);
      }

      // Líneas blancas del campo
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.lineWidth = 3;
      ctx.strokeRect(FIELD_LEFT, FIELD_TOP, FIELD_W, FIELD_H);

      // Línea central
      ctx.beginPath();
      ctx.moveTo(PITCH_W / 2, FIELD_TOP);
      ctx.lineTo(PITCH_W / 2, FIELD_BOTTOM);
      ctx.stroke();

      // Círculo central
      ctx.beginPath();
      ctx.arc(PITCH_W / 2, PITCH_H / 2, 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(PITCH_W / 2, PITCH_H / 2, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Áreas de penal
      const boxW = 128;
      const boxH = 260;
      ctx.strokeRect(FIELD_LEFT, PITCH_H / 2 - boxH / 2, boxW, boxH);
      ctx.strokeRect(FIELD_RIGHT - boxW, PITCH_H / 2 - boxH / 2, boxW, boxH);

      // Puntos penales
      [FIELD_LEFT + 94, FIELD_RIGHT - 94].forEach((px) => {
        ctx.beginPath();
        ctx.arc(px, PITCH_H / 2, 3.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Porterías con red y ondulación
      const drawGoal = (side: 'L' | 'R', ripple: number, hitY: number) => {
        const x0 = side === 'L' ? FIELD_LEFT : FIELD_RIGHT;
        const dir = side === 'L' ? -1 : 1;
        const bulge = ripple * 16 * dir;

        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(x0, GOAL_TOP);
        ctx.lineTo(x0 + GOAL_DEPTH * dir, GOAL_TOP);
        ctx.quadraticCurveTo(x0 + GOAL_DEPTH * dir + bulge, hitY, x0 + GOAL_DEPTH * dir, GOAL_BOTTOM);
        ctx.lineTo(x0, GOAL_BOTTOM);
        ctx.closePath();
        ctx.fill();

        // Malla de la red
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 1.2;
        for (let y = GOAL_TOP + 12; y < GOAL_BOTTOM; y += 16) {
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x0 + GOAL_DEPTH * dir + (ripple * 8 * dir * Math.exp(-Math.abs(y - hitY) / 40)), y);
          ctx.stroke();
        }
        for (let k = 1; k <= 3; k++) {
          const nx = x0 + (GOAL_DEPTH / 3) * k * dir;
          ctx.beginPath();
          ctx.moveTo(nx, GOAL_TOP);
          ctx.quadraticCurveTo(nx + bulge * (k / 3), hitY, nx, GOAL_BOTTOM);
          ctx.stroke();
        }

        // Postes
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x0, GOAL_TOP);
        ctx.lineTo(x0 + GOAL_DEPTH * dir, GOAL_TOP);
        ctx.lineTo(x0 + GOAL_DEPTH * dir, GOAL_BOTTOM);
        ctx.lineTo(x0, GOAL_BOTTOM);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        [GOAL_TOP, GOAL_BOTTOM].forEach((gy) => {
          ctx.beginPath();
          ctx.arc(x0, gy, 5.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      };

      drawGoal('L', s.netRippleL, s.netHitYL);
      drawGoal('R', s.netRippleR, s.netHitYR);

      // Marcas de barrida en el césped
      for (let i = s.skids.length - 1; i >= 0; i--) {
        const sk = s.skids[i];
        sk.alpha -= dt * 0.25;
        if (sk.alpha <= 0.02) {
          s.skids.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(12, 54, 30, ${sk.alpha})`;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sk.x1, sk.y1);
        ctx.lineTo(sk.x2, sk.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Jugadores
      for (const p of s.players) {
        const isControlled = !isDemo && p.id === s.controlledId;
        const isBlue = p.team === 'blue';

        // Anillo del jugador controlado
        if (isControlled) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Pequeña flecha de dirección de pase / disparo
          if (s.ball.ownerId === p.id) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(p.x + p.facingX * (p.radius + 10), p.y + p.facingY * (p.radius + 10));
            ctx.lineTo(p.x + p.facingX * (p.radius + 54), p.y + p.facingY * (p.radius + 54));
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Arco de potencia al cargar remate
          if (s.chargingShot && s.ball.ownerId === p.id) {
            ctx.beginPath();
            ctx.arc(
              p.x,
              p.y,
              p.radius + 13,
              -Math.PI / 2,
              -Math.PI / 2 + Math.PI * 2 * Math.min(1, s.shotCharge)
            );
            ctx.strokeStyle = s.shotCharge > 0.72 ? '#F97316' : '#FACC15';
            ctx.lineWidth = 4.5;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
          ctx.restore();
        }

        // Sombra en el suelo
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 5, p.radius * 0.96, p.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Cuerpo / camiseta
        const stretch = p.tackleTimer > 0 ? 1.25 : 1 + p.kickAnim * 0.08;
        ctx.save();
        ctx.translate(p.x, p.y);
        const angle = Math.atan2(p.facingY, p.facingX);
        ctx.rotate(angle);
        ctx.scale(stretch, p.tackleTimer > 0 ? 0.78 : 1);

        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fillStyle =
          p.role === 'GK'
            ? isBlue
              ? '#0EA5E9'
              : '#F59E0B'
            : isBlue
            ? '#2563EB'
            : '#E11D48';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = p.stunTimer > 0 ? '#94A3B8' : '#FFFFFF';
        ctx.stroke();

        // Visor frontal (indica hacia dónde mira)
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.beginPath();
        ctx.arc(p.radius * 0.65, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Número de camiseta legible
        ctx.save();
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(String(p.number), p.x, p.y + 0.5);
        ctx.restore();
      }

      // Sombra del balón (se separa según altura z)
      const ball = s.ball;
      const scale = 1 + ball.z * 0.0085;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(
        ball.x + 2,
        ball.y + 4,
        ball.radius * Math.max(0.55, 1 - ball.z * 0.004),
        ball.radius * 0.65 * Math.max(0.55, 1 - ball.z * 0.004),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      // Balón de fútbol
      const drawBy = ball.y - ball.z * 0.68;
      ctx.save();
      ctx.translate(ball.x, drawBy);
      ctx.scale(scale, scale);
      ctx.rotate(ball.spinAngle);

      ctx.beginPath();
      ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();

      // Parche pentágono clásico
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ball.radius * 0.62, 0, ball.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-ball.radius * 0.62, 0, ball.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Partículas de césped/chispas
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        pt.alpha -= pt.decay * dt;
        if (pt.alpha <= 0.02) {
          s.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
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
  }, [executePass, executeShot, executeStandTackle, executeSlideTackle, resetPositions, onUpdateStats]);

  const diffLabel =
    config.difficulty === 'easy' ? 'Fácil' : config.difficulty === 'medium' ? 'Medio' : 'Difícil';

  const isAttack = possession === 'attack';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F4F5F7] dark:bg-[#0B0F17] transition-colors duration-200">
      {/* Cabecera de 3 zonas */}
      <header className="flex shrink-0 items-center justify-between gap-6 border-b border-slate-200/85 dark:border-slate-800/90 bg-white/85 dark:bg-[#0F172A]/85 px-5 py-2.5 backdrop-blur-sm">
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
            Fútbol 5
          </span>
        </div>

        {/* Marcador integrado en barra superior durante el partido */}
        {phase !== 'TITLE_MENU' ? (
          <div className="flex items-center gap-4 font-mono text-sm font-semibold tabular-nums">
            <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600 dark:bg-blue-400" />
              <span>AZUL {scoreBlue}</span>
            </span>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              {formatClock(timeLeft)}
            </span>
            <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <span>{scoreRed} ROJO</span>
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600 dark:bg-rose-400" />
            </span>
          </div>
        ) : (
          <div className="hidden sm:block text-xs font-medium text-slate-500 dark:text-slate-400">
            Vista cenital · 5 vs 5
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {phase === 'PLAYING' || phase === 'PAUSED' ? (
            <button
              type="button"
              onClick={togglePause}
              aria-label={phase === 'PAUSED' ? 'Reanudar' : 'Pausar'}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {phase === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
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
            className="rounded-lg bg-emerald-600 dark:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {phase === 'TITLE_MENU' ? 'Jugar' : 'Reiniciar'}
          </button>
        </div>
      </header>

      {/* Cancha horizontal principal */}
      <main className="relative flex min-h-0 flex-1 flex-col gap-3 p-2.5 sm:p-4">
        <section
          ref={wrapRef}
          className="relative flex min-h-[200px] flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#103D25] ring-1 ring-emerald-950/50 shadow-inner select-none"
        >
          <canvas
            ref={canvasRef}
            className="rounded-xl shadow-[0_18px_50px_-20px_rgba(0,0,0,0.55)]"
          />

          {/* Banner de Inicio / Saque */}
          {phase === 'KICKOFF' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                style={{ fontFamily: 'var(--font-display)' }}
                className="rounded-2xl bg-slate-950/65 px-7 py-3 text-3xl font-extrabold tracking-tight text-white backdrop-blur-sm anim-mark-pop"
              >
                ¡Saque!
              </div>
            </div>
          )}

          {/* Banner de GOL */}
          {phase === 'GOAL' && lastGoalTeam && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                style={{ fontFamily: 'var(--font-display)' }}
                className={`rounded-2xl px-9 py-4 text-center shadow-2xl backdrop-blur-sm anim-mark-pop ${
                  lastGoalTeam === 'blue' ? 'bg-blue-600/92 text-white' : 'bg-rose-600/92 text-white'
                }`}
              >
                <div className="text-5xl font-extrabold tracking-tight">¡GOL!</div>
                <div className="mt-1 text-sm font-semibold opacity-90">
                  {lastGoalTeam === 'blue' ? 'Equipo Azul' : 'Equipo Rojo'}
                </div>
              </div>
            </div>
          )}

          {/* Menú inicial sobre el partido demo en vivo */}
          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-md rounded-2xl bg-white/95 dark:bg-[#0F1E17]/95 p-6 shadow-2xl ring-1 ring-slate-200 dark:ring-emerald-900/60 anim-modal-rise space-y-5">
                <div className="space-y-1 text-center">
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Cancha horizontal · 5 vs 5
                  </p>
                  <h1
                    style={{ fontFamily: 'var(--font-display)' }}
                    className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                  >
                    Fútbol 5
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Ataca con pase corto, pase largo y remate. Defiende quitando y barriendo.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Dificultad rival
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-[#0A1410] p-1">
                      {(
                        [
                          { value: 'easy', label: 'Fácil' },
                          { value: 'medium', label: 'Medio' },
                          { value: 'hard', label: 'Difícil' },
                        ] as Array<{ value: FutbolDifficulty; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setConfig((c) => ({ ...c, difficulty: opt.value }))}
                          className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                            config.difficulty === opt.value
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
                      Duración del partido
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-[#0A1410] p-1">
                      {([90, 120, 180] as Array<90 | 120 | 180>).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setConfig((c) => ({ ...c, durationSec: sec }))}
                          className={`rounded-lg py-2 text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                            config.durationSec === sec
                              ? 'bg-white dark:bg-emerald-900/50 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {formatClock(sec)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Resumen rápido de los 3 botones */}
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-[#0A1410] p-3 text-center text-[11px] text-slate-600 dark:text-slate-300">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">Pase corto / Quitar</div>
                    <div className="font-mono text-slate-400">Z / J</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">Pase largo / Barrer</div>
                    <div className="font-mono text-slate-400">X / K</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">Remate / Cambiar</div>
                    <div className="font-mono text-slate-400">C / L</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startMatch}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Empezar partido</span>
                </button>
              </div>
            </div>
          )}

          {/* Pausa */}
          {phase === 'PAUSED' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#0F1E17] p-6 text-center shadow-2xl ring-1 ring-slate-200 dark:ring-emerald-900/60 anim-modal-rise space-y-4">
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

          {/* Final del partido */}
          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px] anim-backdrop-fade">
              <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0F1E17] p-6 text-center shadow-2xl ring-1 ring-slate-200 dark:ring-emerald-900/60 anim-modal-rise">
                <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Final del partido · {diffLabel}</span>
                </div>
                <h2
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  {scoreBlue > scoreRed
                    ? '¡Victoria azul!'
                    : scoreBlue < scoreRed
                    ? 'Gana el equipo rojo'
                    : 'Empate'}
                </h2>

                <div className="mt-5 grid grid-cols-3 divide-x divide-slate-200 dark:divide-emerald-900/50 rounded-xl bg-slate-50 dark:bg-[#0A1410] py-3.5">
                  <div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                      {scoreBlue}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Azul</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      {scoreRed}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Rojo</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {stats.wins}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Victorias</div>
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={startMatch}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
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
                      Ajustes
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

        {/* Barra inferior de controles: Joystick / Teclas + Los 3 botones contextuales */}
        <section className="mx-auto flex w-full max-w-5xl shrink-0 items-center justify-between gap-4 rounded-2xl bg-white dark:bg-[#131B2A] px-4 py-3 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.16)] dark:shadow-[0_14px_34px_-18px_rgba(0,0,0,0.65)] ring-1 ring-slate-200/85 dark:ring-slate-800">
          {/* Izquierda: Joystick virtual táctil + guía teclado en desktop */}
          <div className="flex items-center gap-4">
            <div
              ref={joyBaseRef}
              onPointerDown={handleJoyStart}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyEnd}
              onPointerCancel={handleJoyEnd}
              className="relative flex h-16 w-16 touch-none items-center justify-center rounded-full bg-slate-100 dark:bg-[#0B121F] ring-1 ring-slate-200 dark:ring-slate-700 cursor-grab active:cursor-grabbing"
              aria-label="Joystick de movimiento"
            >
              <div
                className="h-7 w-7 rounded-full bg-slate-700 dark:bg-slate-300 shadow-sm pointer-events-none"
                style={{
                  transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)`,
                }}
              />
            </div>

            <div className="hidden md:block text-xs text-slate-500 dark:text-slate-400">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {isAttack ? 'En ataque' : 'En defensa'}
              </div>
              <div className="mt-0.5">WASD o flechas para mover</div>
            </div>
          </div>

          {/* Derecha: Exactamente los 3 botones pedidos */}
          <div className="grid flex-1 max-w-xl grid-cols-3 gap-2 sm:gap-3">
            {/* Botón 1: Pase corto / Quitar */}
            <button
              type="button"
              onClick={triggerBtn1}
              className={`flex flex-col items-center justify-center rounded-xl px-2 py-2.5 sm:py-3 text-white shadow-sm active:scale-[0.96] transition-all cursor-pointer select-none ${
                isAttack
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600'
              }`}
            >
              <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
                {isAttack ? 'Pase corto' : 'Quitar'}
              </span>
              <span className="mt-0.5 font-mono text-[10px] opacity-80">Z / J</span>
            </button>

            {/* Botón 2: Pase largo / Barrer */}
            <button
              type="button"
              onClick={triggerBtn2}
              className={`flex flex-col items-center justify-center rounded-xl px-2 py-2.5 sm:py-3 text-white shadow-sm active:scale-[0.96] transition-all cursor-pointer select-none ${
                isAttack
                  ? 'bg-sky-600 hover:bg-sky-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
                {isAttack ? 'Pase largo' : 'Barrer'}
              </span>
              <span className="mt-0.5 font-mono text-[10px] opacity-80">X / K</span>
            </button>

            {/* Botón 3: Remate / Cambiar */}
            <button
              type="button"
              onPointerDown={pressBtn3}
              onPointerUp={releaseBtn3}
              onPointerLeave={releaseBtn3}
              onPointerCancel={releaseBtn3}
              className={`relative flex flex-col items-center justify-center overflow-hidden rounded-xl px-2 py-2.5 sm:py-3 text-white shadow-sm active:scale-[0.96] transition-all cursor-pointer select-none ${
                isAttack
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {isAttack && shotChargeUi > 0.05 && (
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 bg-amber-400/45 transition-[width] duration-75"
                  style={{ width: `${Math.round(shotChargeUi * 100)}%` }}
                />
              )}
              <span className="relative text-xs sm:text-sm font-bold whitespace-nowrap">
                {isAttack ? 'Remate' : 'Cambiar'}
              </span>
              <span className="relative mt-0.5 font-mono text-[10px] opacity-80">C / L</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
