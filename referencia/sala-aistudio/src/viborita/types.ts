export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
export type WallMode = 'walls' | 'wrap';
export type SnakeSpeed = 'slow' | 'normal' | 'fast';
export type SnakePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface GridPoint {
  x: number;
  y: number;
}

export interface BonusApple {
  pos: GridPoint;
  expiresAt: number;
  duration: number;
}

export interface SnakeConfig {
  wallMode: WallMode;
  speed: SnakeSpeed;
}

export interface SnakeStats {
  bestScore: number;
  bestLength: number;
  gamesPlayed: number;
  totalApples: number;
}

export const GRID_COLS = 20;
export const GRID_ROWS = 20;

export const BASE_SPEED_MS: Record<SnakeSpeed, number> = {
  slow: 165,
  normal: 122,
  fast: 88,
};

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

export const DIR_DELTA: Record<Direction, GridPoint> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};
