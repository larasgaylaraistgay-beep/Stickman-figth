import type { ArenaMapId } from './maps';

export type ClassId =
  | 'assassin'
  | 'titan'
  | 'mage'
  | 'brawler'
  | 'monk'
  | 'reaper'
  | 'warden'
  | 'champion';

export type SkinId =
  | 'default'
  | 'obsidian'
  | 'crimson'
  | 'platinum'
  | 'emerald'
  | 'royal_gold';

export type { ArenaMapId };

export type GameMode =
  | 'vs_ai'
  | 'local_2p'
  | 'endless'
  | 'tournament'
  | 'boss'
  | 'multi_bots'
  | 'sudden_death';

export type AiDifficulty = 'normal' | 'hard' | 'brutal' | 'rushdown' | 'tank';

export type ActiveGame = 'fighter' | 'blade_ball';
export type ScreenPhase = 'CLASS_SELECT' | 'ARENA' | 'BLADE_BALL';
export type MatchPhase = 'FIGHTING' | 'ROUND_END' | 'MATCH_OVER';

export interface SkinDef {
  id: SkinId;
  name: string;
  subtitle: string;
  cost: number;
  bodyColor: string;
  secondaryLimbColor: string;
  outlineColor: string;
  eyeColor: string;
  glowColor: string;
}

export interface ClassStats {
  maxHp: number;
  moveSpeed: number;
  jumpForce: number;
  attackDamage: number;
  attackRange: number;
  attackSpeed: number;
  dashDamage: number;
  dashSpeed: number;
  dashCooldown: number;
  blockReduction: number;
  powerCooldown: number;
  ratingHp: number;
  ratingSpeed: number;
  ratingAttack: number;
  ratingDefense: number;
}

export interface FighterClassDef {
  id: ClassId;
  name: string;
  role: string;
  weaponLabel: string;
  cost: number; // 0 = starter class
  color: string;
  accentColor: string;
  trailColor: string;
  powerName: string;
  powerSummary: string;
  stats: ClassStats;
}

export type FighterAction =
  | 'idle'
  | 'run'
  | 'jump'
  | 'attack'
  | 'dash_attack'
  | 'block'
  | 'power'
  | 'hitstun'
  | 'ko';

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  action: FighterAction;
  actionTimer: number;
  color: string;
  alpha: number;
}

export interface Projectile {
  id: number;
  ownerIndex: number;
  ownerTeam: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  width: number;
  height: number;
  damage: number;
  knockbackX: number;
  knockbackY: number;
  color: string;
  kind: 'bolt' | 'beam' | 'shockwave' | 'ice_spike' | 'crescent' | 'solar_pillar';
  life: number;
  maxLife: number;
  hitTargets: Set<number>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface SlashArc {
  x: number;
  y: number;
  facing: 1 | -1;
  radius: number;
  startAngle: number;
  endAngle: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface FighterState {
  index: number;
  team: 0 | 1;
  label: string;
  isAi: boolean;
  isBoss: boolean;
  classDef: FighterClassDef;
  skinDef: SkinDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;

  hp: number;
  maxHp: number;
  shieldHp: number;

  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  comboStep: 0 | 1 | 2;
  comboResetTimer: number;
  hasHitCurrentSwing: boolean;

  dashCooldownTimer: number;
  powerCooldownTimer: number;
  blockStartTimer: number;
  parryFlashTimer: number;
  rageTimer: number;
  invulnTimer: number;

  hitCount: number;
  comboCounter: number;
  comboDisplayTimer: number;

  totalDamageDealt: number;
  parriesLanded: number;
  dashHitsLanded: number;
  powersUsed: number;

  aiThinkTimer: number;
  aiDesiredRange: number;
  aiBlockingTimer: number;
}

export interface HudSnapshot {
  phase: MatchPhase;
  roundNumber: number;
  roundTimer: number;
  wins: [number, number];
  streak: number;
  bestStreak: number;
  tournamentStage: number; // 1..3
  winnerTeam: 0 | 1 | null;
  bannerText: string | null;
  goldEarned: number;
  fighters: [FighterHudInfo, FighterHudInfo];
  enemyTeamAliveCount: number;
  enemyTeamTotalCount: number;
}

export interface FighterHudInfo {
  label: string;
  classId: ClassId;
  className: string;
  color: string;
  hp: number;
  maxHp: number;
  shieldHp: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  powerCooldown: number;
  powerMaxCooldown: number;
  powerName: string;
  action: FighterAction;
  rageActive: boolean;
  comboCounter: number;
  totalDamageDealt: number;
  parriesLanded: number;
  dashHitsLanded: number;
  powersUsed: number;
  attackDamage: number;
  dashDamage: number;
  moveSpeed: number;
  blockReduction: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  attackPressed: boolean;
  dashPressed: boolean;
  powerPressed: boolean;
}
