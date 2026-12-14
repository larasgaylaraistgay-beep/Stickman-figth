import { soundEngine } from './audio';
import { getSkinById } from './skins';
import type { FloatingText, Particle, SkinDef, SkinId } from './types';

export const BB_WIDTH = 1200;
export const BB_HEIGHT = 620;
export const BB_CENTER_X = BB_WIDTH / 2;
export const BB_CENTER_Y = BB_HEIGHT / 2;
export const BB_ARENA_RADIUS = 265;

export type BladeBallAbilityId = 'dash' | 'invis' | 'forcefield' | 'blink';

export interface BladeBallAbilityDef {
  id: BladeBallAbilityId;
  name: string;
  cooldown: number;
  summary: string;
  color: string;
}

export const BLADE_BALL_ABILITIES: BladeBallAbilityDef[] = [
  {
    id: 'dash',
    name: 'Turbo-Dash',
    cooldown: 2.8,
    summary: 'Blitzschneller Sprint in Bewegungsrichtung zum Ausweichen oder Kontern.',
    color: '#F59E0B',
  },
  {
    id: 'forcefield',
    name: 'Kraftfeld',
    cooldown: 6.5,
    summary: '1.3s automatischer Energieschild — wehrt den Ball sicher ab.',
    color: '#38BDF8',
  },
  {
    id: 'invis',
    name: 'Phantom-Tarnung',
    cooldown: 6.0,
    summary: '2.0s Unsichtbarkeit — der Ball wechselt sofort auf ein anderes Ziel.',
    color: '#A855F7',
  },
  {
    id: 'blink',
    name: 'Tele-Sprung',
    cooldown: 4.5,
    summary: 'Teleportiert dich sofort ein Stück weiter durch die Arena.',
    color: '#10B981',
  },
];

export interface BladeBallConfig {
  botCount: number; // 3, 5, or 7
  botDifficulty: 'normal' | 'hard' | 'brutal';
  abilityId: BladeBallAbilityId;
  p1SkinId: SkinId;
}

export interface BBPlayer {
  index: number;
  name: string;
  isHuman: boolean;
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingAngle: number;
  skin: SkinDef;
  accentColor: string;
  abilityId: BladeBallAbilityId;

  parryTimer: number; // active swing window (>0)
  parryCooldown: number; // lockout if missed
  abilityCooldown: number;
  forcefieldTimer: number;
  invisTimer: number;
  dashTimer: number;

  kills: number;
  parries: number;
  eliminatedRank: number; // 1 = winner
  aiParryReactTimer: number;
}

export interface BladeBallHud {
  phase: 'COUNTDOWN' | 'PLAYING' | 'GAME_OVER';
  aliveCount: number;
  totalPlayers: number;
  ballSpeed: number;
  isPlayerTargeted: boolean;
  targetName: string;
  playerParryCooldown: number;
  playerAbilityCooldown: number;
  playerAbilityMaxCooldown: number;
  playerAbilityName: string;
  playerAlive: boolean;
  playerKills: number;
  playerParries: number;
  maxBallSpeed: number;
  playerPlacement: number;
  goldEarned: number;
  bannerText: string | null;
}

export interface BBInput {
  moveX: number; // -1..1
  moveY: number; // -1..1
  parryPressed: boolean;
  abilityPressed: boolean;
}

const BOT_NAMES = ['Kuro', 'Vex', 'Sora', 'Drako', 'Nova', 'Zane', 'Kira'];
const BOT_COLORS = ['#38BDF8', '#F59E0B', '#A855F7', '#FB7185', '#22D3EE', '#FACC15', '#F97316'];

export class BladeBallEngine {
  public config: BladeBallConfig;
  public players: BBPlayer[] = [];
  public phase: 'COUNTDOWN' | 'PLAYING' | 'GAME_OVER' = 'COUNTDOWN';
  private countdownTimer = 1.4;
  private bannerText: string | null = 'BEREIT!';

  private ball = {
    x: BB_CENTER_X,
    y: BB_CENTER_Y,
    vx: 0,
    vy: 0,
    speed: 320,
    maxSpeedReached: 320,
    targetIndex: -1,
    lastHitterIndex: -1,
    spawnPauseTimer: 0.9,
    trail: [] as { x: number; y: number; color: string; r: number }[],
  };

  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private swingRings: { x: number; y: number; angle: number; color: string; life: number; maxLife: number }[] = [];
  private shakeIntensity = 0;
  private hitStopTimer = 0;
  private timeElapsed = 0;
  public goldEarned = 0;
  private aliveRemaining = 0;

  constructor(config: BladeBallConfig) {
    this.config = { ...config };
    this.initMatch();
  }

  public initMatch() {
    this.players = [];
    const total = 1 + this.config.botCount;
    this.aliveRemaining = total;
    const p1Skin = getSkinById(this.config.p1SkinId);

    for (let i = 0; i < total; i++) {
      const angle = (i / total) * Math.PI * 2 - Math.PI / 2;
      const dist = BB_ARENA_RADIUS * 0.72;
      const px = BB_CENTER_X + Math.cos(angle) * dist;
      const py = BB_CENTER_Y + Math.sin(angle) * dist;
      const isHuman = i === 0;
      const abId: BladeBallAbilityId = isHuman
        ? this.config.abilityId
        : BLADE_BALL_ABILITIES[i % BLADE_BALL_ABILITIES.length].id;

      this.players.push({
        index: i,
        name: isHuman ? 'DU' : BOT_NAMES[(i - 1) % BOT_NAMES.length],
        isHuman,
        alive: true,
        x: px,
        y: py,
        vx: 0,
        vy: 0,
        facingAngle: angle + Math.PI,
        skin: isHuman ? p1Skin : getSkinById('default'),
        accentColor: isHuman ? '#4ADE80' : BOT_COLORS[(i - 1) % BOT_COLORS.length],
        abilityId: abId,
        parryTimer: 0,
        parryCooldown: 0,
        abilityCooldown: 0,
        forcefieldTimer: 0,
        invisTimer: 0,
        dashTimer: 0,
        kills: 0,
        parries: 0,
        eliminatedRank: 1,
        aiParryReactTimer: 0,
      });
    }

    this.phase = 'COUNTDOWN';
    this.countdownTimer = 1.3;
    this.bannerText = 'BLADE BALL!';
    this.goldEarned = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.swingRings = [];
    this.resetBall(true);
  }

  private resetBall(pickRandom: boolean) {
    this.ball.x = BB_CENTER_X;
    this.ball.y = BB_CENTER_Y;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.speed = 330;
    this.ball.trail = [];
    this.ball.spawnPauseTimer = 0.75;
    this.ball.lastHitterIndex = -1;
    if (pickRandom) {
      this.pickNewBallTarget(-1);
    }
  }

  private pickNewBallTarget(excludeIndex: number) {
    const candidates = this.players.filter(
      (p) => p.alive && p.index !== excludeIndex && p.invisTimer <= 0
    );
    const pool =
      candidates.length > 0
        ? candidates
        : this.players.filter((p) => p.alive && p.index !== excludeIndex);
    if (pool.length === 0) {
      this.ball.targetIndex = -1;
      return;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.ball.targetIndex = chosen.index;
  }

  public update(dt: number, humanInput: BBInput) {
    const clampedDt = Math.min(dt, 0.045);
    this.timeElapsed += clampedDt;

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - clampedDt * 40);
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= clampedDt;
      this.updateEffects(clampedDt * 0.25);
      return;
    }

    if (this.phase === 'COUNTDOWN') {
      this.countdownTimer -= clampedDt;
      if (this.countdownTimer <= 0) {
        this.phase = 'PLAYING';
        this.bannerText = null;
        this.pickNewBallTarget(-1);
      }
      this.updateEffects(clampedDt);
      return;
    }

    if (this.phase === 'GAME_OVER') {
      this.updateEffects(clampedDt);
      return;
    }

    // Update all living players
    for (const p of this.players) {
      if (!p.alive) continue;
      const inp = p.isHuman ? humanInput : this.computeBotInput(p, clampedDt);
      this.updatePlayer(p, inp, clampedDt);
    }

    // Update Ball
    this.updateBall(clampedDt);
    this.updateEffects(clampedDt);

    // Check winner
    const aliveList = this.players.filter((p) => p.alive);
    if (aliveList.length <= 1) {
      if (aliveList.length === 1) {
        aliveList[0].eliminatedRank = 1;
      }
      this.finishGame();
    }
  }

  private updatePlayer(p: BBPlayer, inp: BBInput, dt: number) {
    if (p.parryTimer > 0) p.parryTimer = Math.max(0, p.parryTimer - dt);
    if (p.parryCooldown > 0) p.parryCooldown = Math.max(0, p.parryCooldown - dt);
    if (p.abilityCooldown > 0) p.abilityCooldown = Math.max(0, p.abilityCooldown - dt);
    if (p.forcefieldTimer > 0) p.forcefieldTimer = Math.max(0, p.forcefieldTimer - dt);
    if (p.invisTimer > 0) p.invisTimer = Math.max(0, p.invisTimer - dt);
    if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);

    // Movement
    let mx = inp.moveX;
    let my = inp.moveY;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const baseSpeed = p.dashTimer > 0 ? 640 : 255;
    if (len > 0.12) {
      p.facingAngle = Math.atan2(my, mx);
    }
    p.vx += (mx * baseSpeed - p.vx) * Math.min(1, dt * 15);
    p.vy += (my * baseSpeed - p.vy) * Math.min(1, dt * 15);

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep inside circular arena
    const dx = p.x - BB_CENTER_X;
    const dy = p.y - BB_CENTER_Y;
    const dist = Math.hypot(dx, dy);
    const maxR = BB_ARENA_RADIUS - 18;
    if (dist > maxR) {
      p.x = BB_CENTER_X + (dx / dist) * maxR;
      p.y = BB_CENTER_Y + (dy / dist) * maxR;
    }

    // Trigger Parry
    if (inp.parryPressed && p.parryCooldown <= 0 && p.parryTimer <= 0) {
      p.parryTimer = 0.24;
      p.parryCooldown = 0.68; // reset immediately on successful hit!
      soundEngine.playSwing(440);
      this.swingRings.push({
        x: p.x,
        y: p.y,
        angle: p.facingAngle,
        color: p.accentColor,
        life: 0.2,
        maxLife: 0.2,
      });
    }

    // Trigger Ability
    if (inp.abilityPressed && p.abilityCooldown <= 0) {
      const abDef =
        BLADE_BALL_ABILITIES.find((a) => a.id === p.abilityId) ?? BLADE_BALL_ABILITIES[0];
      p.abilityCooldown = abDef.cooldown;
      soundEngine.playDash();

      if (p.abilityId === 'dash') {
        p.dashTimer = 0.28;
        this.spawnBurst(p.x, p.y, 12, '#F59E0B');
      } else if (p.abilityId === 'forcefield') {
        p.forcefieldTimer = 1.35;
        this.spawnBurst(p.x, p.y, 14, '#38BDF8');
      } else if (p.abilityId === 'invis') {
        p.invisTimer = 2.0;
        this.spawnBurst(p.x, p.y, 14, '#A855F7');
        if (this.ball.targetIndex === p.index) {
          this.pickNewBallTarget(p.index);
        }
      } else if (p.abilityId === 'blink') {
        this.spawnBurst(p.x, p.y, 12, '#10B981');
        const blinkDist = 145;
        p.x += Math.cos(p.facingAngle) * blinkDist;
        p.y += Math.sin(p.facingAngle) * blinkDist;
        const bdx = p.x - BB_CENTER_X;
        const bdy = p.y - BB_CENTER_Y;
        const bdist = Math.hypot(bdx, bdy);
        if (bdist > maxR) {
          p.x = BB_CENTER_X + (bdx / bdist) * maxR;
          p.y = BB_CENTER_Y + (bdy / bdist) * maxR;
        }
        this.spawnBurst(p.x, p.y, 12, '#10B981');
      }
    }
  }

  private updateBall(dt: number) {
    if (this.ball.spawnPauseTimer > 0) {
      this.ball.spawnPauseTimer -= dt;
      return;
    }

    let target = this.players[this.ball.targetIndex];
    if (!target || !target.alive || target.invisTimer > 0) {
      this.pickNewBallTarget(this.ball.lastHitterIndex);
      target = this.players[this.ball.targetIndex];
      if (!target) return;
    }

    const dx = target.x - this.ball.x;
    const dy = target.y - this.ball.y;
    const dist = Math.hypot(dx, dy);

    // Homing steering toward target (higher turn rate as speed increases)
    if (dist > 1) {
      const desiredVx = (dx / dist) * this.ball.speed;
      const desiredVy = (dy / dist) * this.ball.speed;
      const turnRate = Math.min(14, 5.5 + this.ball.speed / 180);
      this.ball.vx += (desiredVx - this.ball.vx) * Math.min(1, dt * turnRate);
      this.ball.vy += (desiredVy - this.ball.vy) * Math.min(1, dt * turnRate);
      const curSpd = Math.hypot(this.ball.vx, this.ball.vy);
      if (curSpd > 0) {
        this.ball.vx = (this.ball.vx / curSpd) * this.ball.speed;
        this.ball.vy = (this.ball.vy / curSpd) * this.ball.speed;
      }
    }

    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;

    // Trail color heats up with ball speed
    const trailColor =
      this.ball.speed > 950
        ? '#F8FAFC'
        : this.ball.speed > 700
          ? '#EF4444'
          : this.ball.speed > 480
            ? '#F59E0B'
            : '#38BDF8';

    this.ball.trail.push({ x: this.ball.x, y: this.ball.y, color: trailColor, r: 10 });
    if (this.ball.trail.length > 18) this.ball.trail.shift();

    // Check Parry / Forcefield deflection by ANY living player near the ball
    for (const p of this.players) {
      if (!p.alive) continue;
      if (p.index === this.ball.lastHitterIndex) continue;
      const pDist = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      const canDeflect = p.parryTimer > 0 || p.forcefieldTimer > 0;

      if (canDeflect && pDist <= 56) {
        // DEFLECT!
        p.parries += 1;
        p.parryCooldown = 0; // instant cooldown reset on successful parry!
        p.parryTimer = 0;
        this.ball.lastHitterIndex = p.index;
        this.ball.speed = Math.min(1450, Math.round(this.ball.speed * 1.14 + 32));
        this.ball.maxSpeedReached = Math.max(this.ball.maxSpeedReached, this.ball.speed);

        this.pickNewBallTarget(p.index);
        const newTarget = this.players[this.ball.targetIndex];
        if (newTarget) {
          const ndx = newTarget.x - this.ball.x;
          const ndy = newTarget.y - this.ball.y;
          const nd = Math.max(1, Math.hypot(ndx, ndy));
          this.ball.vx = (ndx / nd) * this.ball.speed;
          this.ball.vy = (ndy / nd) * this.ball.speed;
        }

        soundEngine.playBlock(true);
        this.hitStopTimer = 0.045;
        this.shakeIntensity = Math.min(14, 4 + this.ball.speed / 120);
        this.spawnBurst(this.ball.x, this.ball.y, 16, trailColor);
        this.spawnText(p.x, p.y - 34, p.isHuman ? 'PARRY!' : 'ABGEWEHRT!', '#FBBF24', 1.1);
        return;
      }
    }

    // Check direct fatal hit on targeted player
    const hitDist = Math.hypot(target.x - this.ball.x, target.y - this.ball.y);
    if (hitDist <= 22) {
      target.alive = false;
      target.eliminatedRank = this.aliveRemaining;
      this.aliveRemaining -= 1;

      if (this.ball.lastHitterIndex >= 0 && this.players[this.ball.lastHitterIndex]) {
        this.players[this.ball.lastHitterIndex].kills += 1;
      }

      soundEngine.playKO();
      this.hitStopTimer = 0.08;
      this.shakeIntensity = 18;
      this.spawnBurst(target.x, target.y, 32, '#EF4444');
      this.spawnText(target.x, target.y - 26, `${target.name} ELIMINIERT!`, '#EF4444', 1.35);

      if (this.aliveRemaining > 1) {
        this.resetBall(true);
      }
    }
  }

  private computeBotInput(bot: BBPlayer, dt: number): BBInput {
    const inp: BBInput = { moveX: 0, moveY: 0, parryPressed: false, abilityPressed: false };
    const isTargeted = this.ball.targetIndex === bot.index;

    // Move gently around arena or away from ball
    const dxBall = bot.x - this.ball.x;
    const dyBall = bot.y - this.ball.y;
    const ballDist = Math.hypot(dxBall, dyBall);

    if (isTargeted && ballDist < 220) {
      // Strafe perpendicular + slight retreat
      const nx = dxBall / Math.max(1, ballDist);
      const ny = dyBall / Math.max(1, ballDist);
      inp.moveX = nx * 0.5 - ny * 0.6;
      inp.moveY = ny * 0.5 + nx * 0.6;
    } else {
      // Orbit gently around center
      const angle = Math.atan2(bot.y - BB_CENTER_Y, bot.x - BB_CENTER_X) + 0.8;
      const targetX = BB_CENTER_X + Math.cos(angle) * (BB_ARENA_RADIUS * 0.62);
      const targetY = BB_CENTER_Y + Math.sin(angle) * (BB_ARENA_RADIUS * 0.62);
      inp.moveX = (targetX - bot.x) / 90;
      inp.moveY = (targetY - bot.y) / 90;
    }

    // Bot parry timing (mistakes become more likely at very high ball speeds)
    if (isTargeted && ballDist <= 68 && this.ball.spawnPauseTimer <= 0 && bot.parryCooldown <= 0) {
      const skill =
        this.config.botDifficulty === 'brutal'
          ? 0.92
          : this.config.botDifficulty === 'hard'
            ? 0.78
            : 0.58;
      const speedPenalty = Math.max(0, (this.ball.speed - 650) / 1800);
      if (bot.aiParryReactTimer <= 0) {
        bot.aiParryReactTimer = 0.22;
        if (Math.random() < skill - speedPenalty) {
          inp.parryPressed = true;
        } else if (bot.abilityCooldown <= 0 && Math.random() < 0.65) {
          inp.abilityPressed = true;
        }
      }
    }
    if (bot.aiParryReactTimer > 0) {
      bot.aiParryReactTimer -= dt;
    }

    return inp;
  }

  private finishGame() {
    this.phase = 'GAME_OVER';
    const p1 = this.players[0];
    const diffMult =
      this.config.botDifficulty === 'brutal' ? 1.5 : this.config.botDifficulty === 'hard' ? 1.25 : 1;

    const killBonus = p1.kills * 35;
    const parryBonus = p1.parries * 8;
    const placementReward = p1.eliminatedRank === 1 ? 120 : p1.eliminatedRank === 2 ? 60 : 25;

    this.goldEarned = Math.round((placementReward + killBonus) * diffMult) + parryBonus;
    this.bannerText = p1.eliminatedRank === 1 ? '#1 BLADE BALL SIEGER!' : `PLATZ #${p1.eliminatedRank}`;
  }

  private spawnBurst(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 3.5,
        color,
        alpha: 1,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.55,
        gravity: 0,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1) {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      scale,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private updateEffects(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.swingRings.length - 1; i >= 0; i--) {
      this.swingRings[i].life -= dt;
      if (this.swingRings[i].life <= 0) this.swingRings.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  public getHud(): BladeBallHud {
    const p1 = this.players[0];
    const target = this.players[this.ball.targetIndex];
    const abDef =
      BLADE_BALL_ABILITIES.find((a) => a.id === p1.abilityId) ?? BLADE_BALL_ABILITIES[0];

    return {
      phase: this.phase,
      aliveCount: this.players.filter((p) => p.alive).length,
      totalPlayers: this.players.length,
      ballSpeed: Math.round(this.ball.speed),
      isPlayerTargeted: this.ball.targetIndex === 0 && p1.alive && this.phase === 'PLAYING',
      targetName: target && target.alive ? target.name : '—',
      playerParryCooldown: p1.parryCooldown,
      playerAbilityCooldown: p1.abilityCooldown,
      playerAbilityMaxCooldown: abDef.cooldown,
      playerAbilityName: abDef.name,
      playerAlive: p1.alive,
      playerKills: p1.kills,
      playerParries: p1.parries,
      maxBallSpeed: Math.round(this.ball.maxSpeedReached),
      playerPlacement: p1.eliminatedRank,
      goldEarned: this.goldEarned,
      bannerText: this.bannerText,
    };
  }

  public render(ctx: CanvasRenderingContext2D) {
    ctx.save();
    const sx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    ctx.translate(sx, sy);

    // Arena Background
    const bg = ctx.createRadialGradient(
      BB_CENTER_X,
      BB_CENTER_Y,
      40,
      BB_CENTER_X,
      BB_CENTER_Y,
      BB_ARENA_RADIUS + 260
    );
    bg.addColorStop(0, '#162033');
    bg.addColorStop(0.55, '#0E1523');
    bg.addColorStop(1, '#070A11');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, BB_WIDTH, BB_HEIGHT);

    // Circular Arena Floor
    ctx.save();
    ctx.beginPath();
    ctx.arc(BB_CENTER_X, BB_CENTER_Y, BB_ARENA_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = '#11192A';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = this.ball.targetIndex === 0 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(56, 189, 248, 0.45)';
    ctx.stroke();

    // Inner arena rings & crosshairs
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(BB_CENTER_X, BB_CENTER_Y, BB_ARENA_RADIUS * 0.58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(BB_CENTER_X, BB_CENTER_Y, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Danger Target Line when ball targets YOU
    const target = this.players[this.ball.targetIndex];
    if (target && target.alive && this.phase === 'PLAYING') {
      ctx.save();
      ctx.strokeStyle = target.isHuman ? 'rgba(239, 68, 68, 0.45)' : 'rgba(245, 158, 11, 0.22)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = target.isHuman ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(this.ball.x, this.ball.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
    }

    // Swing arcs
    for (const sr of this.swingRings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sr.life / sr.maxLife);
      ctx.strokeStyle = sr.color;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sr.x, sr.y, 44, sr.angle - 1.15, sr.angle + 1.15);
      ctx.stroke();
      ctx.restore();
    }

    // Players (top-down stylized stickmen with Katana!)
    for (const p of this.players) {
      if (!p.alive) continue;
      this.drawTopDownPlayer(ctx, p, this.ball.targetIndex === p.index);
    }

    // Ball Trail
    for (let i = 0; i < this.ball.trail.length; i++) {
      const tr = this.ball.trail[i];
      const frac = (i + 1) / this.ball.trail.length;
      ctx.save();
      ctx.globalAlpha = frac * 0.55;
      ctx.fillStyle = tr.color;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.r * frac, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Blade Ball Sphere
    if (this.phase !== 'GAME_OVER') {
      const ballColor =
        this.ball.speed > 950
          ? '#FFFFFF'
          : this.ball.speed > 700
            ? '#EF4444'
            : this.ball.speed > 480
              ? '#F59E0B'
              : '#38BDF8';

      ctx.save();
      ctx.shadowColor = ballColor;
      ctx.shadowBlur = 22;
      ctx.fillStyle = ballColor;
      ctx.beginPath();
      ctx.arc(this.ball.x, this.ball.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(this.ball.x, this.ball.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Texts
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `800 ${Math.round(19 * ft.scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#070A10';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawTopDownPlayer(ctx: CanvasRenderingContext2D, p: BBPlayer, isTarget: boolean) {
    ctx.save();
    if (p.invisTimer > 0) {
      ctx.globalAlpha = p.isHuman ? 0.38 : 0.12;
    }

    // Target Lock-On Ring (Red pulsing circle)
    if (isTarget) {
      const pulse = 1 + Math.sin(this.timeElapsed * 14) * 0.12;
      ctx.save();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 32 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Player "DU" Floor Ring
    if (p.isHuman) {
      ctx.save();
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Forcefield Shield
    if (p.forcefieldTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Top-Down Stickman Shoulders + Katana + Head
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.facingAngle);

    // Katana held forward
    const bladeSwing = p.parryTimer > 0 ? Math.sin((p.parryTimer / 0.24) * Math.PI) * 1.6 - 0.8 : 0.55;
    ctx.save();
    ctx.rotate(bladeSwing);
    ctx.strokeStyle = '#E2E8F0';
    ctx.shadowColor = p.accentColor;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.lineTo(34, 12);
    ctx.stroke();
    ctx.restore();

    // Shoulders
    ctx.strokeStyle = p.skin.outlineColor;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(0, 13);
    ctx.stroke();

    ctx.strokeStyle = p.skin.bodyColor;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(0, 13);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#090D16';
    ctx.strokeStyle = p.skin.bodyColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes facing forward
    ctx.fillStyle = p.isHuman ? p.skin.eyeColor : p.accentColor;
    ctx.beginPath();
    ctx.arc(5, -3.5, 2, 0, Math.PI * 2);
    ctx.arc(5, 3.5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Name tag above head
    ctx.font = '800 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#050810';
    ctx.strokeText(p.name, p.x, p.y - 24);
    ctx.fillStyle = p.isHuman ? '#4ADE80' : p.accentColor;
    ctx.fillText(p.name, p.x, p.y - 24);

    ctx.restore();
  }
}
