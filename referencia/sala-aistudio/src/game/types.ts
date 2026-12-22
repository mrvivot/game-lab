export type Player = 'X' | 'O';
export type CellValue = Player | null;
export type GameMode = 'cpu' | 'local';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type BoardSize = 12 | 15 | 19;
export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

export interface Coord {
  row: number;
  col: number;
}

export interface MoveRecord {
  index: number;
  player: Player;
  row: number;
  col: number;
  label: string;
}

export interface WinResult {
  winner: Player;
  line: Coord[];
}

export interface ThreatInfo {
  player: Player;
  cells: Coord[];
  kind: 'open-four' | 'four';
}

export interface ScoreStats {
  xWins: number;
  oWins: number;
  draws: number;
  streak: number;
  streakPlayer: Player | null;
}

export interface GameConfig {
  mode: GameMode;
  difficulty: Difficulty;
  boardSize: BoardSize;
  humanStartsAs: Player;
}

export const WIN_LENGTH = 5;

export function toCoordLabel(row: number, col: number): string {
  const colLetter = String.fromCharCode(65 + col);
  return `${colLetter}${row + 1}`;
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
