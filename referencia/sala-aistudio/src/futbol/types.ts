export type Team = 'blue' | 'red';
export type PlayerRole = 'GK' | 'DEF' | 'MID_TOP' | 'MID_BOT' | 'FWD';
export type FutbolDifficulty = 'easy' | 'medium' | 'hard';
export type FutbolPhase = 'TITLE_MENU' | 'KICKOFF' | 'PLAYING' | 'GOAL' | 'PAUSED' | 'GAME_OVER';

export interface Vec2 {
  x: number;
  y: number;
}

export interface PitchPlayer {
  id: string;
  team: Team;
  role: PlayerRole;
  number: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  radius: number;
  tackleTimer: number; // >0 mientras ejecuta barrida
  tackleCooldown: number;
  tackleDirX: number;
  tackleDirY: number;
  stunTimer: number; // breve recuperación tras barrida o choque
  kickAnim: number;
}

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  ownerId: string | null;
  lastTouchTeam: Team | null;
  spinAngle: number;
}

export interface FutbolConfig {
  difficulty: FutbolDifficulty;
  durationSec: 90 | 120 | 180;
}

export interface FutbolStats {
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  matchesPlayed: number;
}

// Dimensiones lógicas de la cancha horizontal 5 vs 5
export const PITCH_W = 1040;
export const PITCH_H = 600;
export const FIELD_PAD_X = 56;
export const FIELD_PAD_Y = 34;
export const FIELD_LEFT = FIELD_PAD_X;
export const FIELD_RIGHT = PITCH_W - FIELD_PAD_X;
export const FIELD_TOP = FIELD_PAD_Y;
export const FIELD_BOTTOM = PITCH_H - FIELD_PAD_Y;
export const FIELD_W = FIELD_RIGHT - FIELD_LEFT;
export const FIELD_H = FIELD_BOTTOM - FIELD_TOP;

export const GOAL_HALF_H = 68;
export const GOAL_TOP = PITCH_H / 2 - GOAL_HALF_H;
export const GOAL_BOTTOM = PITCH_H / 2 + GOAL_HALF_H;
export const GOAL_DEPTH = 38;

export const PLAYER_RADIUS = 16;
export const BALL_RADIUS = 8.5;

// Formaciones base normalizadas (0..1) respecto a la cancha
export const BASE_FORMATION_BLUE: Array<{ role: PlayerRole; num: number; rx: number; ry: number }> = [
  { role: 'GK', num: 1, rx: 0.055, ry: 0.5 },
  { role: 'DEF', num: 4, rx: 0.24, ry: 0.5 },
  { role: 'MID_TOP', num: 8, rx: 0.42, ry: 0.24 },
  { role: 'MID_BOT', num: 6, rx: 0.42, ry: 0.76 },
  { role: 'FWD', num: 9, rx: 0.47, ry: 0.5 },
];

export const BASE_FORMATION_RED: Array<{ role: PlayerRole; num: number; rx: number; ry: number }> = [
  { role: 'GK', num: 1, rx: 0.945, ry: 0.5 },
  { role: 'DEF', num: 5, rx: 0.76, ry: 0.5 },
  { role: 'MID_TOP', num: 7, rx: 0.58, ry: 0.24 },
  { role: 'MID_BOT', num: 10, rx: 0.58, ry: 0.76 },
  { role: 'FWD', num: 11, rx: 0.53, ry: 0.5 },
];
