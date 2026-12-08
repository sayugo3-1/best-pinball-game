// physics.js — bola, tabrakan dinding (segmen garis), dan flipper untuk Pasar Malam Pinball.
// Semua fisika berjalan di ruang meja (560 x 780). Satu langkah tetap 1/60 detik,
// jadi permainan terasa sama di semua mesin. Tidak ada library: vektor ditulis tangan.

/** Vektor 2D kecil. */
export function vec(x, y) {
  return { x, y };
}

/** Panjang vektor. */
export function vecLen(v) {
  return Math.hypot(v.x, v.y);
}

/** Bola pinball: posisi, kecepatan, radius. */
export class Ball {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.r = 9;
    this.alive = true;
    this.trail = [];
  }

  /** Kecepatan bola saat ini. */
  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** Satu langkah integrasi: gravitasi, gesekan udara, lalu pindah. */
  step(dt, gravity) {
    this.vy += gravity * dt;
    // Gesekan udara sangat kecil: bola terasa berat tapi tidak berhenti sendiri.
    this.vx *= 0.9995;
    this.vy *= 0.9995;
    // Batasi kecepatan supaya tabrakan tidak menembus dinding tipis.
    const max = 1500;
    const s = this.speed();
    if (s > max) {
      this.vx = (this.vx / s) * max;
      this.vy = (this.vy / s) * max;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 14) this.trail.shift();
  }
}

/**
 * Satu segmen dinding: dari (x1, y1) ke (x2, y2).
 * `bounce` = restitusi (0 = mati, 1 = memantul penuh).
 * `oneWay` = hanya menahan bola dari satu sisi (dipakai untuk gerbang ramp).
 */
export class Wall {
  constructor(x1, y1, x2, y2, bounce = 0.35, oneWay = false) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
    this.bounce = bounce;
    this.oneWay = oneWay;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    // Normal yang menunjuk ke "dalam" meja (kiri dari arah segmen).
    this.nx = -dy / len;
    this.ny = dx / len;
    this.len = len;
  }

  /**
   * Tabrakan lingkaran-segmen. Mengembalikan true bila bola menyentuh dan dipantulkan.
   * Bola didorong keluar dari dinding, lalu komponen kecepatan ke arah dinding dibalik
   * dengan restitusi. Dipanggil sekali per langkah per dinding.
   */
  collide(ball) {
    const dx = this.x2 - this.x1;
    const dy = this.y2 - this.y1;
    const lenSq = dx * dx + dy * dy;
    let t = ((ball.x - this.x1) * dx + (ball.y - this.y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = this.x1 + t * dx;
    const cy = this.y1 + t * dy;
    let ox = ball.x - cx;
    let oy = ball.y - cy;
    let dist = Math.hypot(ox, oy);
    if (dist >= ball.r) return false;
    if (dist < 0.0001) {
      ox = this.nx;
      oy = this.ny;
      dist = 1;
    }
    const nx = ox / dist;
    const ny = oy / dist;
    // Dinding satu arah hanya menahan bola yang datang dari sisi normalnya.
    if (this.oneWay) {
      const approach = ball.vx * nx + ball.vy * ny;
      if (approach > 0) return false;
    }
    ball.x = cx + nx * ball.r;
    ball.y = cy + ny * ball.r;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + this.bounce) * vn * nx;
      ball.vy -= (1 + this.bounce) * vn * ny;
      return true;
    }
    return false;
  }
}

/**
 * Flipper: batang yang berputar di porosnya. Saat aktif, ujungnya menyapu ke atas
 * dengan cepat; bola yang bersentuhan mendapat tendangan dari kecepatan sudut itu.
 * `side` = 'left' atau 'right'. Sudut diukur dari horizontal, positif ke bawah.
 */
export class Flipper {
  constructor(px, py, side) {
    this.px = px;
    this.py = py;
    this.side = side;
    this.len = 72;
    this.restAngle = side === 'left' ? 0.52 : Math.PI - 0.52;
    this.activeAngle = side === 'left' ? -0.55 : Math.PI + 0.55;
    this.angle = this.restAngle;
    this.angularVel = 0;
    this.active = false;
    this.cooldown = 0;
  }

  /** Posisi ujung flipper pada sudut saat ini. */
  tip() {
    return {
      x: this.px + Math.cos(this.angle) * this.len,
      y: this.py + Math.sin(this.angle) * this.len,
    };
  }

  /** Perbarui sudut menuju target (aktif / istirahat) dengan kecepatan sapuan. */
  step(dt) {
    const target = this.active ? this.activeAngle : this.restAngle;
    const speed = this.active ? 26 : 14; // radian/detik: sapuan naik jauh lebih cepat
    const prev = this.angle;
    const diff = target - this.angle;
    const move = Math.max(-speed * dt, Math.min(speed * dt, diff));
    this.angle += move;
    this.angularVel = (this.angle - prev) / dt;
    if (this.cooldown > 0) this.cooldown -= dt;
  }

  /**
   * Tabrakan bola dengan batang flipper (diperlakukan sebagai segmen yang bergerak).
   * Mengembalikan kekuatan benturan (0 bila tidak bersentuhan) untuk bunyi dan efek.
   */
  collide(ball) {
    const tip = this.tip();
    const dx = tip.x - this.px;
    const dy = tip.y - this.py;
    const lenSq = dx * dx + dy * dy;
    let t = ((ball.x - this.px) * dx + (ball.y - this.py) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = this.px + t * dx;
    const cy = this.py + t * dy;
    let ox = ball.x - cx;
    let oy = ball.y - cy;
    let dist = Math.hypot(ox, oy);
    if (dist >= ball.r + 7) return 0;
    if (dist < 0.0001) {
      ox = 0;
      oy = -1;
      dist = 1;
    }
    const nx = ox / dist;
    const ny = oy / dist;
    ball.x = cx + nx * (ball.r + 7);
    ball.y = cy + ny * (ball.r + 7);
    // Kecepatan permukaan flipper di titik sentuh (gerak melingkar di sekitar poros).
    const surfaceVx = -Math.sin(this.angle) * this.angularVel * t * this.len;
    const surfaceVy = Math.cos(this.angle) * this.angularVel * t * this.len;
    // Kecepatan relatif bola terhadap permukaan, sepanjang normal.
    const relVx = ball.vx - surfaceVx;
    const relVy = ball.vy - surfaceVy;
    const vn = relVx * nx + relVy * ny;
    let hit = 0;
    if (vn < 0) {
      const bounce = 0.25;
      ball.vx -= (1 + bounce) * vn * nx;
      ball.vy -= (1 + bounce) * vn * ny;
      hit = Math.min(1, -vn / 700);
    }
    // Sapuan aktif memberi tendangan ekstra ke arah gerak ujung flipper.
    if (this.active && Math.abs(this.angularVel) > 4) {
      const kick = this.angularVel * t * 0.9;
      ball.vx += -Math.sin(this.angle) * kick * 14;
      ball.vy += Math.cos(this.angle) * kick * 14;
      hit = Math.max(hit, 0.6);
    }
    return hit;
  }
}

/** Bumper bundar: menendang bola menjauh dengan kuat dan memberi skor. */
export class Bumper {
  constructor(x, y, r, label, color) {
    this.x = x;
    this.y = y;
    this.r = r;
    this.label = label;
    this.color = color;
    this.flash = 0;
    this.hits = 0;
  }

  /** Tabrakan lingkaran-lingkaran; tendangan menjauh dari pusat bumper. */
  collide(ball) {
    const dx = ball.x - this.x;
    const dy = ball.y - this.y;
    const dist = Math.hypot(dx, dy);
    const min = this.r + ball.r;
    if (dist >= min || dist < 0.0001) return false;
    const nx = dx / dist;
    const ny = dy / dist;
    ball.x = this.x + nx * min;
    ball.y = this.y + ny * min;
    // Arah pantulan: menjauh dari pusat, dengan kecepatan minimum yang menghentak.
    const along = ball.vx * nx + ball.vy * ny;
    const kick = 620;
    ball.vx = nx * kick + ball.vx * 0.25;
    ball.vy = ny * kick + ball.vy * 0.25;
    if (along < 0) {
      ball.vx -= along * nx * 0.4;
      ball.vy -= along * ny * 0.4;
    }
    this.flash = 1;
    this.hits++;
    return true;
  }

  step(dt) {
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4);
  }
}
