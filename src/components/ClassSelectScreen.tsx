import { Coins, Disc, Lock, MapPin, Palette, Swords, Volume2, VolumeX, Zap } from 'lucide-react';
import { BLADE_BALL_ABILITIES, type BladeBallAbilityId } from '../game/bladeball';
import { FIGHTER_CLASSES } from '../game/classes';
import { ARENA_MAPS, type ArenaMapId } from '../game/maps';
import { FIGHTER_SKINS, getSkinById } from '../game/skins';
import type { ActiveGame, AiDifficulty, ClassId, GameMode, SkinId } from '../game/types';
import { StickmanPreview } from './StickmanPreview';

interface ClassSelectScreenProps {
  activeGame: ActiveGame;
  onActiveGameChange: (game: ActiveGame) => void;
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  aiDifficulty: AiDifficulty;
  onAiDifficultyChange: (diff: AiDifficulty) => void;
  p1ClassId: ClassId;
  onSelectP1Class: (id: ClassId) => void;
  p2ClassId: ClassId;
  onSelectP2Class: (id: ClassId) => void;
  selectedMapId: ArenaMapId;
  onSelectMap: (id: ArenaMapId) => void;
  bbAbilityId: BladeBallAbilityId;
  onBbAbilityChange: (id: BladeBallAbilityId) => void;
  bbBotCount: number;
  onBbBotCountChange: (count: number) => void;
  bbBotDifficulty: 'normal' | 'hard' | 'brutal';
  onBbBotDifficultyChange: (diff: 'normal' | 'hard' | 'brutal') => void;
  gold: number;
  unlockedClasses: ClassId[];
  onUnlockClass: (id: ClassId, cost: number) => void;
  unlockedSkins: SkinId[];
  selectedSkinId: SkinId;
  onSelectSkin: (id: SkinId) => void;
  onUnlockSkin: (id: SkinId, cost: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  bestStreak: number;
  onStartMatch: () => void;
}

const STAT_ROWS = [
  { key: 'ratingHp', label: 'Lebenspunkte' },
  { key: 'ratingSpeed', label: 'Tempo' },
  { key: 'ratingAttack', label: 'Angriff' },
  { key: 'ratingDefense', label: 'Block / Abwehr' },
] as const;

const GAME_MODES: { id: GameMode; label: string; hint: string }[] = [
  { id: 'vs_ai', label: '1P vs KI', hint: 'Best-of-3 Duell' },
  { id: 'local_2p', label: '2P Lokal', hint: 'Gleiche Tastatur' },
  { id: 'endless', label: 'Endlos-Arena', hint: '+45 Gold / Welle' },
  { id: 'tournament', label: 'Turnier-Cup', hint: '3 Runden · Jackpot' },
  { id: 'boss', label: 'Boss-Kampf', hint: 'Übermächtiger Boss' },
  { id: 'multi_bots', label: '1v2 Bots', hint: 'Gegen 2 Bots' },
  { id: 'sudden_death', label: 'Blitz-K.O.', hint: '1 HP · 1 Treffer' },
];

const BOT_MODES: { id: AiDifficulty; label: string }[] = [
  { id: 'normal', label: 'KI Normal' },
  { id: 'hard', label: 'KI Schwer' },
  { id: 'brutal', label: 'KI Brutal' },
  { id: 'rushdown', label: 'Rush-Bot' },
  { id: 'tank', label: 'Schild-Bot' },
];

const BB_BOT_COUNTS = [3, 5, 7];
const BB_BOT_DIFFS: { id: 'normal' | 'hard' | 'brutal'; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Schwer' },
  { id: 'brutal', label: 'Brutal' },
];

export function ClassSelectScreen({
  activeGame,
  onActiveGameChange,
  mode,
  onModeChange,
  aiDifficulty,
  onAiDifficultyChange,
  p1ClassId,
  onSelectP1Class,
  p2ClassId,
  onSelectP2Class,
  selectedMapId,
  onSelectMap,
  bbAbilityId,
  onBbAbilityChange,
  bbBotCount,
  onBbBotCountChange,
  bbBotDifficulty,
  onBbBotDifficultyChange,
  gold,
  unlockedClasses,
  onUnlockClass,
  unlockedSkins,
  selectedSkinId,
  onSelectSkin,
  onUnlockSkin,
  muted,
  onToggleMute,
  bestStreak,
  onStartMatch,
}: ClassSelectScreenProps) {
  const activeSkin = getSkinById(selectedSkinId);
  const isBladeBall = activeGame === 'blade_ball';

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Top Bar: Clean 3-zone contract */}
      <header className="border-b border-slate-800/80 bg-[#0E1420]/90">
        <div className="max-w-[1360px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-2xl font-extrabold tracking-wide text-slate-50 whitespace-nowrap shrink-0">
            Stickman Arena Suite
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            {!isBladeBall && (
              <a href="#klassen" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
                Klassen
              </a>
            )}
            {isBladeBall && (
              <a href="#faehigkeiten" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
                Fähigkeiten
              </a>
            )}
            <a href="#skins" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
              Skins
            </a>
            {!isBladeBall && (
              <a href="#arenen" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
                Arenen
              </a>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center gap-1.5 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={muted ? 'Ton einschalten' : 'Ton stummschalten'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{muted ? 'Ton Aus' : 'Ton An'}</span>
            </button>
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-sm font-mono-tabular font-bold text-amber-400 whitespace-nowrap">
              <Coins className="w-4 h-4" />
              <span>{gold} Gold</span>
            </span>
            <button
              type="button"
              onClick={onStartMatch}
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isBladeBall ? <Disc className="w-4 h-4" /> : <Swords className="w-4 h-4" />}
              <span>{isBladeBall ? 'Blade Ball starten' : 'Kampf starten'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8 flex flex-col gap-8">
        {/* Game Switcher + Hero Section */}
        <section className="flex flex-col gap-5 border-b border-slate-800/80 pb-6">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-400">Spiel wählen</span>
            <div className="inline-flex items-center gap-1.5 p-1.5 bg-[#141C2B] border border-slate-700 rounded-xl w-fit">
              <button
                type="button"
                onClick={() => onActiveGameChange('fighter')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !isBladeBall
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                <Swords className="w-4 h-4" />
                <span>Stickman Klassen-Duell</span>
              </button>
              <button
                type="button"
                onClick={() => onActiveGameChange('blade_ball')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isBladeBall
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                <Disc className="w-4 h-4" />
                <span>Blade Ball</span>
              </button>
            </div>
          </div>

          {isBladeBall ? (
            <>
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-sky-400 mb-1.5">
                  Inspiriert von Roblox Blade Ball · Schneller Parry · Gold-Belohnungen · Ohne Pause
                </p>
                <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-50 text-balance">
                  Blade Ball Arena
                </h1>
                <p className="text-slate-400 text-sm sm:text-base mt-2 max-w-xl">
                  Ein zielsuchender Klingen-Ball rast auf ein markiertes Ziel zu und wird mit jedem Parry schneller. Wehre im perfekten Moment ab und überlebe als letzter Stickman!
                </p>
              </div>

              <div className="flex flex-wrap gap-6">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-slate-400">Gegner-Anzahl</span>
                  <div className="flex items-center gap-1.5 p-1.5 bg-[#141C2B] border border-slate-800 rounded-xl w-fit">
                    {BB_BOT_COUNTS.map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => onBbBotCountChange(cnt)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          bbBotCount === cnt
                            ? 'bg-slate-100 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {cnt} Bots ({cnt + 1} Spieler)
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-slate-400">Bot-Stärke</span>
                  <div className="flex items-center gap-1.5 p-1.5 bg-[#141C2B] border border-slate-800 rounded-xl w-fit">
                    {BB_BOT_DIFFS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onBbBotDifficultyChange(d.id)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          bbBotDifficulty === d.id
                            ? 'bg-sky-400 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <p className="text-xs font-medium text-amber-400 mb-1.5">
                    8 Klassen · 6 Skins · 7 Spielmodi · 5 Bot-Modi · Ohne Pause
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-50 text-balance">
                    Kämpfer, Skin &amp; Modus wählen
                  </h1>
                  <p className="text-slate-400 text-sm sm:text-base mt-2 max-w-xl">
                    Verdiene Gold durch Siege und Parries, schalte neue Klassen sowie Skins frei und stelle dich verschiedenen Bot-Stilen.
                  </p>
                </div>

                {bestStreak > 0 && (
                  <div className="text-xs text-slate-400 font-mono-tabular">
                    Rekord-Serie (Endlos): <span className="text-amber-400 font-bold">{bestStreak}</span>
                  </div>
                )}
              </div>

              {/* Game Modes Bar */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-400">Spielmodus</span>
                <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#141C2B] border border-slate-800 rounded-xl w-fit">
                  {GAME_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onModeChange(m.id)}
                      title={m.hint}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mode === m.id
                          ? 'bg-slate-100 text-slate-950'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bot Modes Bar */}
              {mode !== 'local_2p' && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-slate-400">Bot-Modus &amp; Kampfstil</span>
                  <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#141C2B] border border-slate-800 rounded-xl w-fit">
                    {BOT_MODES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onAiDifficultyChange(b.id)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          aiDifficulty === b.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Blade Ball Abilities Section OR Stickman Fighter Classes Section */}
        {isBladeBall ? (
          <section id="faehigkeiten" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-slate-100 inline-flex items-center gap-2">
                <Zap className="w-5 h-5 text-sky-400" />
                <span>Spezial-Fähigkeit wählen</span>
              </h2>
              <span className="text-xs text-slate-400">Taste Q / Shift / Ability-Button</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {BLADE_BALL_ABILITIES.map((ab) => {
                const selected = bbAbilityId === ab.id;
                return (
                  <button
                    key={ab.id}
                    type="button"
                    onClick={() => onBbAbilityChange(ab.id)}
                    className={`flex flex-col justify-between text-left bg-[#131A28] border rounded-xl p-5 transition-colors cursor-pointer ${
                      selected
                        ? 'border-sky-400 ring-1 ring-sky-400/40'
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-2xl font-bold text-slate-50 leading-tight">
                          {ab.name}
                        </h3>
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: ab.color }}
                        />
                      </div>
                      <p className="text-xs font-mono-tabular text-slate-400 mt-1">
                        Abklingzeit: {ab.cooldown.toFixed(1)}s
                      </p>
                      <p className="text-xs text-slate-300 mt-3 leading-relaxed">
                        {ab.summary}
                      </p>
                    </div>

                    <div
                      className={`mt-5 py-2 px-3 rounded-lg text-xs font-semibold text-center ${
                        selected
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800/90 text-slate-200'
                      }`}
                    >
                      {selected ? 'Ausgewählt ✓' : 'Wählen'}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          /* 8 Fighter Classes Grid */
          <section id="klassen" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-slate-100">
              Kämpfer-Klassen ({unlockedClasses.length}/{FIGHTER_CLASSES.length} freigeschaltet)
            </h2>
            <span className="text-xs text-slate-400">Gewinne Kämpfe für Gold</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {FIGHTER_CLASSES.map((cls) => {
              const unlocked = unlockedClasses.includes(cls.id);
              const canAfford = gold >= cls.cost;
              const isP1 = p1ClassId === cls.id;
              const isP2 = p2ClassId === cls.id;

              return (
                <div
                  key={cls.id}
                  className={`flex flex-col justify-between bg-[#131A28] border rounded-xl p-5 transition-colors ${
                    isP1
                      ? 'border-amber-500/85'
                      : isP2 && mode !== 'endless' && mode !== 'tournament'
                        ? 'border-sky-500/75'
                        : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-2xl font-bold text-slate-50 leading-tight">
                          {cls.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {cls.role} · {cls.weaponLabel}
                        </p>
                      </div>
                      <StickmanPreview
                        classId={cls.id}
                        color={cls.color}
                        skin={isP1 ? activeSkin : undefined}
                      />
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-3 gap-2 text-xs font-mono-tabular">
                      <div>
                        <span className="text-slate-500 block">HP</span>
                        <span className="text-slate-100 font-bold">{cls.stats.maxHp}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Dash-CD</span>
                        <span className="text-slate-100 font-bold">{cls.stats.dashCooldown.toFixed(1)}s</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Block</span>
                        <span className="text-slate-100 font-bold">{Math.round(cls.stats.blockReduction * 100)}%</span>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2">
                      {STAT_ROWS.map((row) => {
                        const val = cls.stats[row.key];
                        return (
                          <div key={row.key} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-400">{row.label}</span>
                              <span className="font-mono-tabular text-slate-300">{val}/10</span>
                            </div>
                            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${val * 10}%`,
                                  backgroundColor: cls.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-200">
                          Power: {cls.powerName}
                        </span>
                        <span className="font-mono-tabular text-slate-400">
                          {cls.stats.powerCooldown.toFixed(1)}s CD
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {cls.powerSummary}
                      </p>
                    </div>
                  </div>

                  {/* Selection / Unlock Actions */}
                  <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center gap-2">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectP1Class(cls.id)}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isP1
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {isP1 ? 'Spieler 1 ✓' : 'Als S1 wählen'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onUnlockClass(cls.id, cls.cost)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-900 text-slate-500 border border-slate-800 cursor-not-allowed'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Kaufen · {cls.cost} Gold</span>
                      </button>
                    )}

                    {mode !== 'endless' && mode !== 'tournament' && (
                      <button
                        type="button"
                        onClick={() => onSelectP2Class(cls.id)}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isP2
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {isP2
                          ? mode === 'local_2p'
                            ? 'Spieler 2 ✓'
                            : 'Gegner ✓'
                          : mode === 'local_2p'
                            ? 'Als S2'
                            : 'Als Gegner'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        )}

        {/* Skins Shop & Auswahl */}
        <section id="skins" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-slate-100 inline-flex items-center gap-2">
              <Palette className="w-5 h-5 text-amber-400" />
              <span>Skins-Shop ({unlockedSkins.length}/{FIGHTER_SKINS.length})</span>
            </h2>
            <span className="text-xs text-slate-400">Gilt für deinen Kämpfer (DU)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {FIGHTER_SKINS.map((skin) => {
              const unlocked = unlockedSkins.includes(skin.id);
              const equipped = selectedSkinId === skin.id;
              const canAfford = gold >= skin.cost;

              return (
                <div
                  key={skin.id}
                  className={`flex flex-col justify-between bg-[#131A28] border rounded-xl p-4 transition-colors ${
                    equipped ? 'border-emerald-400' : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex justify-center py-1">
                      <StickmanPreview
                        classId={p1ClassId}
                        color={FIGHTER_CLASSES.find((c) => c.id === p1ClassId)?.color ?? '#38BDF8'}
                        skin={skin}
                      />
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-100 leading-tight mt-1">
                      {skin.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">{skin.subtitle}</p>
                  </div>

                  <div className="mt-4">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectSkin(skin.id)}
                        className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          equipped
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        {equipped ? 'Ausgerüstet ✓' : 'Ausrüsten'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onUnlockSkin(skin.id, skin.cost)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-900 text-slate-500 border border-slate-800 cursor-not-allowed'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{skin.cost} Gold</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Ultra-Realistic Arena Map Selector (Fighter mode only) */}
        {!isBladeBall && (
          <section id="arenen" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-slate-100 inline-flex items-center gap-2">
                <MapPin className="w-5 h-5 text-amber-400" />
                <span>Kampf-Arena wählen</span>
              </h2>
              <span className="text-xs text-slate-400">Ultra-realistische 2D Stages</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ARENA_MAPS.map((m) => {
                const active = selectedMapId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMap(m.id)}
                    className={`group relative h-36 rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400 ring-2 ring-amber-400/30'
                        : 'border-slate-800 hover:border-slate-600'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${m.fallbackGradient[0]}, ${m.fallbackGradient[1]})`,
                    }}
                  >
                    <img
                      src={m.imageUrl}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15" />
                    <div className="relative h-full p-4 flex flex-col justify-end">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xl font-bold text-slate-50 leading-none">
                          {m.name}
                        </span>
                        {active && (
                          <span className="text-xs font-semibold text-amber-400 whitespace-nowrap">
                            Aktiv ✓
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{m.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Direct Start Footer Strip */}
        <section className="bg-[#131A28] border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="text-xs text-slate-300 space-y-1">
            <p className={`font-semibold ${isBladeBall ? 'text-sky-400' : 'text-amber-400'}`}>
              Steuerung (On-Screen &amp; Tastatur)
            </p>
            <p>
              {isBladeBall
                ? '360° Joystick / WASD · PARRY-Button / Leertaste / Klick · Fähigkeit / Q oder Shift'
                : 'Joystick / A D · Sprung-Button / W · Angriff / J · Dash / K · Block & Parry / S · Power / U'}
            </p>
          </div>

          <button
            type="button"
            onClick={onStartMatch}
            className="inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base px-7 py-3.5 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isBladeBall ? <Disc className="w-5 h-5" /> : <Swords className="w-5 h-5" />}
            <span>{isBladeBall ? 'Blade Ball starten' : 'Jetzt kämpfen'}</span>
          </button>
        </section>
      </main>
    </div>
  );
}
