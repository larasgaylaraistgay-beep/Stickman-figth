import { soundEngine } from './audio';
import { FIGHTER_CLASSES, getClassById } from './classes';
import { getMapById, type ArenaMapDef, type ArenaMapId } from './maps';
import { getSkinById } from './skins';
import type {
  Afterimage,
  AiDifficulty,
  ClassId,
  FighterAction,
  FighterClassDef,
  FighterHudInfo,
  FighterState,
  FloatingText,
  GameMode,
  HudSnapshot,
  InputState,
  MatchPhase,
  Particle,
  Projectile,
  SkinDef,
  SkinId,
  SlashArc,
} from './types';

export const ARENA_WIDTH = 1200;
export const ARENA_HEIGHT = 620;
export const GROUND_Y = 460;
export const ARENA_LEFT = 48;
export const ARENA_RIGHT = ARENA_WIDTH - 48;
const GRAVITY = 1950;

export interface EngineConfig {
  mode: GameMode;
  p1ClassId: ClassId;
  p2ClassId: ClassId;
  p1SkinId: SkinId;
  aiDifficulty: AiDifficulty;
  mapId: ArenaMapId;
}

export class StickmanFightEngine {
  public config: EngineConfig;
  public fighters: FighterState[] = [];
  public phase: MatchPhase = 'FIGHTING';
  public roundNumber = 1;
  public roundTimer = 99;
  public wins: [number, number] = [0, 0];
  public streak = 0;
  public bestStreak = 0;
  public tournamentStage = 1;
  public winnerTeam: 0 | 1 | null = null;
  public goldEarned = 0;
  public bannerText: string | null = 'KAMPF!';
  private bannerTimer = 1.15;
  private roundEndTimer = 0;

  private mapDef: ArenaMapDef;
  private bgImage: HTMLImageElement | null = null;
  private bgImageLoaded = false;

  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private slashArcs: SlashArc[] = [];
  private afterimages: Afterimage[] = [];
  private floatingTexts: FloatingText[] = [];
  private ambientMotes: { x: number; y: number; r: number; vx: number; vy: number; a: number }[] = [];

  private nextProjId = 1;
  private hitStopTimer = 0;
  private shakeIntensity = 0;
  private timeElapsed = 0;

  constructor(config: EngineConfig) {
    this.config = { ...config };
    this.mapDef = getMapById(config.mapId);
    this.loadMapImage(this.mapDef.imageUrl);
    this.spawnRoundFighters(true);
    this.initAmbientMotes();
  }

  private loadMapImage(url: string) {
    if (typeof Image === 'undefined') return;
    this.bgImageLoaded = false;
    const img = new Image();
    img.onload = () => {
      this.bgImageLoaded = true;
    };
    img.src = url;
    this.bgImage = img;
  }

  private initAmbientMotes() {
    this.ambientMotes = [];
    const count = this.mapDef.moteDirection === 'down' ? 55 : 36;
    for (let i = 0; i < count; i++) {
      const isRain = this.mapDef.moteDirection === 'down';
      this.ambientMotes.push({
        x: Math.random() * ARENA_WIDTH,
        y: Math.random() * ARENA_HEIGHT,
        r: isRain ? 1.4 : 1.2 + Math.random() * 2.4,
        vx: isRain ? -45 : (Math.random() - 0.5) * 24,
        vy: isRain ? 360 + Math.random() * 140 : -18 - Math.random() * 28,
        a: 0.25 + Math.random() * 0.45,
      });
    }
  }

  private createFighter(
    index: number,
    team: 0 | 1,
    label: string,
    isAi: boolean,
    isBoss: boolean,
    classDef: FighterClassDef,
    skinDef: SkinDef,
    x: number,
    facing: 1 | -1
  ): FighterState {
    let maxHp = classDef.stats.maxHp;
    if (this.config.mode === 'sudden_death') {
      maxHp = 1;
    } else if (isBoss) {
      maxHp = Math.round(classDef.stats.maxHp * 1.55);
    }

    return {
      index,
      team,
      label,
      isAi,
      isBoss,
      classDef,
      skinDef,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing,
      grounded: true,
      hp: maxHp,
      maxHp,
      shieldHp: 100,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      comboStep: 0,
      comboResetTimer: 0,
      hasHitCurrentSwing: false,
      dashCooldownTimer: 0,
      powerCooldownTimer: 0,
      blockStartTimer: 0,
      parryFlashTimer: 0,
      rageTimer: 0,
      invulnTimer: 0,
      hitCount: 0,
      comboCounter: 0,
      comboDisplayTimer: 0,
      totalDamageDealt: 0,
      parriesLanded: 0,
      dashHitsLanded: 0,
      powersUsed: 0,
      aiThinkTimer: 0.14 + Math.random() * 0.1,
      aiDesiredRange: classDef.id === 'mage' ? 170 : 84,
      aiBlockingTimer: 0,
    };
  }

  private spawnRoundFighters(fullStatReset: boolean) {
    const prevP1 = this.fighters[0];
    const prevP2 = this.fighters[1];

    const p1 = this.createFighter(
      0,
      0,
      'Spieler 1',
      false,
      false,
      getClassById(this.config.p1ClassId),
      getSkinById(this.config.p1SkinId),
      280,
      1
    );

    if (!fullStatReset && prevP1) {
      p1.totalDamageDealt = prevP1.totalDamageDealt;
      p1.parriesLanded = prevP1.parriesLanded;
      p1.dashHitsLanded = prevP1.dashHitsLanded;
      p1.powersUsed = prevP1.powersUsed;
    }

    const defaultEnemySkin = getSkinById('default');
    const isLocal2P = this.config.mode === 'local_2p';
    const isBoss = this.config.mode === 'boss';

    if (this.config.mode === 'multi_bots') {
      const bot1Class = getClassById(this.config.p2ClassId);
      const otherPool = FIGHTER_CLASSES.filter((c) => c.id !== bot1Class.id);
      const bot2Class = otherPool[Math.floor(Math.random() * otherPool.length)] ?? bot1Class;

      const bot1 = this.createFighter(
        1,
        1,
        'Bot 1',
        true,
        false,
        bot1Class,
        getSkinById('obsidian'),
        ARENA_WIDTH - 340,
        -1
      );
      const bot2 = this.createFighter(
        2,
        1,
        'Bot 2',
        true,
        false,
        bot2Class,
        getSkinById('crimson'),
        ARENA_WIDTH - 190,
        -1
      );
      // Scale multi-bot HP slightly so 1v2 is intense and fair
      bot1.maxHp = Math.round(bot1.maxHp * 0.72);
      bot1.hp = bot1.maxHp;
      bot2.maxHp = Math.round(bot2.maxHp * 0.72);
      bot2.hp = bot2.maxHp;

      this.fighters = [p1, bot1, bot2];
    } else {
      const p2 = this.createFighter(
        1,
        1,
        isLocal2P ? 'Spieler 2' : isBoss ? 'BOSS-OVERLORD' : 'KI-Gegner',
        !isLocal2P,
        isBoss,
        getClassById(this.config.p2ClassId),
        isBoss ? getSkinById('royal_gold') : defaultEnemySkin,
        ARENA_WIDTH - 280,
        -1
      );

      if (!fullStatReset && prevP2) {
        p2.totalDamageDealt = prevP2.totalDamageDealt;
        p2.parriesLanded = prevP2.parriesLanded;
        p2.dashHitsLanded = prevP2.dashHitsLanded;
        p2.powersUsed = prevP2.powersUsed;
      }

      this.fighters = [p1, p2];
    }
  }

  public resetMatch(newConfig?: EngineConfig) {
    if (newConfig) {
      this.config = { ...newConfig };
      this.mapDef = getMapById(newConfig.mapId);
      this.loadMapImage(this.mapDef.imageUrl);
      this.initAmbientMotes();
    }
    this.wins = [0, 0];
    this.roundNumber = 1;
    this.streak = 0;
    this.tournamentStage = 1;
    this.winnerTeam = null;
    this.goldEarned = 0;
    this.resetRound(true);
  }

  private resetRound(fullStatReset = false) {
    this.spawnRoundFighters(fullStatReset);
    this.projectiles = [];
    this.particles = [];
    this.slashArcs = [];
    this.afterimages = [];
    this.floatingTexts = [];
    this.roundTimer = 99;
    this.phase = 'FIGHTING';
    this.hitStopTimer = 0;
    this.shakeIntensity = 0;

    if (this.config.mode === 'endless') {
      this.bannerText = `WELLE ${this.streak + 1}`;
    } else if (this.config.mode === 'tournament') {
      const stageName =
        this.tournamentStage === 1
          ? 'VIERTELFINALE'
          : this.tournamentStage === 2
            ? 'HALBFINALE'
            : 'FINALE!';
      this.bannerText = stageName;
    } else if (this.config.mode === 'boss') {
      this.bannerText = 'BOSS-KAMPF!';
    } else if (this.config.mode === 'multi_bots') {
      this.bannerText = '1 VS 2 BOTS!';
    } else if (this.config.mode === 'sudden_death') {
      this.bannerText = 'BLITZ-K.O. (1 HP)!';
    } else {
      this.bannerText = `RUNDE ${this.roundNumber}`;
    }
    this.bannerTimer = 1.25;
  }

  public update(dt: number, inputs: [InputState, InputState]) {
    const clampedDt = Math.min(dt, 0.045);
    this.timeElapsed += clampedDt;

    for (const m of this.ambientMotes) {
      m.x += m.vx * clampedDt;
      m.y += m.vy * clampedDt;
      if (this.mapDef.moteDirection === 'down') {
        if (m.y > GROUND_Y) {
          m.y = -10;
          m.x = Math.random() * ARENA_WIDTH;
        }
      } else if (m.y < 30) {
        m.y = GROUND_Y + 40;
        m.x = Math.random() * ARENA_WIDTH;
      }
      if (m.x < 0) m.x = ARENA_WIDTH;
      if (m.x > ARENA_WIDTH) m.x = 0;
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - clampedDt * 38);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= clampedDt;
      if (this.bannerTimer <= 0 && this.phase === 'FIGHTING') {
        this.bannerText = null;
      }
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= clampedDt;
      this.updateParticlesAndTexts(clampedDt * 0.25);
      return;
    }

    if (this.phase === 'ROUND_END') {
      this.roundEndTimer -= clampedDt;
      this.updateParticlesAndTexts(clampedDt);
      for (const f of this.fighters) {
        this.updateFighterPhysicsOnly(f, clampedDt);
      }
      if (this.roundEndTimer <= 0) {
        this.advanceAfterRoundEnd();
      }
      return;
    }

    if (this.phase === 'MATCH_OVER') {
      this.updateParticlesAndTexts(clampedDt);
      for (const f of this.fighters) {
        this.updateFighterPhysicsOnly(f, clampedDt);
      }
      return;
    }

    // FIGHTING
    this.roundTimer = Math.max(0, this.roundTimer - clampedDt);

    for (const f of this.fighters) {
      if (f.action === 'ko') {
        this.updateFighterPhysicsOnly(f, clampedDt);
        continue;
      }
      const nearestFoe = this.getNearestLivingEnemy(f);
      const input = f.isAi
        ? this.computeAiInput(f, nearestFoe, clampedDt)
        : f.index === 0
          ? inputs[0]
          : inputs[1];
      this.updateFighter(f, nearestFoe, input, clampedDt);
    }

    this.resolveBodyOverlap();
    this.updateProjectiles(clampedDt);
    this.updateParticlesAndTexts(clampedDt);

    const team0Alive = this.fighters.some((f) => f.team === 0 && f.hp > 0);
    const team1Alive = this.fighters.some((f) => f.team === 1 && f.hp > 0);

    if (!team0Alive || !team1Alive) {
      this.handleRoundKO(!team0Alive, !team1Alive);
    } else if (this.roundTimer <= 0) {
      this.handleRoundTimeout();
    }
  }

  private getNearestLivingEnemy(f: FighterState): FighterState {
    const enemies = this.fighters.filter((other) => other.team !== f.team && other.hp > 0);
    if (enemies.length === 0) {
      return this.fighters.find((other) => other.team !== f.team) ?? this.fighters[1];
    }
    let best = enemies[0];
    let bestDist = Math.abs(best.x - f.x);
    for (let i = 1; i < enemies.length; i++) {
      const d = Math.abs(enemies[i].x - f.x);
      if (d < bestDist) {
        best = enemies[i];
        bestDist = d;
      }
    }
    return best;
  }

  private advanceAfterRoundEnd() {
    const p1Alive = this.fighters[0].hp > 0;

    if (this.config.mode === 'endless') {
      if (!p1Alive) {
        this.finishMatch(1);
      } else {
        const nextIdx = Math.floor(Math.random() * FIGHTER_CLASSES.length);
        this.config.p2ClassId = FIGHTER_CLASSES[nextIdx].id;
        this.roundNumber += 1;
        this.resetRound(false);
      }
      return;
    }

    if (this.config.mode === 'tournament') {
      if (!p1Alive) {
        this.finishMatch(1);
      } else if (this.tournamentStage >= 3) {
        this.finishMatch(0);
      } else {
        this.tournamentStage += 1;
        const pool = FIGHTER_CLASSES.filter((c) => c.id !== this.config.p2ClassId);
        const nextEnemy = pool[Math.floor(Math.random() * pool.length)] ?? FIGHTER_CLASSES[0];
        this.config.p2ClassId = nextEnemy.id;
        this.roundNumber += 1;
        this.resetRound(false);
      }
      return;
    }

    if (this.config.mode === 'boss' || this.config.mode === 'multi_bots') {
      this.finishMatch(p1Alive ? 0 : 1);
      return;
    }

    // Standard Best-of-3 (vs_ai, local_2p, sudden_death)
    if (this.wins[0] >= 2 || this.wins[1] >= 2) {
      this.finishMatch(this.wins[0] >= 2 ? 0 : 1);
    } else {
      this.roundNumber += 1;
      this.resetRound(false);
    }
  }

  private finishMatch(winnerTeam: 0 | 1) {
    this.phase = 'MATCH_OVER';
    this.winnerTeam = winnerTeam;
    this.goldEarned = this.calculateGoldReward(winnerTeam);

    if (this.config.mode === 'endless') {
      this.bannerText = 'NIEDERLAGE';
    } else if (this.config.mode === 'tournament') {
      this.bannerText = winnerTeam === 0 ? 'TURNIER-SIEGER!' : 'AUSGESCHIEDEN';
    } else {
      this.bannerText = winnerTeam === 0 ? 'DU GEWINNST!' : 'NIEDERLAGE';
    }
  }

  private calculateGoldReward(winnerTeam: 0 | 1): number {
    const p1 = this.fighters[0];
    const parryBonus = p1.parriesLanded * 15;

    if (this.config.mode === 'local_2p') {
      return 60 + parryBonus;
    }
    if (this.config.mode === 'endless') {
      return Math.max(20, this.streak * 45 + parryBonus);
    }
    if (winnerTeam !== 0) {
      // Consolation reward on defeat
      return 25 + Math.round(parryBonus * 0.5);
    }

    const diffMult =
      this.config.aiDifficulty === 'brutal'
        ? 1.5
        : this.config.aiDifficulty === 'hard' || this.config.aiDifficulty === 'rushdown'
          ? 1.25
          : 1.0;

    let base = 90;
    if (this.config.mode === 'tournament') base = 280;
    else if (this.config.mode === 'boss') base = 230;
    else if (this.config.mode === 'multi_bots') base = 210;
    else if (this.config.mode === 'sudden_death') base = 110;

    return Math.round(base * diffMult) + parryBonus;
  }

  private handleRoundKO(team0Dead: boolean, team1Dead: boolean) {
    soundEngine.playKO();
    this.shakeIntensity = 16;

    for (const f of this.fighters) {
      if (f.hp <= 0 && f.action !== 'ko') {
        f.action = 'ko';
        f.vx = -f.facing * 260;
        f.vy = -320;
      }
    }

    if (team0Dead && !team1Dead) {
      this.wins[1] += 1;
      this.bannerText = 'K.O.!';
    } else if (team1Dead && !team0Dead) {
      this.wins[0] += 1;
      if (this.config.mode === 'endless') {
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        this.fighters[0].hp = Math.min(
          this.fighters[0].maxHp,
          this.fighters[0].hp + Math.round(this.fighters[0].maxHp * 0.3)
        );
      } else if (this.config.mode === 'tournament') {
        this.fighters[0].hp = this.fighters[0].maxHp;
      }
      this.bannerText = 'K.O.!';
    } else {
      this.bannerText = 'DOPPEL-K.O.!';
    }

    this.phase = 'ROUND_END';
    this.roundEndTimer = 1.65;
  }

  private handleRoundTimeout() {
    const t0Pct = this.fighters[0].hp / this.fighters[0].maxHp;
    const t1Enemies = this.fighters.filter((f) => f.team === 1);
    const t1Pct =
      t1Enemies.reduce((sum, f) => sum + f.hp, 0) /
      Math.max(1, t1Enemies.reduce((sum, f) => sum + f.maxHp, 0));

    if (t0Pct >= t1Pct) {
      this.wins[0] += 1;
      if (this.config.mode === 'endless') {
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
      }
      this.bannerText = 'ZEIT ABGELAUFEN — DU!';
    } else {
      this.wins[1] += 1;
      this.bannerText = 'ZEIT ABGELAUFEN!';
    }
    this.phase = 'ROUND_END';
    this.roundEndTimer = 1.65;
  }

  private updateFighterPhysicsOnly(f: FighterState, dt: number) {
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.grounded = true;
      f.vx *= Math.pow(0.002, dt);
    }
    f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
  }

  private updateFighter(f: FighterState, foe: FighterState, input: InputState, dt: number) {
    const stats = f.classDef.stats;
    const rageMult = f.rageTimer > 0 ? 1.38 : 1;

    if (f.dashCooldownTimer > 0) f.dashCooldownTimer = Math.max(0, f.dashCooldownTimer - dt);
    if (f.powerCooldownTimer > 0) f.powerCooldownTimer = Math.max(0, f.powerCooldownTimer - dt);
    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboStep = 0;
    }
    if (f.comboDisplayTimer > 0) {
      f.comboDisplayTimer -= dt;
      if (f.comboDisplayTimer <= 0) f.comboCounter = 0;
    }
    if (f.parryFlashTimer > 0) f.parryFlashTimer = Math.max(0, f.parryFlashTimer - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.rageTimer > 0) {
      f.rageTimer = Math.max(0, f.rageTimer - dt);
      if (Math.random() < 0.45) {
        this.spawnParticle(
          f.x + (Math.random() - 0.5) * 32,
          f.y - 25 - Math.random() * 55,
          (Math.random() - 0.5) * 40,
          -60 - Math.random() * 80,
          3 + Math.random() * 3,
          '#EF4444',
          0.35,
          0
        );
      }
    }

    if (f.action !== 'block') {
      f.shieldHp = Math.min(100, f.shieldHp + 22 * dt);
    }

    if (f.action === 'idle' || f.action === 'run' || f.action === 'jump') {
      if (Math.abs(foe.x - f.x) > 8) {
        f.facing = foe.x >= f.x ? 1 : -1;
      }
    }

    if (f.action === 'hitstun') {
      f.actionTimer += dt;
      f.vx *= Math.pow(0.08, dt);
      if (f.actionTimer >= f.actionDuration) {
        f.action = f.grounded ? 'idle' : 'jump';
        f.actionTimer = 0;
      }
    } else if (f.action === 'dash_attack') {
      f.actionTimer += dt;
      if (Math.floor(f.actionTimer * 28) !== Math.floor((f.actionTimer - dt) * 28)) {
        this.afterimages.push({
          x: f.x,
          y: f.y,
          facing: f.facing,
          action: f.action,
          actionTimer: f.actionTimer,
          color: f.classDef.color,
          alpha: 0.55,
        });
      }
      if (!f.hasHitCurrentSwing && f.actionTimer >= 0.04 && f.actionTimer <= f.actionDuration * 0.88) {
        const hit = this.checkMeleeHit(
          f,
          stats.attackRange * 1.15,
          stats.dashDamage * (f.rageTimer > 0 ? 1.25 : 1),
          460,
          -240,
          true
        );
        if (hit) {
          f.hasHitCurrentSwing = true;
          f.dashHitsLanded += 1;
        }
      }
      if (f.actionTimer >= f.actionDuration) {
        f.vx *= 0.35;
        f.action = f.grounded ? 'idle' : 'jump';
        f.actionTimer = 0;
      }
    } else if (f.action === 'attack') {
      f.actionTimer += dt;
      const hitStart = f.actionDuration * 0.28;
      const hitEnd = f.actionDuration * 0.65;
      if (!f.hasHitCurrentSwing && f.actionTimer >= hitStart && f.actionTimer <= hitEnd) {
        const isComboFinisher = f.comboStep === 2;
        const dmg =
          stats.attackDamage *
          (isComboFinisher ? 1.35 : 1) *
          (f.rageTimer > 0 ? 1.35 : 1);
        const kbX = isComboFinisher ? 440 : 210;
        const kbY = isComboFinisher ? -280 : -90;
        const hit = this.checkMeleeHit(f, stats.attackRange, dmg, kbX, kbY, isComboFinisher);
        if (hit) {
          f.hasHitCurrentSwing = true;
        }
      }
      if (f.actionTimer >= f.actionDuration) {
        f.action = f.grounded ? 'idle' : 'jump';
        f.actionTimer = 0;
      }
    } else if (f.action === 'power') {
      f.actionTimer += dt;
      if (f.actionTimer >= f.actionDuration) {
        f.action = f.grounded ? 'idle' : 'jump';
        f.actionTimer = 0;
      }
    } else {
      if (input.powerPressed && f.powerCooldownTimer <= 0) {
        this.triggerClassPower(f, foe);
      } else if (input.dashPressed && f.dashCooldownTimer <= 0) {
        this.triggerDashAttack(f, input);
      } else if (input.block && f.shieldHp > 8) {
        if (f.action !== 'block') {
          f.blockStartTimer = 0;
        }
        f.action = 'block';
        f.blockStartTimer += dt;
        f.vx *= Math.pow(0.01, dt);
        if (Math.abs(foe.x - f.x) > 8) {
          f.facing = foe.x >= f.x ? 1 : -1;
        }
      } else if (input.attackPressed) {
        this.triggerBasicAttack(f, rageMult);
      } else {
        let moveDir = 0;
        if (input.left) moveDir -= 1;
        if (input.right) moveDir += 1;

        const targetVx = moveDir * stats.moveSpeed * rageMult;
        f.vx += (targetVx - f.vx) * Math.min(1, dt * 18);

        if (input.jump && f.grounded) {
          f.vy = -stats.jumpForce;
          f.grounded = false;
          this.spawnDustBurst(f.x, GROUND_Y, 5);
        }

        if (!f.grounded) {
          f.action = 'jump';
        } else if (Math.abs(moveDir) > 0.1) {
          f.action = 'run';
          f.actionTimer += dt;
        } else {
          f.action = 'idle';
          f.actionTimer += dt;
        }
      }
    }

    if (f.action !== 'dash_attack') {
      f.vy += GRAVITY * dt;
    } else {
      f.vy *= Math.pow(0.05, dt);
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.y >= GROUND_Y) {
      if (!f.grounded && f.vy > 200) {
        this.spawnDustBurst(f.x, GROUND_Y, 6);
      }
      f.y = GROUND_Y;
      f.vy = 0;
      f.grounded = true;
    }

    if (f.x < ARENA_LEFT) {
      f.x = ARENA_LEFT;
      f.vx = Math.max(0, f.vx);
    } else if (f.x > ARENA_RIGHT) {
      f.x = ARENA_RIGHT;
      f.vx = Math.min(0, f.vx);
    }
  }

  private triggerBasicAttack(f: FighterState, rageMult: number) {
    const stats = f.classDef.stats;
    f.action = 'attack';
    f.actionTimer = 0;
    const speedFactor = stats.attackSpeed * rageMult;
    f.actionDuration = 0.34 / speedFactor;
    f.hasHitCurrentSwing = false;
    f.comboStep = ((f.comboStep + 1) % 3) as 0 | 1 | 2;
    f.comboResetTimer = 0.7;
    f.vx = f.facing * (f.grounded ? 110 : 60);

    soundEngine.playSwing(f.classDef.id === 'titan' || f.classDef.id === 'warden' ? 210 : 380);

    this.slashArcs.push({
      x: f.x + f.facing * 26,
      y: f.y - 54,
      facing: f.facing,
      radius: stats.attackRange * 0.72,
      startAngle: f.comboStep === 1 ? 0.8 : -1.1,
      endAngle: f.comboStep === 1 ? -0.9 : 1.0,
      color: f.classDef.color,
      life: 0.16,
      maxLife: 0.16,
      lineWidth: f.classDef.id === 'titan' || f.classDef.id === 'warden' ? 6 : 4,
    });

    if (f.classDef.id === 'mage') {
      this.projectiles.push({
        id: this.nextProjId++,
        ownerIndex: f.index,
        ownerTeam: f.team,
        x: f.x + f.facing * 42,
        y: f.y - 56,
        vx: f.facing * 640,
        vy: 0,
        radius: 11,
        width: 22,
        height: 22,
        damage: Math.round(stats.attackDamage * 0.72),
        knockbackX: 160,
        knockbackY: -60,
        color: f.classDef.color,
        kind: 'bolt',
        life: 0.48,
        maxLife: 0.48,
        hitTargets: new Set(),
      });
    }
  }

  private triggerDashAttack(f: FighterState, input: InputState) {
    const stats = f.classDef.stats;
    if (input.left && !input.right) f.facing = -1;
    else if (input.right && !input.left) f.facing = 1;

    f.action = 'dash_attack';
    f.actionTimer = 0;
    f.actionDuration = 0.23;
    f.dashCooldownTimer = stats.dashCooldown;
    f.hasHitCurrentSwing = false;
    f.invulnTimer = 0.11;
    f.vx = f.facing * stats.dashSpeed;
    f.vy = 0;

    soundEngine.playDash();
    this.spawnDustBurst(f.x, f.y, 8, f.classDef.color);

    this.slashArcs.push({
      x: f.x + f.facing * 32,
      y: f.y - 52,
      facing: f.facing,
      radius: 56,
      startAngle: -0.85,
      endAngle: 0.85,
      color: f.classDef.color,
      life: 0.22,
      maxLife: 0.22,
      lineWidth: 6,
    });
  }

  private triggerClassPower(f: FighterState, foe: FighterState) {
    const stats = f.classDef.stats;
    f.powerCooldownTimer = stats.powerCooldown;
    f.powersUsed += 1;
    soundEngine.playPower(f.classDef.id);

    if (f.classDef.id === 'assassin') {
      f.action = 'power';
      f.actionTimer = 0;
      f.actionDuration = 0.34;
      f.invulnTimer = 0.28;
      this.spawnDustBurst(f.x, f.y - 40, 14, f.classDef.color);
      const behindOffset = -foe.facing * 68;
      f.x = Math.max(ARENA_LEFT + 10, Math.min(ARENA_RIGHT - 10, foe.x + behindOffset));
      f.y = foe.y;
      f.facing = foe.x >= f.x ? 1 : -1;
      f.vx = 0;
      f.vy = 0;
      this.spawnDustBurst(f.x, f.y - 40, 14, f.classDef.color);

      for (let i = 0; i < 3; i++) {
        this.slashArcs.push({
          x: foe.x,
          y: foe.y - 48 + (i - 1) * 16,
          facing: f.facing,
          radius: 74,
          startAngle: -1.3 + i * 0.3,
          endAngle: 1.3 - i * 0.2,
          color: '#38BDF8',
          life: 0.26 + i * 0.06,
          maxLife: 0.26 + i * 0.06,
          lineWidth: 5,
        });
      }
      this.applyHit(f, foe, 42, f.facing * 320, -220, true, 'SCHATTENSTURM!');
    } else if (f.classDef.id === 'titan') {
      f.action = 'power';
      f.actionTimer = 0;
      f.actionDuration = 0.42;
      f.vx = 0;
      this.shakeIntensity = 14;
      this.spawnDustBurst(f.x + f.facing * 35, GROUND_Y, 18, '#F59E0B');

      this.checkMeleeHit(f, 130, 38, 360, -430, true);

      this.projectiles.push({
        id: this.nextProjId++,
        ownerIndex: f.index,
        ownerTeam: f.team,
        x: f.x + f.facing * 48,
        y: GROUND_Y - 22,
        vx: f.facing * 520,
        vy: 0,
        radius: 26,
        width: 52,
        height: 44,
        damage: 32,
        knockbackX: f.facing * 340,
        knockbackY: -410,
        color: '#F59E0B',
        kind: 'shockwave',
        life: 0.95,
        maxLife: 0.95,
        hitTargets: new Set(),
      });
    } else if (f.classDef.id === 'mage') {
      f.action = 'power';
      f.actionTimer = 0;
      f.actionDuration = 0.36;
      f.vx = -f.facing * 120;
      this.shakeIntensity = 10;

      this.projectiles.push({
        id: this.nextProjId++,
        ownerIndex: f.index,
        ownerTeam: f.team,
        x: f.x + f.facing * 52,
        y: f.y - 54,
        vx: f.facing * 1150,
        vy: 0,
        radius: 24,
        width: 140,
        height: 32,
        damage: 40,
        knockbackX: f.facing * 450,
        knockbackY: -260,
        color: '#A855F7',
        kind: 'beam',
        life: 0.85,
        maxLife: 0.85,
        hitTargets: new Set(),
      });
      this.spawnDustBurst(f.x + f.facing * 44, f.y - 54, 14, '#A855F7');
    } else if (f.classDef.id === 'brawler') {
      f.action = 'power';
      f.actionTimer = 0;
      f.actionDuration = 0.24;
      f.rageTimer = 4.5;
      f.hp = Math.min(f.maxHp, f.hp + 35);
      this.shakeIntensity = 9;
      this.spawnDustBurst(f.x, f.y - 45, 22, '#EF4444');
      this.spawnFloatingText(f.x, f.y - 108, 'RASEREI! +35 HP', '#EF4444', 1.15);

      for (const target of this.fighters) {
        if (target.team !== f.team && target.hp > 0 && Math.abs(target.x - f.x) < 120) {
          this.applyHit(f, target, 18, (target.x >= f.x ? 1 : -1) * 380, -320, true);
        }
      }
    } else if (f.classDef.id === 'monk') {
      // Blitz-Explosion: Dual lightning bolts forward & backward + AoE stun
      f.action = 'power';
      f.actionTimer = 0;
      f.actionDuration = 0.3;
      this.shakeIntensity = 10;
      this.spawnDustBurst(f.x, f.y - 45, 20, '#22D3EE');
      this.checkMeleeHit(f, 125, 24, 340, -260, true);

      for (const dir of [1, -1] as const) {
        this.projectiles.push({
          id: this.nextProjId++,
          ownerIndex: f.index,
          ownerTeam: f.team,
          x: f.x + dir * 28,
          y: f.y - 50,
          vx: dir * 820,
          vy: 0,
          radius: 15,
          width: 34,
          height: 28,
          damage: 34,
          knockbackX: dir * 320,
          knockbackY: -220,
          color: '#22D3EE',
          kind: 'bolt',
          life: 0.72,
          maxLife: 0.72,
          hitTargets: new Set(),
        });
      }
    } else if (f.classDef.id === 'reaper') {
      // Seelen-Ernte: Crescent wave + 30 HP heal
      f.action = 'power';
      f.actionTimer = 0;
      f.actionDuration = 0.34;
      this.shakeIntensity = 11;
      f.hp = Math.min(f.maxHp, f.hp + 30);
      this.spawnFloatingText(f.x, f.y - 108, 'SEELEN-ERNTE +30 HP', '#FB7185', 1.15);

      this.projectiles.push({
        id: this.nextProjId++,
        ownerIndex: f.index,
        ownerTeam: f.team,
        x: f.x + f.facing * 42,
        y: f.y - 54,
        vx: f.facing * 720,
        vy: 0,
        radius: 36,
        width: 56,
        height: 82,
        damage: 44,
        knockbackX: f.facing * 400,
        knockbackY: -260,
        color: '#FB7185',
        kind: 'crescent',
        life: 0.9,
        maxLife: 0.9,
        hitTargets: new Set(),
      });
    } else if (f.classDef.id === 'warden') {
      // Gletscher-Sturm: 3 Ice Spikes erupting forward
      f.action = 'power';
      f.actionTimer = 0;
      f.actionDuration = 0.38;
      this.shakeIntensity = 12;

      for (let i = 0; i < 3; i++) {
        this.projectiles.push({
          id: this.nextProjId++,
          ownerIndex: f.index,
          ownerTeam: f.team,
          x: Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x + f.facing * (70 + i * 95))),
          y: GROUND_Y - 38,
          vx: f.facing * 80,
          vy: 0,
          radius: 26,
          width: 48,
          height: 78,
          damage: 22,
          knockbackX: f.facing * 240,
          knockbackY: -440,
          color: '#60A5FA',
          kind: 'ice_spike',
          life: 0.55 + i * 0.12,
          maxLife: 0.55 + i * 0.12,
          hitTargets: new Set(),
        });
      }
    } else if (f.classDef.id === 'champion') {
      // Sonnen-Zorn: Golden light pillar on nearest enemy
      f.action = 'power';
      f.actionTimer = 0;
      f.actionDuration = 0.38;
      this.shakeIntensity = 15;
      const targetX = Math.max(ARENA_LEFT + 20, Math.min(ARENA_RIGHT - 20, foe.x));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerIndex: f.index,
        ownerTeam: f.team,
        x: targetX,
        y: GROUND_Y - 120,
        vx: 0,
        vy: 0,
        radius: 44,
        width: 82,
        height: 240,
        damage: 52,
        knockbackX: f.facing * 440,
        knockbackY: -420,
        color: '#FACC15',
        kind: 'solar_pillar',
        life: 0.45,
        maxLife: 0.45,
        hitTargets: new Set(),
      });
      this.spawnDustBurst(targetX, GROUND_Y - 20, 24, '#FACC15');
    }
  }

  private checkMeleeHit(
    attacker: FighterState,
    range: number,
    damage: number,
    knockbackX: number,
    knockbackY: number,
    heavy: boolean
  ): boolean {
    let anyHit = false;
    for (const defender of this.fighters) {
      if (defender.team === attacker.team || defender.hp <= 0) continue;
      const dx = (defender.x - attacker.x) * attacker.facing;
      const dy = Math.abs(defender.y - attacker.y);
      if (dx >= -24 && dx <= range && dy <= 88) {
        if (this.applyHit(attacker, defender, damage, attacker.facing * knockbackX, knockbackY, heavy)) {
          anyHit = true;
        }
      }
    }
    return anyHit;
  }

  private applyHit(
    attacker: FighterState,
    defender: FighterState,
    rawDamage: number,
    kbX: number,
    kbY: number,
    heavy: boolean,
    customTag?: string
  ): boolean {
    if (defender.invulnTimer > 0 || defender.action === 'ko') return false;

    const dmgRounded = Math.round(rawDamage);
    const attackFromFront =
      (attacker.x <= defender.x && defender.facing === -1) ||
      (attacker.x >= defender.x && defender.facing === 1);

    if (defender.action === 'block' && attackFromFront) {
      if (defender.blockStartTimer <= 0.19) {
        defender.parriesLanded += 1;
        defender.parryFlashTimer = 0.35;
        defender.shieldHp = Math.min(100, defender.shieldHp + 20);
        soundEngine.playBlock(true);
        this.hitStopTimer = 0.08;
        this.shakeIntensity = 9;

        attacker.action = 'hitstun';
        attacker.actionTimer = 0;
        attacker.actionDuration = 0.275;
        attacker.vx = -attacker.facing * 260;

        if (defender.classDef.id === 'titan' || defender.classDef.id === 'mage' || defender.classDef.id === 'warden') {
          const counterDmg = defender.classDef.id === 'titan' ? 14 : 10;
          attacker.hp = Math.max(0, attacker.hp - counterDmg);
          defender.totalDamageDealt += counterDmg;
          this.spawnFloatingText(attacker.x, attacker.y - 95, `KONTER -${counterDmg}`, '#FBBF24', 1.1);
        }

        this.spawnDustBurst(defender.x + defender.facing * 26, defender.y - 52, 16, '#FBBF24');
        this.spawnFloatingText(defender.x, defender.y - 110, 'PARRY!', '#FBBF24', 1.35);
        return true;
      }

      const reduced =
        this.config.mode === 'sudden_death'
          ? 0
          : Math.max(1, Math.round(dmgRounded * (1 - defender.classDef.stats.blockReduction)));
      defender.hp = Math.max(0, defender.hp - reduced);
      defender.shieldHp = Math.max(0, defender.shieldHp - dmgRounded * 1.15);
      defender.vx = kbX * 0.35;
      attacker.totalDamageDealt += reduced;

      soundEngine.playBlock(false);
      this.spawnDustBurst(defender.x + defender.facing * 24, defender.y - 52, 8, '#94A3B8');
      this.spawnFloatingText(
        defender.x,
        defender.y - 92,
        reduced > 0 ? `GEBLOCKT -${reduced}` : 'GEBLOCKT!',
        '#CBD5E1',
        0.95
      );

      if (defender.shieldHp <= 0) {
        defender.action = 'hitstun';
        defender.actionTimer = 0;
        defender.actionDuration = 0.325;
        this.spawnFloatingText(defender.x, defender.y - 118, 'SCHILD BRUCH!', '#F97316', 1.2);
      }
      return true;
    }

    defender.hp = Math.max(0, defender.hp - dmgRounded);
    defender.vx = kbX;
    defender.vy = kbY;
    if (kbY < -50) defender.grounded = false;
    defender.action = 'hitstun';
    defender.actionTimer = 0;
    defender.actionDuration = heavy ? 0.17 : 0.105;

    attacker.totalDamageDealt += dmgRounded;
    attacker.comboCounter += 1;
    attacker.comboDisplayTimer = 1.8;

    if (attacker.rageTimer > 0) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + 8);
    }

    soundEngine.playHit(heavy);
    this.hitStopTimer = heavy ? 0.06 : 0.032;
    this.shakeIntensity = heavy ? 11 : 5;

    this.spawnDustBurst(defender.x, defender.y - 52, heavy ? 16 : 9, attacker.classDef.color);
    this.spawnFloatingText(
      defender.x + (Math.random() - 0.5) * 20,
      defender.y - 94,
      customTag ? `${customTag} -${dmgRounded}` : `-${dmgRounded}`,
      heavy ? '#FBBF24' : '#F8FAFC',
      heavy ? 1.25 : 1.0
    );

    return true;
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (Math.random() < 0.65) {
        this.spawnParticle(p.x, p.y, -p.vx * 0.08, (Math.random() - 0.5) * 40, 3, p.color, 0.2, 0);
      }

      const owner = this.fighters[p.ownerIndex] ?? this.fighters[0];
      for (const target of this.fighters) {
        if (target.team === p.ownerTeam || target.hp <= 0) continue;
        if (p.hitTargets.has(target.index)) continue;

        const hitX = Math.abs(target.x - p.x) < p.width * 0.5 + 22;
        const hitY = p.y > target.y - 95 - p.height * 0.5 && p.y < target.y + p.height * 0.5;
        if (hitX && hitY) {
          p.hitTargets.add(target.index);
          this.applyHit(owner, target, p.damage, p.knockbackX, p.knockbackY, p.kind !== 'bolt');
          if (p.kind === 'bolt') {
            p.life = 0;
            break;
          }
        }
      }

      if (p.life <= 0 || p.x < -120 || p.x > ARENA_WIDTH + 120) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private resolveBodyOverlap() {
    for (let i = 0; i < this.fighters.length; i++) {
      for (let j = i + 1; j < this.fighters.length; j++) {
        const a = this.fighters[i];
        const b = this.fighters[j];
        if (a.hp <= 0 || b.hp <= 0) continue;
        if (a.action === 'dash_attack' || b.action === 'dash_attack') continue;
        const minDist = 34;
        const dx = b.x - a.x;
        const dy = Math.abs(b.y - a.y);
        if (Math.abs(dx) < minDist && dy < 75) {
          const push = (minDist - Math.abs(dx)) * 0.5;
          const sign = dx >= 0 ? 1 : -1;
          a.x = Math.max(ARENA_LEFT, a.x - sign * push);
          b.x = Math.min(ARENA_RIGHT, b.x + sign * push);
        }
      }
    }
  }

  private updateParticlesAndTexts(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 2.4;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    life: number,
    gravity = 500
  ) {
    this.particles.push({ x, y, vx, vy, size, color, alpha: 1, life, maxLife: life, gravity });
  }

  private spawnDustBurst(x: number, y: number, count: number, color = '#94A3B8') {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 240;
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 60,
        2.5 + Math.random() * 3.5,
        color,
        0.25 + Math.random() * 0.25,
        420
      );
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1) {
    this.floatingTexts.push({
      x,
      y,
      vy: -55,
      text,
      color,
      scale,
      life: 0.78,
      maxLife: 0.78,
    });
  }

  private computeAiInput(ai: FighterState, player: FighterState, dt: number): InputState {
    const inp: InputState = {
      left: false,
      right: false,
      jump: false,
      block: false,
      attackPressed: false,
      dashPressed: false,
      powerPressed: false,
    };

    const diff = this.config.aiDifficulty;
    const isBoss = ai.isBoss;
    const baseRate =
      diff === 'brutal'
        ? 0.92
        : diff === 'rushdown'
          ? 0.85
          : diff === 'tank'
            ? 0.78
            : diff === 'hard'
              ? 0.65
              : 0.38;
    const reactionRate = Math.min(0.96, baseRate + (isBoss ? 0.14 : 0));

    const dist = Math.abs(player.x - ai.x);
    const dirToPlayer = player.x >= ai.x ? 1 : -1;

    if (ai.aiBlockingTimer > 0) {
      ai.aiBlockingTimer -= dt;
      inp.block = true;
      return inp;
    }

    const playerThreatening =
      (player.action === 'attack' || player.action === 'dash_attack' || player.action === 'power') &&
      dist < 150;

    const blockChanceMult = diff === 'tank' ? 24 : diff === 'rushdown' ? 7 : 15;
    if (playerThreatening && ai.shieldHp > 22 && Math.random() < reactionRate * dt * blockChanceMult) {
      ai.aiBlockingTimer = diff === 'tank' ? 0.55 : diff === 'brutal' ? 0.24 : 0.38;
      inp.block = true;
      return inp;
    }

    ai.aiThinkTimer -= dt;
    const shouldAct = ai.aiThinkTimer <= 0;
    if (shouldAct) {
      ai.aiThinkTimer =
        diff === 'brutal' || diff === 'rushdown'
          ? 0.08
          : diff === 'hard' || diff === 'tank'
            ? 0.14
            : 0.24;
    }

    const desired =
      ai.classDef.id === 'mage'
        ? 145
        : diff === 'tank'
          ? ai.classDef.stats.attackRange * 0.92
          : ai.classDef.stats.attackRange * 0.78;
    // Offset multi-bots slightly so they don't stack identically
    const multiOffset = ai.index === 2 ? 32 : 0;

    if (dist > desired + 12 + multiOffset) {
      if (dirToPlayer > 0) inp.right = true;
      else inp.left = true;
    } else if (ai.classDef.id === 'mage' && dist < 75) {
      if (dirToPlayer > 0) inp.left = true;
      else inp.right = true;
    }

    if (shouldAct) {
      if (
        ai.powerCooldownTimer <= 0 &&
        dist < (ai.classDef.id === 'mage' || ai.classDef.id === 'reaper' ? 560 : 210) &&
        Math.random() < reactionRate * 0.65
      ) {
        inp.powerPressed = true;
        return inp;
      }

      const dashProb = diff === 'rushdown' ? 0.92 : diff === 'tank' ? 0.25 : 0.58;
      if (
        ai.dashCooldownTimer <= 0 &&
        dist > 88 &&
        dist < 310 &&
        Math.random() < reactionRate * dashProb
      ) {
        if (dirToPlayer > 0) inp.right = true;
        else inp.left = true;
        inp.dashPressed = true;
        return inp;
      }

      if (dist <= ai.classDef.stats.attackRange + (ai.classDef.id === 'mage' ? 150 : 12)) {
        if (Math.random() < reactionRate * 0.9) {
          inp.attackPressed = true;
        }
      }

      if (ai.grounded && Math.random() < (diff === 'rushdown' ? 0.11 : 0.05)) {
        inp.jump = true;
      }
    }

    return inp;
  }

  public getHudSnapshot(): HudSnapshot {
    const p1 = this.fighters[0];
    const enemies = this.fighters.filter((f) => f.team === 1);
    const primaryEnemy = enemies.find((f) => f.hp > 0) ?? enemies[0];

    const enemyTeamHp = enemies.reduce((s, f) => s + Math.max(0, f.hp), 0);
    const enemyTeamMaxHp = enemies.reduce((s, f) => s + f.maxHp, 0);
    const enemyAliveCount = enemies.filter((f) => f.hp > 0).length;

    const enemyHud = this.toFighterHud(primaryEnemy);
    if (enemies.length > 1) {
      enemyHud.label = `Bot-Team (${enemyAliveCount}/${enemies.length})`;
      enemyHud.hp = enemyTeamHp;
      enemyHud.maxHp = enemyTeamMaxHp;
      enemyHud.totalDamageDealt = enemies.reduce((s, f) => s + f.totalDamageDealt, 0);
      enemyHud.parriesLanded = enemies.reduce((s, f) => s + f.parriesLanded, 0);
      enemyHud.dashHitsLanded = enemies.reduce((s, f) => s + f.dashHitsLanded, 0);
      enemyHud.powersUsed = enemies.reduce((s, f) => s + f.powersUsed, 0);
    }

    return {
      phase: this.phase,
      roundNumber: this.roundNumber,
      roundTimer: Math.ceil(this.roundTimer),
      wins: [...this.wins] as [number, number],
      streak: this.streak,
      bestStreak: this.bestStreak,
      tournamentStage: this.tournamentStage,
      winnerTeam: this.winnerTeam,
      bannerText: this.bannerText,
      goldEarned: this.goldEarned,
      fighters: [this.toFighterHud(p1), enemyHud],
      enemyTeamAliveCount: enemyAliveCount,
      enemyTeamTotalCount: enemies.length,
    };
  }

  private toFighterHud(f: FighterState): FighterHudInfo {
    return {
      label: f.label,
      classId: f.classDef.id,
      className: f.classDef.name,
      color: f.classDef.color,
      hp: f.hp,
      maxHp: f.maxHp,
      shieldHp: f.shieldHp,
      dashCooldown: f.dashCooldownTimer,
      dashMaxCooldown: f.classDef.stats.dashCooldown,
      powerCooldown: f.powerCooldownTimer,
      powerMaxCooldown: f.classDef.stats.powerCooldown,
      powerName: f.classDef.powerName,
      action: f.action,
      rageActive: f.rageTimer > 0,
      comboCounter: f.comboCounter,
      totalDamageDealt: f.totalDamageDealt,
      parriesLanded: f.parriesLanded,
      dashHitsLanded: f.dashHitsLanded,
      powersUsed: f.powersUsed,
      attackDamage: f.classDef.stats.attackDamage,
      dashDamage: f.classDef.stats.dashDamage,
      moveSpeed: f.classDef.stats.moveSpeed,
      blockReduction: f.classDef.stats.blockReduction,
    };
  }

  // ==================== 2D CANVAS RENDERING ====================
  public render(ctx: CanvasRenderingContext2D) {
    ctx.save();

    const sx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    ctx.translate(sx, sy);

    this.drawArenaBackground(ctx);

    for (const img of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.55;
      this.drawStickmanPose(
        ctx,
        img.x,
        img.y,
        img.facing,
        img.action,
        img.actionTimer,
        0.23,
        0,
        img.color,
        img.color,
        '#050810',
        img.color,
        img.color,
        'assassin',
        false,
        0,
        false,
        1
      );
      ctx.restore();
    }

    for (const f of this.fighters) {
      this.drawFighter(ctx, f);
    }

    for (const arc of this.slashArcs) {
      const progress = 1 - arc.life / arc.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.lineWidth;
      ctx.lineCap = 'round';
      ctx.translate(arc.x, arc.y);
      ctx.scale(arc.facing, 1);
      ctx.beginPath();
      ctx.arc(0, 0, arc.radius, arc.startAngle, arc.endAngle);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.projectiles) {
      ctx.save();
      if (p.kind === 'beam') {
        const grad = ctx.createLinearGradient(p.x - 70, p.y, p.x + 70, p.y);
        grad.addColorStop(0, 'rgba(168,85,247,0.1)');
        grad.addColorStop(0.5, '#E9D5FF');
        grad.addColorStop(1, '#A855F7');
        ctx.fillStyle = grad;
        ctx.shadowColor = '#A855F7';
        ctx.shadowBlur = 18;
        ctx.fillRect(p.x - p.width / 2, p.y - p.height / 2, p.width, p.height);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(p.x - p.width / 2 + 8, p.y - 5, p.width - 16, 10);
      } else if (p.kind === 'shockwave') {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(p.x - 24, GROUND_Y);
        ctx.lineTo(p.x - 6, GROUND_Y - 46);
        ctx.lineTo(p.x + 18, GROUND_Y - 26);
        ctx.lineTo(p.x + 28, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'ice_spike') {
        ctx.fillStyle = '#BFDBFE';
        ctx.strokeStyle = '#3B82F6';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#60A5FA';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(p.x - 22, GROUND_Y);
        ctx.lineTo(p.x - 4, GROUND_Y - 76);
        ctx.lineTo(p.x + 12, GROUND_Y - 40);
        ctx.lineTo(p.x + 24, GROUND_Y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'crescent') {
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 38, p.vx >= 0 ? -1.1 : Math.PI - 1.1, p.vx >= 0 ? 1.1 : Math.PI + 1.1);
        ctx.stroke();
      } else if (p.kind === 'solar_pillar') {
        const grad = ctx.createLinearGradient(p.x - 40, GROUND_Y - 240, p.x + 40, GROUND_Y);
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
        grad.addColorStop(0.5, 'rgba(254, 240, 138, 0.9)');
        grad.addColorStop(1, 'rgba(250, 204, 21, 0.3)');
        ctx.fillStyle = grad;
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 24;
        ctx.fillRect(p.x - p.width / 2, GROUND_Y - 250, p.width, 250);
      } else {
        ctx.fillStyle = '#F3E8FF';
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(20 * ft.scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#090D16';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawArenaBackground(ctx: CanvasRenderingContext2D) {
    const [gTop, gBot] = this.mapDef.fallbackGradient;
    const fallback = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
    fallback.addColorStop(0, gTop);
    fallback.addColorStop(1, gBot);
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    if (this.bgImage && this.bgImageLoaded && this.bgImage.naturalWidth > 0) {
      const iw = this.bgImage.naturalWidth;
      const ih = this.bgImage.naturalHeight;
      const scale = Math.max(ARENA_WIDTH / iw, ARENA_HEIGHT / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (ARENA_WIDTH - dw) * 0.5;
      const dy = (ARENA_HEIGHT - dh) * 0.5;
      ctx.drawImage(this.bgImage, dx, dy, dw, dh);
    }

    const scrim = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
    scrim.addColorStop(0, 'rgba(5, 8, 15, 0.42)');
    scrim.addColorStop(0.55, 'rgba(5, 8, 15, 0.14)');
    scrim.addColorStop(0.74, this.mapDef.groundTint);
    scrim.addColorStop(1, 'rgba(5, 8, 15, 0.55)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ARENA_LEFT - 16, GROUND_Y);
    ctx.lineTo(ARENA_RIGHT + 16, GROUND_Y);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    for (const m of this.ambientMotes) {
      ctx.globalAlpha = m.a;
      if (this.mapDef.moteDirection === 'down') {
        ctx.strokeStyle = this.mapDef.moteColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - 2.5, m.y + 14);
        ctx.stroke();
      } else {
        ctx.fillStyle = this.mapDef.moteColor;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawFighter(ctx: CanvasRenderingContext2D, f: FighterState) {
    const isP1 = f.index === 0;
    const scaleFactor = f.isBoss ? 1.22 : 1;
    const distFromGround = Math.max(0, GROUND_Y - f.y);
    const shadowScale = Math.max(0.38, 1 - distFromGround / 280) * scaleFactor;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 4, 28 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isP1 && f.action !== 'ko') {
      const pulse = 1 + Math.sin(this.timeElapsed * 5) * 0.06;
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(f.x, GROUND_Y + 4, 34 * pulse * shadowScale, 9 * pulse * shadowScale, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#4ADE80';
      ctx.fill();
    }
    ctx.restore();

    if (f.rageTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - 48 * scaleFactor, 34 * scaleFactor, 58 * scaleFactor, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Overhead Tag + Multi-bot mini HP bar
    ctx.save();
    const tagY = f.y - (f.isBoss ? 138 : 114);
    const tagText = isP1 ? 'DU' : f.isBoss ? 'BOSS' : f.isAi ? (this.fighters.length > 2 ? `BOT ${f.index}` : 'KI') : 'S2';
    const tagColor = isP1 ? '#4ADE80' : f.isBoss ? '#FACC15' : f.isAi ? '#FB7185' : '#38BDF8';
    ctx.font = '800 15px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(5, 8, 15, 0.92)';
    ctx.strokeText(tagText, f.x, tagY);
    ctx.fillStyle = tagColor;
    ctx.fillText(tagText, f.x, tagY);

    ctx.beginPath();
    ctx.moveTo(f.x - 5, tagY + 4);
    ctx.lineTo(f.x + 5, tagY + 4);
    ctx.lineTo(f.x, tagY + 10);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();

    // Floating mini HP bar above each bot when fighting 1v2
    if (this.fighters.length > 2 && f.team === 1 && f.hp > 0) {
      const bw = 46;
      const bh = 5;
      const bx = f.x - bw / 2;
      const by = tagY + 13;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = f.classDef.color;
      ctx.fillRect(bx, by, bw * Math.max(0, f.hp / f.maxHp), bh);
    }
    ctx.restore();

    const isFlash = f.action === 'hitstun' && Math.floor(this.timeElapsed * 30) % 2 === 0;
    const bodyColor = isFlash ? '#FFFFFF' : f.skinDef.bodyColor;
    const secColor = isFlash ? '#FFFFFF' : f.skinDef.secondaryLimbColor;
    const outlineColor = isP1 && f.skinDef.id === 'default' ? '#064E3B' : f.skinDef.outlineColor;

    this.drawStickmanPose(
      ctx,
      f.x,
      f.y,
      f.facing,
      f.action,
      f.actionTimer,
      f.actionDuration,
      f.comboStep,
      bodyColor,
      secColor,
      outlineColor,
      f.skinDef.eyeColor,
      f.classDef.color,
      f.classDef.id,
      f.parryFlashTimer > 0,
      f.shieldHp,
      isP1,
      scaleFactor
    );
  }

  private drawStickmanPose(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: 1 | -1,
    action: FighterAction,
    actionTimer: number,
    actionDuration: number,
    comboStep: number,
    bodyColor: string,
    secondaryColor: string,
    outlineColor: string,
    eyeColor: string,
    accentColor: string,
    classId: ClassId,
    parryFlash: boolean,
    shieldHp: number,
    isP1 = false,
    scaleFactor = 1
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scaleFactor, scaleFactor);

    const t = actionTimer;
    const prog = actionDuration > 0 ? Math.min(1, t / actionDuration) : 0;

    let hipX = 0;
    let hipY = -39;
    let torsoAngle = 0.08;
    let frontFootX = 16;
    let frontFootY = 0;
    let backFootX = -16;
    let backFootY = 0;
    let frontArmAngle = -0.35;
    let backArmAngle = 0.72;

    if (action === 'idle') {
      const bob = Math.sin(this.timeElapsed * 5.2) * 2.4;
      hipY = -39 + bob;
      torsoAngle = 0.1;
      frontArmAngle = -0.45 + Math.sin(this.timeElapsed * 5.2) * 0.08;
      backArmAngle = 0.75;
    } else if (action === 'run') {
      const stride = Math.sin(t * 17);
      hipY = -37 + Math.abs(stride) * 3;
      torsoAngle = 0.34;
      frontFootX = stride * 23;
      frontFootY = Math.min(0, -Math.cos(t * 17) * 10);
      backFootX = -stride * 23;
      backFootY = Math.min(0, Math.cos(t * 17) * 10);
      frontArmAngle = -stride * 0.85 - 0.2;
      backArmAngle = stride * 0.85 + 0.2;
    } else if (action === 'jump') {
      hipY = -42;
      torsoAngle = 0.16;
      frontFootX = 13;
      frontFootY = -13;
      backFootX = -11;
      backFootY = -6;
      frontArmAngle = -0.95;
      backArmAngle = 0.92;
    } else if (action === 'block') {
      hipY = -33;
      torsoAngle = -0.08;
      frontFootX = 19;
      backFootX = -19;
      frontArmAngle = -1.15;
      backArmAngle = -0.65;
    } else if (action === 'attack') {
      const swing = Math.sin(prog * Math.PI);
      torsoAngle = 0.28 + swing * 0.24;
      frontFootX = 22;
      backFootX = -18;
      if (comboStep === 1) {
        frontArmAngle = 0.65 - swing * 2.15;
      } else {
        frontArmAngle = -1.65 + swing * 2.25;
      }
      backArmAngle = 0.92;
    } else if (action === 'dash_attack') {
      hipY = -34;
      torsoAngle = 0.72;
      frontFootX = 27;
      frontFootY = -6;
      backFootX = -28;
      backFootY = -11;
      frontArmAngle = -0.05;
      backArmAngle = 1.45;
    } else if (action === 'power') {
      torsoAngle = classId === 'titan' || classId === 'warden' ? 0.55 * Math.sin(prog * Math.PI) : 0.22;
      frontArmAngle = -0.4 - Math.sin(prog * Math.PI) * 1.1;
      backArmAngle = 0.85;
    } else if (action === 'hitstun') {
      hipY = -35;
      torsoAngle = -0.45;
      frontArmAngle = 0.6;
      backArmAngle = 1.1;
      frontFootX = 11;
      backFootX = -19;
    } else if (action === 'ko') {
      ctx.translate(0, -14);
      ctx.rotate(-1.35);
      hipY = -20;
    }

    const torsoLen = 32;
    const shoulderX = hipX + Math.sin(torsoAngle) * torsoLen;
    const shoulderY = hipY - Math.cos(torsoAngle) * torsoLen;
    const headX = shoulderX + Math.sin(torsoAngle) * 15;
    const headY = shoulderY - Math.cos(torsoAngle) * 15;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const heavyBody = classId === 'titan' || classId === 'warden';
    const limbWidth = heavyBody ? 6.5 : 5;
    const torsoWidth = heavyBody ? 8 : 6;

    const strokeLimb = (
      x1: number,
      y1: number,
      mx: number,
      my: number,
      x2: number,
      y2: number,
      w: number,
      color: string
    ) => {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = w + 3.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    // Flowing Cape / Robe
    ctx.save();
    const wave = Math.sin(this.timeElapsed * 11) * 5;
    if (classId === 'titan' || classId === 'champion') {
      ctx.fillStyle = classId === 'champion' ? 'rgba(202, 138, 4, 0.88)' : 'rgba(180, 83, 9, 0.85)';
      ctx.strokeStyle = '#050810';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(shoulderX - 2, shoulderY + 2);
      ctx.quadraticCurveTo(shoulderX - 18, shoulderY + 24 + wave * 0.4, hipX - 28, hipY + 30 + wave);
      ctx.lineTo(hipX - 10, hipY + 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (classId === 'mage' || classId === 'reaper') {
      ctx.fillStyle = classId === 'reaper' ? 'rgba(159, 18, 57, 0.82)' : 'rgba(107, 33, 168, 0.78)';
      ctx.beginPath();
      ctx.moveTo(shoulderX - 2, shoulderY + 1);
      ctx.quadraticCurveTo(shoulderX - 20, shoulderY + 22, hipX - 26, hipY + 26 + wave);
      ctx.lineTo(hipX - 8, hipY + 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const backKneeX = (hipX + backFootX) * 0.5 + 4;
    const backKneeY = (hipY + backFootY) * 0.5 - 3;
    strokeLimb(hipX, hipY, backKneeX, backKneeY, backFootX, backFootY, limbWidth, secondaryColor);

    const backElbowX = shoulderX + Math.cos(backArmAngle + 0.35) * 14;
    const backElbowY = shoulderY + Math.sin(backArmAngle + 0.35) * 14;
    const backHandX = shoulderX + Math.cos(backArmAngle) * 27;
    const backHandY = shoulderY + Math.sin(backArmAngle) * 27;
    strokeLimb(shoulderX, shoulderY, backElbowX, backElbowY, backHandX, backHandY, limbWidth * 0.9, secondaryColor);

    const frontKneeX = (hipX + frontFootX) * 0.5 + 7;
    const frontKneeY = (hipY + frontFootY) * 0.5 - 4;
    strokeLimb(hipX, hipY, frontKneeX, frontKneeY, frontFootX, frontFootY, limbWidth, bodyColor);

    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = torsoWidth + 4;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shoulderX, shoulderY);
    ctx.stroke();

    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = torsoWidth;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shoulderX, shoulderY);
    ctx.stroke();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hipX + 1, hipY - 3);
    ctx.lineTo(shoulderX - 1, shoulderY + 6);
    ctx.stroke();

    if (heavyBody) {
      ctx.fillStyle = accentColor;
      ctx.strokeStyle = '#050810';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(shoulderX, shoulderY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.save();
    if (isP1) {
      ctx.shadowColor = eyeColor;
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = '#090D16';
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = heavyBody ? 4.5 : 3.8;
    ctx.beginPath();
    ctx.arc(headX, headY, 12.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Glowing Eye Visor
    ctx.fillStyle = isP1 ? eyeColor : accentColor;
    ctx.beginPath();
    ctx.moveTo(headX + 2, headY - 2);
    ctx.lineTo(headX + 9, headY - 3.5);
    ctx.lineTo(headX + 7.5, headY + 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.fillStyle = accentColor;
    if (classId === 'assassin' || classId === 'monk') {
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(headX - 8, headY - 4);
      ctx.quadraticCurveTo(headX - 20, headY - 6 + wave * 0.5, headX - 32, headY + 2 + wave);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(headX - 9, headY - 2);
      ctx.quadraticCurveTo(headX - 18, headY + 2 - wave * 0.3, headX - 26, headY + 9 - wave * 0.6);
      ctx.stroke();
    } else if (classId === 'titan' || classId === 'warden') {
      ctx.fillRect(headX - 2, headY - 15.5, 8, 5);
      ctx.beginPath();
      ctx.moveTo(headX - 2, headY - 14);
      ctx.lineTo(headX - 14, headY - 18 + wave * 0.3);
      ctx.lineTo(headX - 6, headY - 11);
      ctx.closePath();
      ctx.fill();
    } else if (classId === 'mage' || classId === 'reaper') {
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(headX - 5, headY - 2, 17, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      const orbAngle = Math.PI + Math.sin(this.timeElapsed * 4) * 0.6;
      ctx.beginPath();
      ctx.arc(headX - 5 + Math.cos(orbAngle) * 17, headY - 2 + Math.sin(orbAngle) * 17, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (classId === 'champion') {
      // Golden Crown points
      ctx.beginPath();
      ctx.moveTo(headX - 8, headY - 11);
      ctx.lineTo(headX - 5, headY - 20);
      ctx.lineTo(headX, headY - 13);
      ctx.lineTo(headX + 4, headY - 20);
      ctx.lineTo(headX + 8, headY - 11);
      ctx.closePath();
      ctx.fill();
    } else if (classId === 'brawler') {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(headX - 5, headY - 9);
      ctx.lineTo(headX - 17, headY - 18);
      ctx.moveTo(headX - 8, headY - 5);
      ctx.lineTo(headX - 21, headY - 9 + wave * 0.4);
      ctx.stroke();
    }

    const frontElbowX = shoulderX + Math.cos(frontArmAngle - 0.25) * 14;
    const frontElbowY = shoulderY + Math.sin(frontArmAngle - 0.25) * 14;
    const frontHandX = shoulderX + Math.cos(frontArmAngle) * 29;
    const frontHandY = shoulderY + Math.sin(frontArmAngle) * 29;
    strokeLimb(shoulderX, shoulderY, frontElbowX, frontElbowY, frontHandX, frontHandY, limbWidth, bodyColor);

    this.drawClassWeapon(ctx, classId, frontHandX, frontHandY, frontArmAngle, accentColor);

    if (action === 'block') {
      ctx.save();
      const shieldAlpha = 0.4 + (shieldHp / 100) * 0.55;
      ctx.strokeStyle = parryFlash ? '#FBBF24' : accentColor;
      ctx.shadowColor = parryFlash ? '#FBBF24' : accentColor;
      ctx.shadowBlur = 12;
      ctx.globalAlpha = parryFlash ? 1 : shieldAlpha;
      ctx.lineWidth = parryFlash ? 7 : 5;
      ctx.beginPath();
      ctx.arc(15, -45, 36, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawClassWeapon(
    ctx: CanvasRenderingContext2D,
    classId: ClassId,
    hx: number,
    hy: number,
    angle: number,
    accentColor: string
  ) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    ctx.lineCap = 'round';

    if (classId === 'assassin') {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(2, 0);
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(2, -5);
      ctx.lineTo(2, 5);
      ctx.stroke();
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(22, -2, 38, -5);
      ctx.stroke();
    } else if (classId === 'titan' || classId === 'champion') {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(3, 0);
      ctx.stroke();
      ctx.strokeStyle = classId === 'champion' ? '#FEF08A' : '#CBD5E1';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.lineTo(44, 0);
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(36, 0);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(3, -11);
      ctx.lineTo(3, 11);
      ctx.stroke();
    } else if (classId === 'mage') {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(28, 0);
      ctx.stroke();
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 12;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(32, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(32, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (classId === 'monk') {
      // Twin-ended Thunder Bo-Staff
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(32, 0);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(-22, 0, 4.5, 0, Math.PI * 2);
      ctx.arc(32, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (classId === 'reaper') {
      // Crescent Death Scythe
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(36, 0);
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(34, -2);
      ctx.quadraticCurveTo(42, 16, 22, 24);
      ctx.stroke();
    } else if (classId === 'warden') {
      // Glacial Halberd
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(42, 0);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(28, -2);
      ctx.lineTo(40, -14);
      ctx.lineTo(44, 0);
      ctx.lineTo(32, 10);
      ctx.closePath();
      ctx.fill();
    } else if (classId === 'brawler') {
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 10;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(3, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FECACA';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    ctx.restore();
  }
}
