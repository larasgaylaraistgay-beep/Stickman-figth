import { ArrowUp, Shield, Swords, Zap } from 'lucide-react';
import { useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import type { FighterHudInfo } from '../game/types';

interface VirtualControlsProps {
  fighter: FighterHudInfo;
  onMoveChange: (left: boolean, right: boolean) => void;
  onJumpChange: (holding: boolean) => void;
  onBlockChange: (holding: boolean) => void;
  onAttackTrigger: () => void;
  onDashTrigger: () => void;
  onPowerTrigger: () => void;
}

export function VirtualControls({
  fighter,
  onMoveChange,
  onJumpChange,
  onBlockChange,
  onAttackTrigger,
  onDashTrigger,
  onPowerTrigger,
}: VirtualControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [stickDir, setStickDir] = useState<'left' | 'right' | 'center'>('center');

  const maxRadius = 44;
  const deadzone = 11;

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    setKnobOffset({ x: dx, y: dy });

    const left = dx < -deadzone;
    const right = dx > deadzone;
    setStickDir(left ? 'left' : right ? 'right' : 'center');
    onMoveChange(left, right);
  };

  const resetStick = () => {
    activePointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setStickDir('center');
    onMoveChange(false, false);
  };

  const dashReady = fighter.dashCooldown <= 0;
  const powerReady = fighter.powerCooldown <= 0;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between p-3 sm:p-6 select-none">
      {/* Bottom-Left Larger On-Screen Joystick */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.preventDefault();
          soundEngine.unlock();
          activePointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          resetStick();
        }}
        className="pointer-events-auto relative w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-slate-950/60 backdrop-blur-sm border-2 border-slate-500/75 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shrink-0 shadow-xl"
        aria-label="On-Screen Joystick"
      >
        <div className="absolute inset-x-4 h-px bg-slate-700/60 pointer-events-none" />
        <div className="absolute inset-y-4 w-px bg-slate-700/60 pointer-events-none" />

        <span
          className={`absolute left-2.5 text-xs sm:text-sm font-bold pointer-events-none transition-colors ${
            stickDir === 'left' ? 'text-amber-400' : 'text-slate-500'
          }`}
        >
          ◀
        </span>
        <span
          className={`absolute right-2.5 text-xs sm:text-sm font-bold pointer-events-none transition-colors ${
            stickDir === 'right' ? 'text-amber-400' : 'text-slate-500'
          }`}
        >
          ▶
        </span>

        <div
          className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-slate-100/90 border-2 border-slate-300 shadow-lg pointer-events-none transition-transform duration-75"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Bottom-Right Larger On-Screen Ability Buttons + Jump Button */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5 sm:gap-3 touch-none">
        {/* Top Row: Block, Dash, Power */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              soundEngine.unlock();
              e.currentTarget.setPointerCapture(e.pointerId);
              onBlockChange(true);
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              onBlockChange(false);
            }}
            onPointerCancel={() => onBlockChange(false)}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-slate-950/65 backdrop-blur-sm hover:bg-slate-900/80 active:bg-sky-500 active:text-slate-950 border-2 border-sky-400/65 flex flex-col items-center justify-center gap-1 text-sky-300 font-semibold shadow-xl transition-colors cursor-pointer"
          >
            <Shield className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-[11px] sm:text-xs leading-none font-bold">Block</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              soundEngine.unlock();
              onDashTrigger();
            }}
            className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full backdrop-blur-sm border-2 flex flex-col items-center justify-center gap-1 font-semibold shadow-xl transition-colors cursor-pointer ${
              dashReady
                ? 'bg-slate-950/65 hover:bg-slate-900/80 active:bg-amber-500 active:text-slate-950 border-amber-400/75 text-amber-300'
                : 'bg-slate-950/55 border-slate-700/70 text-slate-400'
            }`}
          >
            <span className="text-xs sm:text-sm leading-none font-bold">Dash</span>
            <span className="font-mono-tabular text-[11px] sm:text-xs leading-none">
              {dashReady ? 'OK' : `${fighter.dashCooldown.toFixed(1)}s`}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              soundEngine.unlock();
              onPowerTrigger();
            }}
            className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full backdrop-blur-sm border-2 flex flex-col items-center justify-center gap-1 font-semibold shadow-xl transition-colors cursor-pointer ${
              powerReady
                ? 'bg-slate-950/65 hover:bg-slate-900/80 active:bg-purple-500 active:text-white border-purple-400/80 text-purple-200'
                : 'bg-slate-950/55 border-slate-700/70 text-slate-400'
            }`}
          >
            <Zap className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="font-mono-tabular text-[11px] sm:text-xs leading-none font-bold">
              {powerReady ? 'Power' : `${fighter.powerCooldown.toFixed(1)}s`}
            </span>
          </button>
        </div>

        {/* Bottom Row: Larger Attack + Jump */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              soundEngine.unlock();
              onAttackTrigger();
            }}
            className="w-[74px] h-[74px] sm:w-24 sm:h-24 rounded-full bg-slate-950/70 backdrop-blur-sm hover:bg-slate-900/85 active:bg-slate-100 active:text-slate-950 border-2 border-slate-300/80 flex flex-col items-center justify-center gap-1 text-slate-100 font-bold shadow-xl transition-colors cursor-pointer"
          >
            <Swords className="w-6 h-6 sm:w-7 sm:h-7" />
            <span className="text-xs sm:text-sm leading-none">Angriff</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              soundEngine.unlock();
              e.currentTarget.setPointerCapture(e.pointerId);
              onJumpChange(true);
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              onJumpChange(false);
            }}
            onPointerCancel={() => onJumpChange(false)}
            className="w-[74px] h-[74px] sm:w-24 sm:h-24 rounded-full bg-slate-950/70 backdrop-blur-sm hover:bg-slate-900/85 active:bg-emerald-500 active:text-slate-950 border-2 border-emerald-400/80 flex flex-col items-center justify-center gap-1 text-emerald-300 font-bold shadow-xl transition-colors cursor-pointer"
          >
            <ArrowUp className="w-6 h-6 sm:w-7 sm:h-7" />
            <span className="text-xs sm:text-sm leading-none">Sprung</span>
          </button>
        </div>
      </div>
    </div>
  );
}
