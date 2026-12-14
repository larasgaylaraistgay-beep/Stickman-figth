import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Coins, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  StickmanFightEngine,
  type EngineConfig,
} from '../game/engine';
import type { HudSnapshot, InputState } from '../game/types';
import { MatchOverOverlay } from './MatchOverOverlay';
import { VirtualControls } from './VirtualControls';

interface FightArenaProps {
  config: EngineConfig;
  initialBestStreak: number;
  gold: number;
  muted: boolean;
  onToggleMute: () => void;
  onBestStreakUpdate: (streak: number) => void;
  onGoldEarned: (amount: number) => void;
  onExitToSelect: () => void;
}

const emptyInput = (): InputState => ({
  left: false,
  right: false,
  jump: false,
  block: false,
  attackPressed: false,
  dashPressed: false,
  powerPressed: false,
});

export function FightArena({
  config,
  initialBestStreak,
  gold,
  muted,
  onToggleMute,
  onBestStreakUpdate,
  onGoldEarned,
  onExitToSelect,
}: FightArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StickmanFightEngine | null>(null);
  const keysDownRef = useRef<Set<string>>(new Set());
  const p1QueuedRef = useRef({ attack: false, dash: false, power: false });
  const p2QueuedRef = useRef({ attack: false, dash: false, power: false });
  const touchHoldRef = useRef({ left: false, right: false, jump: false, block: false });
  const paidGoldThisMatchRef = useRef(false);

  if (!engineRef.current) {
    const eng = new StickmanFightEngine(config);
    eng.bestStreak = initialBestStreak;
    engineRef.current = eng;
  }

  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current!.getHudSnapshot());

  // Sync keyboard listeners (zero pause — Escape does not pause)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key.toLowerCase();

      if (
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)
      ) {
        e.preventDefault();
      }

      soundEngine.unlock();

      if (!e.repeat) {
        // P1 edge-triggered combat actions
        if (key === 'j' || key === 'f' || code === 'Space') {
          p1QueuedRef.current.attack = true;
        }
        if (key === 'k' || key === 'g' || code === 'ShiftLeft') {
          p1QueuedRef.current.dash = true;
        }
        if (key === 'u' || key === 'q' || key === 'r') {
          p1QueuedRef.current.power = true;
        }

        // P2 edge-triggered combat actions (Local 2P)
        if (code === 'Digit1' || code === 'Numpad1' || key === 'n') {
          p2QueuedRef.current.attack = true;
        }
        if (code === 'Digit2' || code === 'Numpad2' || key === 'm') {
          p2QueuedRef.current.dash = true;
        }
        if (code === 'Digit3' || code === 'Numpad3' || key === 'p') {
          p2QueuedRef.current.power = true;
        }
      }

      keysDownRef.current.add(code);
      keysDownRef.current.add(key);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.code);
      keysDownRef.current.delete(e.key.toLowerCase());
    };

    const handleBlur = () => {
      keysDownRef.current.clear();
      touchHoldRef.current = { left: false, right: false, jump: false, block: false };
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Main continuous 60fps loop (NO PAUSE)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;
    let prevBestStreak = initialBestStreak;

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const engine = engineRef.current!;
      const keys = keysDownRef.current;

      const p1Input: InputState = emptyInput();
      const singlePlayer = config.mode !== 'local_2p';

      // P1 Movement (in 1P mode, arrow keys also work for convenience!)
      p1Input.left =
        keys.has('a') || touchHoldRef.current.left || (singlePlayer && keys.has('ArrowLeft'));
      p1Input.right =
        keys.has('d') || touchHoldRef.current.right || (singlePlayer && keys.has('ArrowRight'));
      p1Input.jump =
        keys.has('w') || touchHoldRef.current.jump || (singlePlayer && keys.has('ArrowUp'));
      p1Input.block =
        keys.has('s') ||
        keys.has('l') ||
        touchHoldRef.current.block ||
        (singlePlayer && keys.has('ArrowDown'));

      p1Input.attackPressed = p1QueuedRef.current.attack;
      p1Input.dashPressed = p1QueuedRef.current.dash;
      p1Input.powerPressed = p1QueuedRef.current.power;
      p1QueuedRef.current = { attack: false, dash: false, power: false };

      const p2Input: InputState = emptyInput();
      if (!singlePlayer) {
        p2Input.left = keys.has('ArrowLeft');
        p2Input.right = keys.has('ArrowRight');
        p2Input.jump = keys.has('ArrowUp');
        p2Input.block = keys.has('ArrowDown');
        p2Input.attackPressed = p2QueuedRef.current.attack;
        p2Input.dashPressed = p2QueuedRef.current.dash;
        p2Input.powerPressed = p2QueuedRef.current.power;
      }
      p2QueuedRef.current = { attack: false, dash: false, power: false };

      engine.update(dt, [p1Input, p2Input]);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const targetW = ARENA_WIDTH * dpr;
          const targetH = ARENA_HEIGHT * dpr;
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          engine.render(ctx);
          ctx.restore();
        }
      }

      if (engine.bestStreak > prevBestStreak) {
        prevBestStreak = engine.bestStreak;
        onBestStreakUpdate(prevBestStreak);
      }

      if (engine.phase === 'MATCH_OVER' && !paidGoldThisMatchRef.current && engine.goldEarned > 0) {
        paidGoldThisMatchRef.current = true;
        onGoldEarned(engine.goldEarned);
      }

      hudTick += dt;
      if (hudTick >= 0.04) {
        hudTick = 0;
        setHud(engine.getHudSnapshot());
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [config, initialBestStreak, onBestStreakUpdate, onGoldEarned]);

  const handleRematch = () => {
    soundEngine.unlock();
    paidGoldThisMatchRef.current = false;
    engineRef.current?.resetMatch(config);
    setHud(engineRef.current!.getHudSnapshot());
  };

  const p1 = hud.fighters[0];
  const p2 = hud.fighters[1];

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Compact Arena Header — NO PAUSE button */}
      <header className="border-b border-slate-800/80 bg-[#0E1420] px-4 sm:px-6 py-2.5">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onExitToSelect}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Klassen-Auswahl</span>
            </button>
            <span className="hidden sm:inline text-slate-700">|</span>
            <span className="hidden sm:inline font-display text-lg font-bold text-slate-100 whitespace-nowrap">
              Stickman Klassen-Duell
            </span>
          </div>

          <div className="text-xs text-slate-400 font-mono-tabular whitespace-nowrap">
            {config.mode === 'endless'
              ? `Endlos-Welle ${hud.streak + 1} · Rekord ${hud.bestStreak}`
              : config.mode === 'tournament'
                ? `Turnier · Stufe ${hud.tournamentStage}/3`
                : config.mode === 'boss'
                  ? 'Boss-Kampf'
                  : config.mode === 'multi_bots'
                    ? `1v2 Bots (${hud.enemyTeamAliveCount} aktiv)`
                    : config.mode === 'sudden_death'
                      ? 'Blitz-K.O. (1 HP)'
                      : `Runde ${hud.roundNumber} · Best-of-3`}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-amber-400 whitespace-nowrap">
              <Coins className="w-4 h-4" />
              <span>{gold} Gold</span>
            </span>
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              aria-label={muted ? 'Ton einschalten' : 'Ton stummschalten'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{muted ? 'Ton Aus' : 'Ton An'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Arena Stage */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-3 sm:px-6 py-3 flex flex-col gap-2">
        {/* 2D Canvas Stage (All HUD + Joystick + Buttons directly ON SCREEN) */}
        <div className="relative w-full aspect-[1200/620] bg-[#0B101B] border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
          <canvas
            ref={canvasRef}
            className="w-full h-full block"
          />

          {/* Top On-Screen HUD Overlay (HP, Shield, Cooldowns, Class Stats, Timer) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-2.5 sm:p-4">
            <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2.5 sm:gap-5 bg-slate-950/60 backdrop-blur-sm border border-slate-700/60 rounded-xl px-3 py-2.5 sm:px-4 sm:py-3">
              {/* Fighter 1 On-Screen HP & Stats */}
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-display text-base sm:text-xl font-bold text-slate-50 truncate">
                      {p1.label}
                    </span>
                    <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: p1.color }}>
                      {p1.className}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-xs sm:text-sm font-bold text-slate-50 shrink-0">
                    {Math.max(0, Math.ceil(p1.hp))}/{p1.maxHp} HP
                  </span>
                </div>

                {/* HP Bar */}
                <div className="h-3 sm:h-3.5 bg-slate-900/90 border border-slate-700/80 rounded-md overflow-hidden">
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`,
                      backgroundColor: p1.color,
                    }}
                  />
                </div>

                {/* Cooldowns & Guard Stability */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] sm:text-[11px] font-mono-tabular">
                  <div className="flex items-center gap-2.5">
                    <span className={p1.dashCooldown <= 0 ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                      Dash: {p1.dashCooldown <= 0 ? 'BEREIT' : `${p1.dashCooldown.toFixed(1)}s`}
                    </span>
                    <span className={p1.powerCooldown <= 0 ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                      {p1.powerName}: {p1.powerCooldown <= 0 ? 'BEREIT' : `${p1.powerCooldown.toFixed(1)}s`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <span>Schild</span>
                    <div className="w-12 sm:w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-100"
                        style={{ width: `${Math.max(0, p1.shieldHp)}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Class Stats Row */}
                <div className="hidden sm:flex items-center gap-3 text-[10px] font-mono-tabular text-slate-300/90">
                  <span>ATK {p1.attackDamage}</span>
                  <span>·</span>
                  <span>DASH {p1.dashDamage}</span>
                  <span>·</span>
                  <span>TEMPO {p1.moveSpeed}</span>
                  <span>·</span>
                  <span>BLOCK {Math.round(p1.blockReduction * 100)}%</span>
                  {p1.comboCounter > 1 && (
                    <>
                      <span>·</span>
                      <span className="text-amber-400 font-bold">{p1.comboCounter}x KOMBO</span>
                    </>
                  )}
                </div>
              </div>

              {/* Center Timer & Round Wins */}
              <div className="flex flex-col items-center justify-center px-1.5 sm:px-3">
                <span className="font-mono-tabular text-xl sm:text-3xl font-bold text-slate-50 leading-none">
                  {hud.roundTimer}
                </span>
                {config.mode !== 'endless' && (
                  <div className="flex items-center gap-2 sm:gap-3 mt-1.5 text-xs font-mono-tabular">
                    <div className="flex items-center gap-1">
                      {[0, 1].map((i) => (
                        <span
                          key={i}
                          className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-sm border ${
                            hud.wins[0] > i
                              ? 'bg-amber-400 border-amber-300'
                              : 'bg-slate-800 border-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-slate-500">:</span>
                    <div className="flex items-center gap-1">
                      {[0, 1].map((i) => (
                        <span
                          key={i}
                          className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-sm border ${
                            hud.wins[1] > i
                              ? 'bg-sky-400 border-sky-300'
                              : 'bg-slate-800 border-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Fighter 2 On-Screen HP & Stats */}
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono-tabular text-xs sm:text-sm font-bold text-slate-50 shrink-0">
                    {Math.max(0, Math.ceil(p2.hp))}/{p2.maxHp} HP
                  </span>
                  <div className="flex items-baseline gap-2 min-w-0 justify-end">
                    <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: p2.color }}>
                      {p2.className}
                    </span>
                    <span className="font-display text-base sm:text-xl font-bold text-slate-50 truncate">
                      {p2.label}
                    </span>
                  </div>
                </div>

                {/* HP Bar (drains inward toward center) */}
                <div className="h-3 sm:h-3.5 bg-slate-900/90 border border-slate-700/80 rounded-md overflow-hidden flex justify-end">
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${Math.max(0, (p2.hp / p2.maxHp) * 100)}%`,
                      backgroundColor: p2.color,
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] sm:text-[11px] font-mono-tabular">
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <div className="w-12 sm:w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-100"
                        style={{ width: `${Math.max(0, p2.shieldHp)}%` }}
                      />
                    </div>
                    <span>Schild</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className={p2.dashCooldown <= 0 ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                      Dash: {p2.dashCooldown <= 0 ? 'BEREIT' : `${p2.dashCooldown.toFixed(1)}s`}
                    </span>
                    <span className={p2.powerCooldown <= 0 ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                      {p2.powerName}: {p2.powerCooldown <= 0 ? 'BEREIT' : `${p2.powerCooldown.toFixed(1)}s`}
                    </span>
                  </div>
                </div>

                {/* Class Stats Row */}
                <div className="hidden sm:flex items-center justify-end gap-3 text-[10px] font-mono-tabular text-slate-300/90">
                  {p2.comboCounter > 1 && (
                    <>
                      <span className="text-sky-400 font-bold">{p2.comboCounter}x KOMBO</span>
                      <span>·</span>
                    </>
                  )}
                  <span>ATK {p2.attackDamage}</span>
                  <span>·</span>
                  <span>DASH {p2.dashDamage}</span>
                  <span>·</span>
                  <span>TEMPO {p2.moveSpeed}</span>
                  <span>·</span>
                  <span>BLOCK {Math.round(p2.blockReduction * 100)}%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Live Round / KO Banner (non-blocking, positioned cleanly below top HUD) */}
          {hud.bannerText && hud.phase !== 'MATCH_OVER' && (
            <div className="pointer-events-none absolute inset-x-0 top-28 sm:top-32 flex justify-center">
              <div className="font-display text-4xl sm:text-6xl font-extrabold tracking-wider text-slate-50 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]">
                {hud.bannerText}
              </div>
            </div>
          )}

          {/* On-Screen Joystick (Bottom-Left) & Ability + Jump Buttons (Bottom-Right) */}
          {hud.phase !== 'MATCH_OVER' && (
            <VirtualControls
              fighter={p1}
              onMoveChange={(left, right) => {
                touchHoldRef.current.left = left;
                touchHoldRef.current.right = right;
              }}
              onJumpChange={(holding) => {
                touchHoldRef.current.jump = holding;
              }}
              onBlockChange={(holding) => {
                touchHoldRef.current.block = holding;
              }}
              onAttackTrigger={() => {
                p1QueuedRef.current.attack = true;
              }}
              onDashTrigger={() => {
                p1QueuedRef.current.dash = true;
              }}
              onPowerTrigger={() => {
                p1QueuedRef.current.power = true;
              }}
            />
          )}

          {/* Match Over Overlay */}
          {hud.phase === 'MATCH_OVER' && (
            <MatchOverOverlay
              hud={hud}
              mode={config.mode}
              onRematch={handleRematch}
              onChangeClasses={onExitToSelect}
            />
          )}
        </div>

        {/* Compact Keyboard Hint Strip */}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-slate-400 py-1">
          <span>
            <strong className="text-slate-200">Tastatur S1:</strong> A / D · W Sprung · J/Space Angriff · K/Shift Dash · S Block · U Power
          </span>
          {config.mode === 'local_2p' && (
            <span>
              <strong className="text-sky-300">S2:</strong> ← → ↑ · 1 Angriff · 2 Dash · ↓ Block · 3 Power
            </span>
          )}
        </div>
      </main>
    </div>
  );
}
