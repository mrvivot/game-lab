import { useEffect, useState } from 'react';
import { GameId, HubScreen } from './components/HubScreen';
import { QuintoGame } from './components/QuintoGame';
import { FutbolGame } from './futbol/FutbolGame';
import { FutbolStats } from './futbol/types';
import { ScoreStats } from './game/types';
import { PongGame } from './pong/PongGame';
import { PongStats } from './pong/types';
import { SnakeGame } from './viborita/SnakeGame';
import { SnakeStats } from './viborita/types';

const STORAGE_PREFS_KEY = 'quinto_prefs_v1';
const STORAGE_QUINTO_STATS_KEY = 'quinto_stats_v1';
const STORAGE_SNAKE_STATS_KEY = 'sala_viborita_stats_v1';
const STORAGE_PONG_STATS_KEY = 'sala_pong_stats_v1';
const STORAGE_FUTBOL_STATS_KEY = 'sala_futbol_stats_v1';

const DEFAULT_QUINTO_STATS: ScoreStats = {
  xWins: 0,
  oWins: 0,
  draws: 0,
  streak: 0,
  streakPlayer: null,
};

const DEFAULT_SNAKE_STATS: SnakeStats = {
  bestScore: 0,
  bestLength: 4,
  gamesPlayed: 0,
  totalApples: 0,
};

const DEFAULT_PONG_STATS: PongStats = {
  p1Wins: 0,
  p2Wins: 0,
  gamesPlayed: 0,
  bestRally: 0,
};

const DEFAULT_FUTBOL_STATS: FutbolStats = {
  wins: 0,
  draws: 0,
  losses: 0,
  goalsScored: 0,
  matchesPlayed: 0,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<'hub' | GameId>('hub');
  const [prefs, setPrefs] = useState<{ darkMode: boolean; muted: boolean }>(() =>
    readStorage(STORAGE_PREFS_KEY, { darkMode: false, muted: false })
  );
  const [quintoStats, setQuintoStats] = useState<ScoreStats>(() =>
    readStorage(STORAGE_QUINTO_STATS_KEY, DEFAULT_QUINTO_STATS)
  );
  const [snakeStats, setSnakeStats] = useState<SnakeStats>(() =>
    readStorage(STORAGE_SNAKE_STATS_KEY, DEFAULT_SNAKE_STATS)
  );
  const [pongStats, setPongStats] = useState<PongStats>(() =>
    readStorage(STORAGE_PONG_STATS_KEY, DEFAULT_PONG_STATS)
  );
  const [futbolStats, setFutbolStats] = useState<FutbolStats>(() =>
    readStorage(STORAGE_FUTBOL_STATS_KEY, DEFAULT_FUTBOL_STATS)
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', prefs.darkMode);
    localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_QUINTO_STATS_KEY, JSON.stringify(quintoStats));
  }, [quintoStats]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SNAKE_STATS_KEY, JSON.stringify(snakeStats));
  }, [snakeStats]);

  useEffect(() => {
    localStorage.setItem(STORAGE_PONG_STATS_KEY, JSON.stringify(pongStats));
  }, [pongStats]);

  useEffect(() => {
    localStorage.setItem(STORAGE_FUTBOL_STATS_KEY, JSON.stringify(futbolStats));
  }, [futbolStats]);

  const toggleDark = () => setPrefs((p) => ({ ...p, darkMode: !p.darkMode }));
  const toggleMute = () => setPrefs((p) => ({ ...p, muted: !p.muted }));

  if (activeView === 'quinto') {
    return (
      <QuintoGame
        darkMode={prefs.darkMode}
        muted={prefs.muted}
        stats={quintoStats}
        onUpdateStats={setQuintoStats}
        onBackToHub={() => setActiveView('hub')}
        onToggleDark={toggleDark}
        onToggleMute={toggleMute}
      />
    );
  }

  if (activeView === 'viborita') {
    return (
      <SnakeGame
        darkMode={prefs.darkMode}
        muted={prefs.muted}
        stats={snakeStats}
        onUpdateStats={setSnakeStats}
        onBackToHub={() => setActiveView('hub')}
        onToggleDark={toggleDark}
        onToggleMute={toggleMute}
      />
    );
  }

  if (activeView === 'pong') {
    return (
      <PongGame
        darkMode={prefs.darkMode}
        muted={prefs.muted}
        stats={pongStats}
        onUpdateStats={setPongStats}
        onBackToHub={() => setActiveView('hub')}
        onToggleDark={toggleDark}
        onToggleMute={toggleMute}
      />
    );
  }

  if (activeView === 'futbol') {
    return (
      <FutbolGame
        darkMode={prefs.darkMode}
        muted={prefs.muted}
        stats={futbolStats}
        onUpdateStats={setFutbolStats}
        onBackToHub={() => setActiveView('hub')}
        onToggleDark={toggleDark}
        onToggleMute={toggleMute}
      />
    );
  }

  return (
    <HubScreen
      darkMode={prefs.darkMode}
      muted={prefs.muted}
      quintoStats={quintoStats}
      snakeStats={snakeStats}
      pongStats={pongStats}
      futbolStats={futbolStats}
      onSelectGame={(id) => setActiveView(id)}
      onToggleDark={toggleDark}
      onToggleMute={toggleMute}
    />
  );
}
