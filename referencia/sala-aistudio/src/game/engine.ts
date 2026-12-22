import {
  CellValue,
  Coord,
  Difficulty,
  Player,
  ThreatInfo,
  WIN_LENGTH,
  WinResult,
} from './types';

const DIRECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function createEmptyBoard(size: number): CellValue[][] {
  return Array.from({ length: size }, () => Array<CellValue>(size).fill(null));
}

export function cloneBoard(board: CellValue[][]): CellValue[][] {
  return board.map((row) => [...row]);
}

function inBounds(size: number, row: number, col: number): boolean {
  return row >= 0 && col >= 0 && row < size && col < size;
}

/**
 * Comprueba si colocar una ficha en (row, col) produce 5 o más en raya.
 * Devuelve el ganador y exactamente la línea ganadora ordenada de extremo a extremo.
 */
export function checkWinFromMove(
  board: CellValue[][],
  row: number,
  col: number
): WinResult | null {
  const player = board[row]?.[col];
  if (!player) return null;
  const size = board.length;

  for (const [dr, dc] of DIRECTIONS) {
    const line: Coord[] = [{ row, col }];

    let r = row + dr;
    let c = col + dc;
    while (inBounds(size, r, c) && board[r][c] === player) {
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }

    r = row - dr;
    c = col - dc;
    while (inBounds(size, r, c) && board[r][c] === player) {
      line.unshift({ row: r, col: c });
      r -= dr;
      c -= dc;
    }

    if (line.length >= WIN_LENGTH) {
      return {
        winner: player,
        line,
      };
    }
  }

  return null;
}

export function isBoardFull(board: CellValue[][]): boolean {
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c] === null) return false;
    }
  }
  return true;
}

/**
 * Detecta amenazas activas de 4 en raya con al menos un extremo abierto
 * para mostrar avisos visuales y de texto al jugador.
 */
export function detectThreats(board: CellValue[][]): ThreatInfo[] {
  const size = board.length;
  const threats: ThreatInfo[] = [];
  const seen = new Set<string>();

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const player = board[r][c];
      if (!player) continue;

      for (const [dr, dc] of DIRECTIONS) {
        const prevR = r - dr;
        const prevC = c - dc;
        if (inBounds(size, prevR, prevC) && board[prevR][prevC] === player) {
          continue;
        }

        const cells: Coord[] = [];
        let cr = r;
        let cc = c;
        while (inBounds(size, cr, cc) && board[cr][cc] === player) {
          cells.push({ row: cr, col: cc });
          cr += dr;
          cc += dc;
        }

        if (cells.length === 4) {
          const openStart = inBounds(size, prevR, prevC) && board[prevR][prevC] === null;
          const openEnd = inBounds(size, cr, cc) && board[cr][cc] === null;
          if (openStart || openEnd) {
            const key = `${player}-${r}-${c}-${dr}-${dc}`;
            if (!seen.has(key)) {
              seen.add(key);
              threats.push({
                player,
                cells,
                kind: openStart && openEnd ? 'open-four' : 'four',
              });
            }
          }
        }
      }
    }
  }

  return threats;
}

function getOpponent(player: Player): Player {
  return player === 'X' ? 'O' : 'X';
}

/**
 * Evalúa la puntuación de una línea específica desde la casilla (row, col)
 * suponiendo que 'player' coloca ahí su ficha.
 */
function scorePatternAt(
  board: CellValue[][],
  row: number,
  col: number,
  player: Player
): number {
  const size = board.length;
  let total = 0;
  let openThrees = 0;
  let fours = 0;

  for (const [dr, dc] of DIRECTIONS) {
    let count = 1;
    let openEnds = 0;
    let gapUsed = false;

    // Explorar hacia adelante
    let r = row + dr;
    let c = col + dc;
    while (inBounds(size, r, c)) {
      const val = board[r][c];
      if (val === player) {
        count++;
        r += dr;
        c += dc;
      } else if (val === null) {
        // Detectar patrón con un hueco intermedio (ej: X X _ X)
        const nr = r + dr;
        const nc = c + dc;
        if (!gapUsed && inBounds(size, nr, nc) && board[nr][nc] === player) {
          gapUsed = true;
          r = nr;
          c = nc;
          continue;
        }
        openEnds++;
        break;
      } else {
        break;
      }
    }

    // Explorar hacia atrás (sin reutilizar hueco si queremos medir continuidad estricta)
    let strictCount = 1;
    let strictOpen = 0;
    let rr = row + dr;
    let cc = col + dc;
    while (inBounds(size, rr, cc) && board[rr][cc] === player) {
      strictCount++;
      rr += dr;
      cc += dc;
    }
    if (inBounds(size, rr, cc) && board[rr][cc] === null) strictOpen++;

    rr = row - dr;
    cc = col - dc;
    while (inBounds(size, rr, cc) && board[rr][cc] === player) {
      strictCount++;
      rr -= dr;
      cc -= dc;
    }
    if (inBounds(size, rr, cc) && board[rr][cc] === null) strictOpen++;

    // Usamos el mejor de los dos conteos para valorar huecos tácticos
    const backCount = count;
    let bR = row - dr;
    let bC = col - dc;
    let totalGapCount = backCount;
    let totalGapOpen = openEnds;
    while (inBounds(size, bR, bC)) {
      const val = board[bR][bC];
      if (val === player) {
        totalGapCount++;
        bR -= dr;
        bC -= dc;
      } else if (val === null) {
        totalGapOpen++;
        break;
      } else {
        break;
      }
    }

    if (strictCount >= 5) {
      return 10_000_000;
    } else if (strictCount === 4) {
      if (strictOpen === 2) {
        total += 500_000;
        fours += 2;
      } else if (strictOpen === 1) {
        total += 45_000;
        fours += 1;
      }
    } else if (strictCount === 3) {
      if (strictOpen === 2) {
        total += 16_000;
        openThrees++;
      } else if (strictOpen === 1) {
        total += 1_800;
      }
    } else if (strictCount === 2) {
      if (strictOpen === 2) total += 650;
      else if (strictOpen === 1) total += 120;
    } else if (strictCount === 1 && strictOpen === 2) {
      total += 35;
    }

    // Bonus por patrones con 1 hueco que amenazan 5
    if (gapUsed && totalGapCount >= 4 && totalGapOpen >= 1) {
      total += totalGapOpen === 2 ? 28_000 : 12_000;
      if (totalGapCount >= 4) fours += 0.6;
    }
    if (gapUsed && totalGapCount === 3 && totalGapOpen === 2) {
      total += 5_500;
    }
  }

  // Combinaciones dobles ganadoras (tenedor 4x4, 4x3, 3x3 abierto)
  if (fours >= 2) total += 350_000;
  else if (fours >= 1 && openThrees >= 1) total += 260_000;
  else if (openThrees >= 2) total += 110_000;

  return total;
}

/**
 * Devuelve casillas vacías a distancia `radius` de alguna ficha existente.
 */
function getCandidateMoves(board: CellValue[][], radius = 2): Coord[] {
  const size = board.length;
  const candidates: Coord[] = [];
  let hasAnyPiece = false;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] !== null) {
        hasAnyPiece = true;
        break;
      }
    }
    if (hasAnyPiece) break;
  }

  if (!hasAnyPiece) {
    const mid = Math.floor(size / 2);
    return [{ row: mid, col: mid }];
  }

  const visited = new Uint8Array(size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] === null) continue;
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(size, nr, nc) || board[nr][nc] !== null) continue;
          const idx = nr * size + nc;
          if (!visited[idx]) {
            visited[idx] = 1;
            candidates.push({ row: nr, col: nc });
          }
        }
      }
    }
  }

  return candidates;
}

function centerBonus(size: number, row: number, col: number): number {
  const mid = (size - 1) / 2;
  const dist = Math.abs(row - mid) + Math.abs(col - mid);
  return Math.max(0, (size - dist) * 2.5);
}

/**
 * Elige la mejor jugada para la IA o el botón de pista según dificultad.
 */
export function pickBestMove(
  board: CellValue[][],
  aiPlayer: Player,
  difficulty: Difficulty = 'medium'
): Coord {
  const size = board.length;
  const opp = getOpponent(aiPlayer);
  const candidates = getCandidateMoves(board, difficulty === 'easy' ? 1 : 2);

  if (candidates.length === 1) return candidates[0];

  const scored = candidates.map((pos) => {
    const attack = scorePatternAt(board, pos.row, pos.col, aiPlayer);
    const defense = scorePatternAt(board, pos.row, pos.col, opp);
    const center = centerBonus(size, pos.row, pos.col);

    // Prioridad absoluta a ganar o bloquear victoria inmediata
    let score = attack * 1.08 + defense * 1.0 + center;
    if (attack >= 10_000_000) score = 100_000_000;
    else if (defense >= 10_000_000) score = 50_000_000;

    return { pos, score, attack, defense };
  });

  scored.sort((a, b) => b.score - a.score);

  if (difficulty === 'easy') {
    // Si hay victoria o bloqueo de 5, aún lo juega la mitad de las veces para sentirse justa pero accesible
    if (scored[0].score >= 50_000_000 && Math.random() < 0.72) {
      return scored[0].pos;
    }
    const poolSize = Math.min(5, scored.length);
    const pool = scored.slice(0, poolSize);
    return pool[Math.floor(Math.random() * pool.length)].pos;
  }

  if (difficulty === 'medium') {
    if (scored[0].score >= 500_000) return scored[0].pos;
    const pool = scored.filter((item) => item.score >= scored[0].score * 0.88);
    const pick = pool[Math.floor(Math.random() * Math.min(3, pool.length))];
    return pick.pos;
  }

  // Difícil: búsqueda táctica lookahead de 2 pasos sobre los mejores candidatos
  if (scored[0].score >= 50_000_000) return scored[0].pos;

  const topK = scored.slice(0, Math.min(8, scored.length));
  let bestPos = topK[0].pos;
  let bestEval = -Infinity;

  for (const item of topK) {
    board[item.pos.row][item.pos.col] = aiPlayer;

    // Verificar si el rival tiene una respuesta inmediata brutal
    const replyCandidates = getCandidateMoves(board, 2);
    let worstReply = 0;

    const replyScored = replyCandidates
      .map((rp) => {
        const ra = scorePatternAt(board, rp.row, rp.col, opp);
        const rd = scorePatternAt(board, rp.row, rp.col, aiPlayer);
        return { rp, val: ra * 1.1 + rd * 0.85 };
      })
      .sort((a, b) => b.val - a.val)
      .slice(0, 4);

    for (const rep of replyScored) {
      if (rep.val > worstReply) worstReply = rep.val;
    }

    board[item.pos.row][item.pos.col] = null;

    const combined = item.score - worstReply * 0.58;
    if (combined > bestEval) {
      bestEval = combined;
      bestPos = item.pos;
    }
  }

  return bestPos;
}
