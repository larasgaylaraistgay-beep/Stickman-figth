import { Coins, RotateCcw, Users } from 'lucide-react';
import type { GameMode, HudSnapshot } from '../game/types';

interface MatchOverOverlayProps {
  hud: HudSnapshot;
  mode: GameMode;
  onRematch: () => void;
  onChangeClasses: () => void;
}

export function MatchOverOverlay({
  hud,
  mode,
  onRematch,
  onChangeClasses,
}: MatchOverOverlayProps) {
  const winner = hud.winnerTeam !== null ? hud.fighters[hud.winnerTeam] : null;
  const p1 = hud.fighters[0];
  const p2 = hud.fighters[1];

  const headline =
    mode === 'endless'
      ? `Serie beendet (${hud.streak} Siege)`
      : mode === 'tournament'
        ? hud.winnerTeam === 0
          ? 'Turnier-Champion!'
          : `Aus im ${hud.tournamentStage === 1 ? 'Viertelfinale' : hud.tournamentStage === 2 ? 'Halbfinale' : 'Finale'}`
        : winner
          ? hud.winnerTeam === 0
            ? 'Du gewinnst!'
            : `${winner.label} gewinnt!`
          : 'Unentschieden';

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070A10]/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl bg-[#131A28] border border-slate-700/80 rounded-2xl p-6 sm:p-7 shadow-2xl">
        <div className="text-center border-b border-slate-800 pb-4">
          <p className="text-xs font-medium text-slate-400 mb-1">
            {mode === 'endless'
              ? `Endlos-Arena · Serie: ${hud.streak} · Rekord: ${hud.bestStreak}`
              : mode === 'tournament'
                ? `4er-Turnier · Runde ${hud.tournamentStage} von 3`
                : `Match beendet · Endstand ${hud.wins[0]} : ${hud.wins[1]}`}
          </p>
          <h2
            className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide"
            style={{ color: winner ? winner.color : '#F8FAFC' }}
          >
            {headline}
          </h2>
          {winner && (
            <p className="text-sm text-slate-300 mt-1">
              Sieger-Klasse: <span className="font-semibold text-slate-100">{winner.className}</span>
            </p>
          )}

          {/* Gold Reward Banner */}
          <div className="mt-3 inline-flex items-center gap-2 bg-amber-500/15 border border-amber-400/40 rounded-lg px-4 py-1.5 text-sm font-mono-tabular text-amber-300 font-bold">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>+{hud.goldEarned} Gold verdient!</span>
          </div>
        </div>

        {/* Combat Stats Breakdown */}
        <div className="grid grid-cols-2 gap-4 my-5">
          {[p1, p2].map((f, idx) => (
            <div key={idx} className="bg-[#0E1420] border border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-300">{f.label}</span>
                <span className="text-xs font-medium" style={{ color: f.color }}>
                  {f.className}
                </span>
              </div>
              <div className="space-y-1.5 text-xs font-mono-tabular">
                <div className="flex justify-between">
                  <span className="text-slate-400">Schaden gesamt</span>
                  <span className="text-slate-100 font-bold">{f.totalDamageDealt}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Dash-Treffer</span>
                  <span className="text-slate-100 font-bold">{f.dashHitsLanded}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Parries</span>
                  <span className="text-slate-100 font-bold">{f.parriesLanded}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Powers genutzt</span>
                  <span className="text-slate-100 font-bold">{f.powersUsed}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Instant Actions */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <button
            type="button"
            onClick={onRematch}
            className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Sofort Revanche</span>
          </button>
          <button
            type="button"
            onClick={onChangeClasses}
            className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm px-5 py-3 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span>Klassen &amp; Shop</span>
          </button>
        </div>
      </div>
    </div>
  );
}
