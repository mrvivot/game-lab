export type PongMode = 'cpu' | 'local';
export type PongDifficulty = 'easy' | 'medium' | 'hard';
export type PongTargetScore = 5 | 7 | 11;
export type PongPhase = 'TITLE_MENU' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface PongConfig {
  mode: PongMode;
  difficulty: PongDifficulty;
  targetScore: PongTargetScore;
}

export interface PongStats {
  p1Wins: number;
  p2Wins: number;
  gamesPlayed: number;
  bestRally: number;
}

export const COURT_W = 960;
export const COURT_H = 580;
export const PADDLE_W = 14;
export const PADDLE_H = 98;
export const PADDLE_MARGIN = 32;
export const BALL_RADIUS = 10;
export const BASE_BALL_SPEED = 460;
export const MAX_BALL_SPEED = 980;
