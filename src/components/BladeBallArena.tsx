import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Coins, RotateCcw, Shield, Swords, Volume2, VolumeX, Zap } from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  BB_HEIGHT,
  BB_WIDTH,
  BladeBallEngine,
  type BBInput,
  type BladeBallConfig,
  type BladeBallHud,
} from '../game/bladeball';

interface BladeBallArenaProps {
  config: BladeBallConfig;
  gold: number;
  muted: boolean;
  onToggleMute: () => void;
  onGoldEarned: (amount: number) => void;
  onExitToMenu: () => void;
}

export function BladeBallArena({
  config,
  gold,
  muted,
  onToggleMute,
  onGoldEarned,
  onExitToMenu,
}: BladeBallArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BladeBallEngine | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const queuedRef = useRef({ parry: false, ability: false });
  const stickMoveRef = useRef({ x: 0, y: 0 });
  const paidGoldRef = useRef(false);

  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  if (!engineRef.current) {
    engineRef.current = new BladeBallEngine(config);
  }

  const [hud, setHud] = useState<BladeBallHud>(() => engineRef.current!.getHud());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key.toLowerCase();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      soundEngine.unlock();
      if (!e.repeat) {
        if (code === 'Space' || key === 'j' || key === 'f') {
          queuedRef.current.parry = true;
        }
        if (key === 'q' || key === 'e' || key === 'k' || code === 'ShiftLeft') {
          queuedRef.current.ability = true;
        }
      }
      keysRef.current.add(code);
      keysRef.current.add(key);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      keysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysRef.current.clear();
      stickMoveRef.current = { x: 0, y: 0 };
      setKnobOffset({ x: 0, y: 0 });
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let hudTick = 0;

    const frame = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;

      const keys = keysRef.current;
      let mx = stickMoveRef.current.x;
      let my = stickMoveRef.current.y;
      if (keys.has('a') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('w') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) my += 1;

      const inp: BBInput = {
        moveX: mx,
        moveY: my,
        parryPressed: queuedRef.current.parry,
        abilityPressed: queuedRef.current.ability,
      };
      queuedRef.current = { parry: false, ability: false };

      const engine = engineRef.current!;
      engine.update(dt, inp);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const tw = BB_WIDTH * dpr;
          const th = BB_HEIGHT * dpr;
          if (canvas.width !== tw || canvas.height !== th) {
            canvas.width = tw;
            canvas.height = th;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          engine.render(ctx);
          ctx.restore();
        }
      }

      if (engine.phase === 'GAME_OVER' && !paidGoldRef.current && engine.goldEarned > 0) {
        paidGoldRef.current = true;
        onGoldEarned(engine.goldEarned);
      }

      hudTick += dt;
      if (hudTick >= 0.04) {
        hudTick = 0;
        setHud(engine.getHud());
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [onGoldEarned]);

  const handleRestart = () => {
    soundEngine.unlock();
    paidGoldRef.current = false;
    engineRef.current?.initMatch();
    setHud(engineRef.current!.getHud());
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = joystickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const maxR = 46;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    stickMoveRef.current = {
      x: Math.abs(dx) > 8 ? dx / maxR : 0,
      y: Math.abs(dy) > 8 ? dy / maxR : 0,
    };
  };

  const resetStick = () => {
    stickPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    stickMoveRef.current = { x: 0, y: 0 };
  };

  const parryReady = hud.playerParryCooldown <= 0;
  const abilityReady = hud.playerAbilityCooldown <= 0;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Header (NO PAUSE) */}
      <header className="border-b border-slate-800/80 bg-[#0E1420] px-4 sm:px-6 py-2.5">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onExitToMenu}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Zurück zum Menü</span>
            </button>
            <span className="hidden sm:inline text-slate-700">|</span>
            <span className="hidden sm:inline font-display text-lg font-bold text-slate-100 whitespace-nowrap">
              Blade Ball Arena
            </span>
          </div>

          <div className="text-xs text-slate-400 font-mono-tabular whitespace-nowrap">
            Übrig: {hud.aliveCount}/{hud.totalPlayers} · Ball-Tempo: {hud.ballSpeed}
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
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{muted ? 'Ton Aus' : 'Ton An'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Blade Ball Screen */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-3 sm:px-6 py-3 flex flex-col gap-2">
        <div className="relative w-full aspect-[1200/620] bg-[#070A11] border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
          <canvas
            ref={canvasRef}
            onPointerDown={() => {
              soundEngine.unlock();
              queuedRef.current.parry = true;
            }}
            className="w-full h-full block cursor-crosshair"
          />

          {/* Top On-Screen Blade Ball Stats HUD */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-3 sm:p-4 flex items-start justify-between gap-4">
            <div className="bg-slate-950/65 backdrop-blur-sm border border-slate-700/70 rounded-xl px-4 py-2.5 flex items-center gap-5 text-xs font-mono-tabular">
              <div>
                <span className="text-slate-400 block text-[10px]">ÜBRIG</span>
                <span className="text-slate-50 font-bold text-base">
                  {hud.aliveCount}/{hud.totalPlayers}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">BALL-TEMPO</span>
                <span className="text-amber-400 font-bold text-base">{hud.ballSpeed}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">KILLS</span>
                <span className="text-emerald-400 font-bold text-base">{hud.playerKills}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">PARRIES</span>
                <span className="text-sky-400 font-bold text-base">{hud.playerParries}</span>
              </div>
            </div>

            {/* Danger Target Indicator */}
            <div
              className={`rounded-xl px-4 py-2.5 border backdrop-blur-sm font-display text-lg sm:text-xl font-extrabold tracking-wide ${
                hud.isPlayerTargeted
                  ? 'bg-red-600/80 border-red-400 text-white'
                  : 'bg-slate-950/65 border-slate-700/70 text-slate-200'
              }`}
            >
              {hud.isPlayerTargeted ? 'ACHTUNG: DU BIST ZIEL!' : `ZIEL: ${hud.targetName}`}
            </div>
          </div>

          {/* Center Banner */}
          {hud.bannerText && hud.phase !== 'GAME_OVER' && (
            <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center">
              <div className="font-display text-5xl sm:text-6xl font-extrabold text-slate-50 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]">
                {hud.bannerText}
              </div>
            </div>
          )}

          {/* On-Screen 360° Joystick (Bottom-Left) + Large Parry & Ability Buttons (Bottom-Right) */}
          {hud.phase !== 'GAME_OVER' && hud.playerAlive && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between p-4 sm:p-6 select-none">
              <div
                ref={joystickBaseRef}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  soundEngine.unlock();
                  stickPointerIdRef.current = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateStick(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (stickPointerIdRef.current !== e.pointerId) return;
                  updateStick(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (stickPointerIdRef.current !== e.pointerId) return;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  resetStick();
                }}
                onPointerCancel={() => resetStick()}
                className="pointer-events-auto relative w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-slate-950/60 backdrop-blur-sm border-2 border-slate-500/75 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-xl"
              >
                <div className="absolute inset-x-4 h-px bg-slate-700/60 pointer-events-none" />
                <div className="absolute inset-y-4 w-px bg-slate-700/60 pointer-events-none" />
                <div
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-slate-100/90 border-2 border-slate-300 shadow-lg pointer-events-none"
                  style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
                />
              </div>

              <div className="pointer-events-auto flex items-center gap-3 sm:gap-4 touch-none">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    soundEngine.unlock();
                    queuedRef.current.ability = true;
                  }}
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full backdrop-blur-sm border-2 flex flex-col items-center justify-center gap-1 font-bold shadow-xl transition-colors cursor-pointer ${
                    abilityReady
                      ? 'bg-slate-950/70 hover:bg-slate-900 active:bg-purple-500 border-purple-400/80 text-purple-200'
                      : 'bg-slate-950/55 border-slate-700 text-slate-400'
                  }`}
                >
                  <Zap className="w-6 h-6" />
                  <span className="text-xs leading-none">{hud.playerAbilityName.split('-')[0]}</span>
                  <span className="font-mono-tabular text-[11px] leading-none">
                    {abilityReady ? 'BEREIT' : `${hud.playerAbilityCooldown.toFixed(1)}s`}
                  </span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    soundEngine.unlock();
                    queuedRef.current.parry = true;
                  }}
                  className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full backdrop-blur-sm border-2 flex flex-col items-center justify-center gap-1 font-extrabold shadow-xl transition-colors cursor-pointer ${
                    parryReady
                      ? 'bg-slate-950/75 hover:bg-slate-900 active:bg-amber-400 active:text-slate-950 border-amber-400 text-amber-300'
                      : 'bg-slate-950/55 border-slate-700 text-slate-400'
                  }`}
                >
                  {parryReady ? <Swords className="w-7 h-7" /> : <Shield className="w-7 h-7" />}
                  <span className="text-sm leading-none">PARRY</span>
                  <span className="font-mono-tabular text-[11px] leading-none">
                    {parryReady ? 'BEREIT' : `${hud.playerParryCooldown.toFixed(1)}s`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Game Over Modal */}
          {hud.phase === 'GAME_OVER' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070A10]/85 backdrop-blur-sm p-4">
              <div className="w-full max-w-md bg-[#131A28] border border-slate-700 rounded-2xl p-6 text-center shadow-2xl">
                <p className="text-xs font-medium text-slate-400 mb-1">Blade Ball · Endergebnis</p>
                <h2
                  className={`font-display text-4xl sm:text-5xl font-extrabold ${
                    hud.playerPlacement === 1 ? 'text-amber-400' : 'text-slate-100'
                  }`}
                >
                  {hud.playerPlacement === 1 ? '#1 SIEGER!' : `PLATZ #${hud.playerPlacement}`}
                </h2>

                <div className="mt-3 inline-flex items-center gap-2 bg-amber-500/15 border border-amber-400/40 rounded-lg px-4 py-1.5 text-sm font-mono-tabular text-amber-300 font-bold">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span>+{hud.goldEarned} Gold verdient!</span>
                </div>

                <div className="grid grid-cols-3 gap-3 my-5 bg-[#0E1420] border border-slate-800 rounded-xl p-4 text-xs font-mono-tabular">
                  <div>
                    <span className="text-slate-400 block">Kills</span>
                    <span className="text-slate-100 font-bold text-base">{hud.playerKills}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Parries</span>
                    <span className="text-slate-100 font-bold text-base">{hud.playerParries}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Max Tempo</span>
                    <span className="text-amber-400 font-bold text-base">{hud.maxBallSpeed}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-5 py-3 rounded-xl transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Nochmal</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExitToMenu}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm px-5 py-3 rounded-xl transition-colors cursor-pointer"
                  >
                    Menü &amp; Shop
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="text-center text-xs text-slate-400 py-1">
          <strong>Blade Ball Steuerung:</strong> WASD / Pfeile / Joystick zum Ausweichen · Leertaste / Klick / PARRY-Button zum Abwehren · Q / Shift für Fähigkeit
        </div>
      </main>
    </div>
  );
}
