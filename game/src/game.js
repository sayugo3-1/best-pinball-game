// game.js — aturan dan keadaan Pasar Malam Pinball.
// Mengatur bola-bola, flipper, skor, kombo, misi 5 jajanan, jackpot, multiball
// "Jam Ramai", peluncur (skill shot), dan mode demo yang memainkan sendiri.
// Fisika mentah ada di physics.js, geometri meja di table.js, gambar di render.js.

import { Ball, Flipper } from './physics.js';
import {
  TABLE_W, TABLE_H, SNACKS, buildWalls, buildBumpers, buildTargets,
  buildRollovers, ORBIT, SKILL_SHOT, JACKPOT,
  SLINGSHOTS, PLUNGER_REST, DRAIN_Y, FLIPPER_LEFT, FLIPPER_RIGHT,
} from './table.js';

export const GRAVITY = 980; // px/detik^2 — bola terasa berat
const DT = 1 / 60;
const SUBSTEPS = 2; // dua langkah fisika per frame supaya tabrakan stabil

/** Skor dasar setiap kejadian (dikalikan pengali kombo). */
export const POINTS = {
  bumper: 100,
  target: 250,
  rollover: 150,
  ramp: 500,
  sling: 50,
  skillShot: 1000,
  jackpot: 5000,
  snackComplete: 2000,
};

/** Keadaan permainan: attract (demo), ready (bola di peluncur), playing, over. */
export const STATES = {
  ATTRACT: 'attract',
  READY: 'ready',
  PLAYING: 'playing',
  GAME_OVER: 'over',
};

export class PinballGame {
  constructor(sound) {
    this.sound = sound;
    this.state = STATES.ATTRACT;
    this.score = 0;
    this.displayScore = 0;
    this.highScore = 0;
    this.ballsLeft = 3;
    this.multiplier = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.balls = [];
    this.flipperL = new Flipper(FLIPPER_LEFT.x, FLIPPER_LEFT.y, 'left');
    this.flipperR = new Flipper(FLIPPER_RIGHT.x, FLIPPER_RIGHT.y, 'right');
    this.walls = buildWalls();
    this.bumpers = buildBumpers();
    this.targets = buildTargets();
    this.rollovers = buildRollovers();
    this.litSnacks = new Set();
    this.jackpotLit = false;
    this.multiball = false;
    this.multiballBalls = 0;
    this.plungerPower = 0;
    this.plungerCharging = false;
    this.launchAge = 0; // detik sejak bola diluncurkan (untuk skill shot)
    this.launchPower = 0; // kekuatan luncuran terakhir (0..1)
    this.justLaunched = false;
    this.message = '';
    this.messageTimer = 0;
    this.flash = 0; // kilatan layar saat jackpot
    this.shake = 0;
    this.nudgeCooldown = 0;
    this.time = 0;
    this.ballsServed = 0;
    this.demo = false; // mode auto-play untuk attract & screenshot
    this.stagedShot = false; // true bila keadaan dipentaskan untuk screenshot (?shot=)
    this.events = []; // kejadian terakhir untuk efek suara/teks mengambang
    this.floaters = [];
    this.slingFlash = { left: 0, right: 0 };
    this.rampFlash = 0;
    this.skillFlash = 0;
    this.jackpotFlash = 0;
    this.startAttract();
  }

  // ------------------------------------------------------------ state

  /** Layar judul: bola demo dimainkan sendiri oleh AI sederhana. */
  startAttract() {
    this.state = STATES.ATTRACT;
    this.demo = true;
    this.score = 0;
    this.ballsLeft = 3;
    this.multiplier = 1;
    this.balls = [];
    this.resetMission();
    this.serveBall(true);
  }

  /** Mulai permainan baru dari judul. */
  startGame() {
    this.state = STATES.READY;
    this.demo = false;
    this.score = 0;
    this.ballsLeft = 3;
    this.multiplier = 1;
    this.combo = 0;
    this.balls = [];
    this.resetMission();
    this.multiball = false;
    this.serveBall(false);
    this.showMessage('BOLA 1 — TAHAN SPASI, LEPAS UNTUK MELUNCUR!');
  }

  /** Taruh satu bola di jalur peluncur, siap diluncurkan. */
  serveBall(inDemo) {
    const ball = new Ball(PLUNGER_REST.x, PLUNGER_REST.y);
    this.balls.push(ball);
    this.ballsServed++;
    this.plungerPower = 0;
    this.plungerCharging = false;
    this.justLaunched = false;
    this.launchAge = 0;
    if (inDemo) {
      // Demo: langsung luncurkan dengan kekuatan sedang-kuat.
      this.plungerPower = 0.72 + Math.random() * 0.2;
      this.launch();
    }
  }

  /** Luncurkan bola dari peluncur ke atas dengan kekuatan yang terkumpul. */
  launch() {
    const ball = this.balls[this.balls.length - 1];
    if (!ball) return;
    const power = this.plungerPower || 0.5;
    ball.vy = -(800 + power * 900);
    ball.vx = 0;
    ball.x = PLUNGER_REST.x;
    this.sound.launch(power);
    this.plungerCharging = false;
    this.launchPower = power;
    this.plungerPower = 0;
    this.justLaunched = true;
    this.launchAge = 0;
    if (this.state === STATES.READY) this.state = STATES.PLAYING;
  }

  /** Reset misi 5 jajanan (dipanggil tiap permainan baru & setelah jackpot). */
  resetMission() {
    this.litSnacks = new Set();
    this.jackpotLit = false;
    for (const t of this.targets) {
      t.lit = false;
      t.flash = 0;
    }
    for (const r of this.rollovers) {
      r.lit = false;
      r.flash = 0;
    }
  }

  showMessage(text, seconds = 2.2) {
    this.message = text;
    this.messageTimer = seconds;
  }

  addScore(base, x, y, label) {
    const gained = base * this.multiplier;
    this.score += gained;
    this.floaters.push({ x, y, text: `+${gained}`, label, life: 1 });
    if (this.floaters.length > 12) this.floaters.shift();
    return gained;
  }

  // ------------------------------------------------------------ misi & jackpot

  /** Tandai satu jajanan terkumpul; bila kelimanya menyala, jackpot menyala. */
  collectSnack(id, x, y) {
    if (this.litSnacks.has(id)) return false;
    this.litSnacks.add(id);
    const snack = SNACKS.find((s) => s.id === id);
    this.combo++;
    this.comboTimer = 4;
    this.multiplier = Math.min(5, 1 + Math.floor(this.combo / 3));
    this.addScore(POINTS.target, x, y, snack ? snack.name : 'JAJANAN');
    this.sound.target(this.litSnacks.size);
    if (this.litSnacks.size >= SNACKS.length && !this.jackpotLit) {
      this.jackpotLit = true;
      this.addScore(POINTS.snackComplete, 280, 380, 'SEMUA JAJANAN!');
      this.showMessage('SEMUA JAJANAN TERKUMPUL! TEMBAK JACKPOT DI TENGAH!', 3);
      this.flash = 1;
    } else {
      this.showMessage(`${snack.name} TERKUMPUL! (${this.litSnacks.size}/5)`, 1.6);
    }
    return true;
  }

  /** Jackpot kena: skor besar + mode multiball "Jam Ramai". */
  hitJackpot() {
    if (!this.jackpotLit) return;
    this.jackpotLit = false;
    this.addScore(POINTS.jackpot, JACKPOT.x, JACKPOT.y, 'JACKPOT!');
    this.sound.jackpot();
    this.flash = 1;
    this.shake = 10;
    this.showMessage('JACKPOT! JAM RAMAI — MULTIBALL!', 3);
    this.startMultiball();
    this.resetMission();
  }

  /** Keluarkan dua bola tambahan dari tengah atas meja. */
  startMultiball() {
    if (this.multiball) return;
    this.multiball = true;
    this.multiballBalls = 2;
    this.sound.multiball();
    for (let i = 0; i < 2; i++) {
      const ball = new Ball(280 + (i === 0 ? -60 : 60), 200);
      ball.vx = (i === 0 ? -1 : 1) * 140;
      ball.vy = 60;
      this.balls.push(ball);
    }
  }

  // ------------------------------------------------------------ update

  /** Satu frame permainan (dipanggil 60x/detik dari main.js). */
  update(dt) {
    this.time += dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.5);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 22);
    if (this.nudgeCooldown > 0) this.nudgeCooldown -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.multiplier = 1;
      }
    }
    for (const f of this.floaters) f.life -= dt * 0.9;
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const b of this.bumpers) b.step(dt);
    for (const t of this.targets) if (t.flash > 0) t.flash -= dt * 3;
    for (const r of this.rollovers) if (r.flash > 0) r.flash -= dt * 3;
    if (this.slingFlash.left > 0) this.slingFlash.left -= dt * 4;
    if (this.slingFlash.right > 0) this.slingFlash.right -= dt * 4;
    if (this.rampFlash > 0) this.rampFlash -= dt * 2;
    if (this.skillFlash > 0) this.skillFlash -= dt * 2;
    if (this.jackpotFlash > 0) this.jackpotFlash -= dt * 2;
    // Skor tampilan mengejar skor asli (efek angka berputar).
    if (this.displayScore < this.score) {
      this.displayScore = Math.min(this.score, this.displayScore + Math.max(1, Math.floor((this.score - this.displayScore) * dt * 8)));
    }

    if (this.state === STATES.GAME_OVER) return;

    // Pengisian peluncur (tahan spasi): kekuatan naik-turun.
    if (this.plungerCharging) {
      this.plungerPower += dt * 1.4;
      if (this.plungerPower > 1) this.plungerPower = 1;
    }
    if (this.justLaunched) this.launchAge += dt;

    // AI demo: flipper otomatis saat bola mendekat dan jatuh.
    if (this.demo) this.demoPlay();

    this.flipperL.step(dt);
    this.flipperR.step(dt);

    for (let s = 0; s < SUBSTEPS; s++) {
      const h = dt / SUBSTEPS;
      for (const ball of this.balls) {
        if (!ball.alive) continue;
        ball.step(h, GRAVITY);
        this.collideBall(ball, h);
      }
    }
    this.balls = this.balls.filter((b) => b.alive);
    this.checkDrain();
  }

  /** AI sederhana untuk mode demo: jaga bola tetap hidup. */
  demoPlay() {
    for (const ball of this.balls) {
      if (!ball.alive) continue;
      const nearLeft = ball.y > 560 && ball.y < 720 && ball.x < 300 && ball.vy > 0;
      const nearRight = ball.y > 560 && ball.y < 720 && ball.x >= 300 && ball.vy > 0;
      this.flipperL.active = nearLeft || (ball.y > 640 && ball.x < 260);
      this.flipperR.active = nearRight || (ball.y > 640 && ball.x > 300);
      if (this.state === STATES.ATTRACT && this.balls.length === 0) {
        this.serveBall(true);
      }
    }
    // Di mode demo, bola di peluncur langsung diluncurkan.
    if (this.balls.length > 0) {
      const ball = this.balls[this.balls.length - 1];
      if (ball.y > 660 && ball.x > 512 && Math.abs(ball.vy) < 5 && !this.justLaunched) {
        this.plungerPower = 0.7 + Math.random() * 0.25;
        this.launch();
      }
    }
  }

  /** Semua tabrakan satu bola dalam satu sub-langkah. */
  collideBall(ball, dt) {
    // Dinding meja.
    for (const w of this.walls) w.collide(ball);
    // Flipper.
    const hitL = this.flipperL.collide(ball);
    const hitR = this.flipperR.collide(ball);
    if (hitL > 0.35 || hitR > 0.35) this.sound.flipper();
    // Bumper lapak jajanan.
    for (const bumper of this.bumpers) {
      if (bumper.collide(ball)) {
        this.addScore(POINTS.bumper, bumper.x, bumper.y, bumper.label);
        this.sound.bumper();
        this.bumpCombo();
        this.collectSnackByBumper(bumper.label);
      }
    }
    // Target jajanan.
    for (const t of this.targets) {
      if (this.hitTarget(ball, t)) {
        t.flash = 1;
        const snackId = t.id;
        if (!this.litSnacks.has(snackId)) {
          t.lit = true;
          this.collectSnack(snackId, t.x, t.y);
        } else {
          this.addScore(POINTS.target, t.x, t.y, 'TARGET');
          this.sound.target(this.litSnacks.size);
        }
      }
    }
    // Rollover atas.
    for (const r of this.rollovers) {
      const dx = ball.x - r.x;
      const dy = ball.y - r.y;
      if (dx * dx + dy * dy < (r.r + ball.r) * (r.r + ball.r)) {
        if (!r.lit) {
          r.lit = true;
          r.flash = 1;
          this.collectSnack(r.id, r.x, r.y);
          this.sound.rollover();
        }
      }
    }
    // Slingshot di atas flipper.
    this.checkSling(ball, 'left');
    this.checkSling(ball, 'right');
    // Skill shot di puncak: bola yang meluncur dengan kekuatan PAS (0,55–0,72)
    // melewati lingkaran skill shot di puncak busur.
    if (this.justLaunched && this.launchAge < 6) {
      const dx = ball.x - SKILL_SHOT.x;
      const dy = ball.y - SKILL_SHOT.y;
      if (dx * dx + dy * dy < (SKILL_SHOT.r + ball.r) * (SKILL_SHOT.r + ball.r)) {
        if (this.launchPower >= 0.55 && this.launchPower <= 0.72) {
          this.skillFlash = 1;
          this.addScore(POINTS.skillShot, SKILL_SHOT.x, SKILL_SHOT.y, 'SKILL SHOT!');
          this.sound.skillShot();
          this.showMessage('SKILL SHOT! +1000', 2);
        }
        this.justLaunched = false;
      }
    }
    // Orbit Bianglala: bola yang meluncur mengikuti busur atas dari kanan ke kiri.
    this.checkOrbit(ball);
    // Jackpot tengah.
    if (this.jackpotLit) {
      const dx = ball.x - JACKPOT.x;
      const dy = ball.y - JACKPOT.y;
      if (dx * dx + dy * dy < (JACKPOT.r + ball.r) * (JACKPOT.r + ball.r)) {
        this.jackpotFlash = 1;
        this.hitJackpot();
      }
    }
    // Bola keluar jalur peluncur ke atas lalu jatuh kembali ke area bermain:
    // bila bola di jalur peluncur tapi bergerak turun melewati y 120, biarkan jatuh.
    // (Tidak ada yang perlu dilakukan: dinding pembatas berhenti di y 640.)
  }

  /** Bumper juga menghitung sebagai jajanan: Sate/Bakso/Martabak. */
  collectSnackByBumper(label) {
    const id = label.toLowerCase();
    if (this.litSnacks.has(id)) return;
    // Bumper hanya menyalakan jajanan bila bola mengenainya cukup keras / berulang:
    // setiap 3 pukulan pada bumper yang sama menyalakan jajanan itu.
    const bumper = this.bumpers.find((b) => b.label === label);
    if (bumper && bumper.hits % 3 === 0) {
      const t = this.targets.find((tt) => tt.id === id);
      if (t) t.lit = true;
      this.collectSnack(id, bumper.x, bumper.y);
    }
  }

  /** Tabrakan bola dengan target berdiri (kotak). */
  hitTarget(ball, t) {
    const hw = t.w / 2;
    const hh = t.h / 2;
    const cx = Math.max(t.x - hw, Math.min(ball.x, t.x + hw));
    const cy = Math.max(t.y - hh, Math.min(ball.y, t.y + hh));
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= ball.r * ball.r) return false;
    const d = Math.sqrt(d2) || 1;
    const nx = dx / d;
    const ny = dy / d;
    ball.x = cx + nx * ball.r;
    ball.y = cy + ny * ball.r;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= 1.6 * vn * nx;
      ball.vy -= 1.6 * vn * ny;
    }
    return true;
  }

  /** Slingshot: segitiga di atas flipper yang menendang bola ke atas. */
  checkSling(ball, side) {
    const s = SLINGSHOTS.find((v) => v.side === side);
    const baseX = side === 'left' ? 108 : 452;
    // Zona segitiga kasar: bola di dalam kotak slingshot dan di atas garis miring.
    const inX = ball.x > baseX - 12 && ball.x < baseX + 62;
    const inY = ball.y > 600 && ball.y < 668;
    if (!inX || !inY) return;
    // Garis miring slingshot: kiri turun ke kanan, kanan turun ke kiri.
    const edgeY = side === 'left' ? 668 - (ball.x - baseX) * 0.9 : 668 - (baseX + 62 - ball.x) * 0.9;
    if (ball.y > edgeY - ball.r && ball.vy > -50) {
      ball.vy = -Math.abs(ball.vy) * 0.4 - 320;
      ball.vx += side === 'left' ? -140 : 140;
      ball.y = edgeY - ball.r - 1;
      this.slingFlash[side] = 1;
      this.addScore(POINTS.sling, ball.x, ball.y, 'SLING');
      this.sound.sling();
    }
  }

  /**
   * Orbit Bianglala: bola yang berada di jalur busur atas (y < topBand) sambil
   * bergerak ke kiri, lalu turun di sisi kiri (x < exitX) sudah menyelesaikan
   * satu putaran penuh. Bola yang jatuh kembali ke kanan tidak dihitung.
   */
  checkOrbit(ball) {
    if (ball.orbitCooldown > 0) ball.orbitCooldown -= 1 / 60;
    if (ball.y < ORBIT.topBand && ball.vx < -100) ball.orbiting = true;
    if (ball.orbiting) {
      if (ball.x < ORBIT.exitX && ball.y > ORBIT.exitTop && ball.y < ORBIT.exitBottom) {
        ball.orbiting = false;
        ball.orbitCooldown = 2;
        this.rampFlash = 1;
        this.addScore(POINTS.ramp, 280, 90, 'ORBIT BIANGALALA!');
        this.sound.ramp();
        this.bumpCombo();
        this.showMessage('ORBIT BIANGALALA! +500', 1.6);
      } else if (ball.y > 300 || ball.x > 480) {
        ball.orbiting = false;
      }
    }
  }

  /** Kombo naik tiap pukulan beruntun; pengali mengikuti. */
  bumpCombo() {
    this.combo++;
    this.comboTimer = 4;
    this.multiplier = Math.min(5, 1 + Math.floor(this.combo / 3));
  }

  /** Bola yang jatuh ke drain hilang; ganti bola atau akhiri permainan. */
  checkDrain() {
    for (const ball of this.balls) {
      if (!ball.alive) continue;
      if (ball.y - ball.r > DRAIN_Y || ball.y > TABLE_H + 40) {
        ball.alive = false;
        this.events.push({ type: 'drain' });
      }
    }
    const alive = this.balls.filter((b) => b.alive);
    if (alive.length === 0) {
      if (this.multiball) {
        this.multiball = false;
        this.multiballBalls = 0;
      }
      if (this.state === STATES.ATTRACT || this.demo) {
        if (!this.stagedShot) this.showMessage('DEMO — TEKAN SPASI UNTUK MAIN', 2);
        this.serveBall(true);
        return;
      }
      this.sound.drain();
      this.combo = 0;
      this.multiplier = 1;
      this.ballsLeft--;
      if (this.ballsLeft > 0) {
        this.showMessage(`BOLA ${4 - this.ballsLeft} — SIAP MELUNCUR`, 2);
        this.state = STATES.READY;
        this.serveBall(false);
      } else {
        this.state = STATES.GAME_OVER;
        if (this.score > this.highScore) this.highScore = this.score;
        this.showMessage('GAME OVER', 4);
      }
    }
  }

  // ------------------------------------------------------------ input

  pressLeftFlipper() {
    this.flipperL.active = true;
  }
  releaseLeftFlipper() {
    this.flipperL.active = false;
  }
  pressRightFlipper() {
    this.flipperR.active = true;
  }
  releaseRightFlipper() {
    this.flipperR.active = false;
  }

  /** Spasi ditekan: mulai isi peluncur (bila bola siap) atau mulai permainan. */
  pressPlunger() {
    if (this.state === STATES.ATTRACT) {
      this.startGame();
      return;
    }
    if (this.state === STATES.GAME_OVER) {
      this.startGame();
      return;
    }
    if (this.state === STATES.READY && this.balls.length > 0) {
      this.plungerCharging = true;
    }
  }

  releasePlunger() {
    if (this.plungerCharging) this.launch();
  }

  /** Nudge meja: dorongan kecil ke semua bola (dengan cooldown). */
  nudge(dx, dy) {
    if (this.nudgeCooldown > 0) return;
    this.nudgeCooldown = 0.6;
    for (const ball of this.balls) {
      ball.vx += dx;
      ball.vy += dy;
    }
    this.shake = Math.max(this.shake, 4);
  }
}
