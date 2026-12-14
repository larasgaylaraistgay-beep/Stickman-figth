import { useCallback, useState } from 'react';
import { BladeBallArena } from './components/BladeBallArena';
import { ClassSelectScreen } from './components/ClassSelectScreen';
import { FightArena } from './components/FightArena';
import { soundEngine } from './game/audio';
import type { BladeBallAbilityId } from './game/bladeball';
import { FIGHTER_CLASSES } from './game/classes';
import type { ArenaMapId } from './game/maps';
import type {
  ActiveGame,
  AiDifficulty,
  ClassId,
  GameMode,
  ScreenPhase,
  SkinId,
} from './game/types';

const STREAK_STORAGE_KEY = 'stickman_duell_best_streak';
const GOLD_STORAGE_KEY = 'stickman_duell_gold';
const UNLOCKED_CLASSES_KEY = 'stickman_duell_unlocked_classes';
const UNLOCKED_SKINS_KEY = 'stickman_duell_unlocked_skins';
const SELECTED_SKIN_KEY = 'stickman_duell_selected_skin';

const STARTER_CLASSES: ClassId[] = ['assassin', 'titan', 'mage', 'brawler'];
const STARTER_SKINS: SkinId[] = ['default'];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeGame, setActiveGame] = useState<ActiveGame>('fighter');
  const [screen, setScreen] = useState<ScreenPhase>('CLASS_SELECT');
  const [mode, setMode] = useState<GameMode>('vs_ai');
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('hard');
  const [p1ClassId, setP1ClassId] = useState<ClassId>('assassin');
  const [p2ClassId, setP2ClassId] = useState<ClassId>('titan');
  const [selectedMapId, setSelectedMapId] = useState<ArenaMapId>('moonlit_dojo');

  const [bbAbilityId, setBbAbilityId] = useState<BladeBallAbilityId>('dash');
  const [bbBotCount, setBbBotCount] = useState<number>(5);
  const [bbBotDifficulty, setBbBotDifficulty] = useState<'normal' | 'hard' | 'brutal'>('hard');

  const [muted, setMuted] = useState(false);
  const [matchKey, setMatchKey] = useState(0);

  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STREAK_STORAGE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });

  const [gold, setGold] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(GOLD_STORAGE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });

  const [unlockedClasses, setUnlockedClasses] = useState<ClassId[]>(() =>
    readJson<ClassId[]>(UNLOCKED_CLASSES_KEY, STARTER_CLASSES)
  );

  const [unlockedSkins, setUnlockedSkins] = useState<SkinId[]>(() =>
    readJson<SkinId[]>(UNLOCKED_SKINS_KEY, STARTER_SKINS)
  );

  const [selectedSkinId, setSelectedSkinId] = useState<SkinId>(() => {
    try {
      return (localStorage.getItem(SELECTED_SKIN_KEY) as SkinId) || 'default';
    } catch {
      return 'default';
    }
  });

  const saveGold = useCallback((next: number) => {
    setGold(next);
    try {
      localStorage.setItem(GOLD_STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  }, []);

  const handleGoldEarned = useCallback((amount: number) => {
    setGold((prev) => {
      const next = prev + amount;
      try {
        localStorage.setItem(GOLD_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleUnlockClass = (id: ClassId, cost: number) => {
    if (gold < cost || unlockedClasses.includes(id)) return;
    soundEngine.unlock();
    soundEngine.playBlock(true);
    saveGold(gold - cost);
    const next = [...unlockedClasses, id];
    setUnlockedClasses(next);
    setP1ClassId(id);
    try {
      localStorage.setItem(UNLOCKED_CLASSES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleUnlockSkin = (id: SkinId, cost: number) => {
    if (gold < cost || unlockedSkins.includes(id)) return;
    soundEngine.unlock();
    soundEngine.playBlock(true);
    saveGold(gold - cost);
    const next = [...unlockedSkins, id];
    setUnlockedSkins(next);
    setSelectedSkinId(id);
    try {
      localStorage.setItem(UNLOCKED_SKINS_KEY, JSON.stringify(next));
      localStorage.setItem(SELECTED_SKIN_KEY, id);
    } catch {
      // ignore
    }
  };

  const handleSelectSkin = (id: SkinId) => {
    setSelectedSkinId(id);
    try {
      localStorage.setItem(SELECTED_SKIN_KEY, id);
    } catch {
      // ignore
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
  };

  const handleBestStreakUpdate = useCallback((streak: number) => {
    setBestStreak(streak);
    try {
      localStorage.setItem(STREAK_STORAGE_KEY, String(streak));
    } catch {
      // ignore
    }
  }, []);

  const handleStartMatch = () => {
    soundEngine.unlock();
    setMatchKey((k) => k + 1);
    if (activeGame === 'blade_ball') {
      setScreen('BLADE_BALL');
      return;
    }
    if (mode === 'endless' || mode === 'tournament') {
      const randomEnemy =
        FIGHTER_CLASSES[Math.floor(Math.random() * FIGHTER_CLASSES.length)].id;
      setP2ClassId(randomEnemy);
    }
    setScreen('ARENA');
  };

  if (screen === 'BLADE_BALL') {
    return (
      <BladeBallArena
        key={matchKey}
        config={{
          botCount: bbBotCount,
          botDifficulty: bbBotDifficulty,
          abilityId: bbAbilityId,
          p1SkinId: selectedSkinId,
        }}
        gold={gold}
        muted={muted}
        onToggleMute={handleToggleMute}
        onGoldEarned={handleGoldEarned}
        onExitToMenu={() => setScreen('CLASS_SELECT')}
      />
    );
  }

  if (screen === 'ARENA') {
    return (
      <FightArena
        key={matchKey}
        config={{
          mode,
          p1ClassId,
          p2ClassId,
          p1SkinId: selectedSkinId,
          aiDifficulty,
          mapId: selectedMapId,
        }}
        initialBestStreak={bestStreak}
        gold={gold}
        muted={muted}
        onToggleMute={handleToggleMute}
        onBestStreakUpdate={handleBestStreakUpdate}
        onGoldEarned={handleGoldEarned}
        onExitToSelect={() => setScreen('CLASS_SELECT')}
      />
    );
  }

  return (
    <ClassSelectScreen
      activeGame={activeGame}
      onActiveGameChange={setActiveGame}
      mode={mode}
      onModeChange={setMode}
      aiDifficulty={aiDifficulty}
      onAiDifficultyChange={setAiDifficulty}
      p1ClassId={p1ClassId}
      onSelectP1Class={setP1ClassId}
      p2ClassId={p2ClassId}
      onSelectP2Class={setP2ClassId}
      selectedMapId={selectedMapId}
      onSelectMap={setSelectedMapId}
      bbAbilityId={bbAbilityId}
      onBbAbilityChange={setBbAbilityId}
      bbBotCount={bbBotCount}
      onBbBotCountChange={setBbBotCount}
      bbBotDifficulty={bbBotDifficulty}
      onBbBotDifficultyChange={setBbBotDifficulty}
      gold={gold}
      unlockedClasses={unlockedClasses}
      onUnlockClass={handleUnlockClass}
      unlockedSkins={unlockedSkins}
      selectedSkinId={selectedSkinId}
      onSelectSkin={handleSelectSkin}
      onUnlockSkin={handleUnlockSkin}
      muted={muted}
      onToggleMute={handleToggleMute}
      bestStreak={bestStreak}
      onStartMatch={handleStartMatch}
    />
  );
}
