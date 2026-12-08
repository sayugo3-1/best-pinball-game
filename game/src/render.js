// render.js — semua gambar Pasar Malam Pinball di atas satu canvas 1280x800.
// Meja (560x780) duduk di tengah; panel kiri dan kanan memuat skor, misi jajanan,
// dan petunjuk. Palet: langit malam indigo, neon hangat (kuning, pink, cyan) seperti
// lampu pasar malam. Tidak ada gambar luar: semua digambar dengan Canvas 2D.

import { TABLE_W, TABLE_H, SNACKS, SKILL_SHOT, JACKPOT, SLINGSHOTS } from './table.js';

export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const TABLE_X = 360;
export const TABLE_Y = 10;

const COLORS = {
  skyTop: '#0d0b26',
  skyBottom: '#241040',
  neonPink: '#ff5d8f',
  neonAmber: '#ffb703',
  neonCyan: '#2ec4b6',
  neonOrange: '#ff9f1c',
  panelBg: 'rgba(16, 12, 40, 0.88)',
  panelEdge: '#3d2b63',
  playfield: '#1b1440',
  playfieldEdge: '#ffb703',
  text: '#fff7e6',
  muted: '#b9a8d9',
};

/** Bintang-bintang statis untuk langit malam (dibangkitkan sekali). */
const STARS = [];
for (let i = 0; i < 90; i++) {
  STARS.push({
    x: Math.random() * CANVAS_W,
    y: Math.random() * CANVAS_H * 0.55,
    r: Math.random() * 1.6 + 0.4,
    tw: Math.random() * Math.PI * 2,
  });
}

/** Lampu gantung warna-warni di atas meja. */
const STRING_LIGHTS = [];
for (let i = 0; i < 26; i++) {
  const colors = [COLORS.neonAmber, COLORS.neonPink, COLORS.neonCyan, COLORS.neonOrange];
  STRING_LIGHTS.push({
    x: 40 + i * 46,
    y: 18 + Math.sin(i * 0.9) * 8,
    color: colors[i % colors.length],
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  /** Gambar satu frame penuh dari keadaan game. */
  draw(game, time) {
    const ctx = this.ctx;
    ctx.save();
    if (game.shake > 0) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }
    this.drawSky(ctx, time);
    this.drawFerrisWheel(ctx, time, 1120, 210, 150);
    this.drawFerrisWheel(ctx, time + 2.4, 150, 620, 110);
    this.drawStringLights(ctx, time);
    this.drawSidePanels(ctx, game, time);
    this.drawTable(ctx, game, time);
    this.drawMessage(ctx, game);
    if (game.state === 'attract') this.drawAttract(ctx, game, time);
    if (game.state === 'over') this.drawGameOver(ctx, game);
    if (game.flash > 0) {
      ctx.fillStyle = `rgba(255, 240, 180, ${game.flash * 0.35})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ latar

  drawSky(ctx, time) {
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    g.addColorStop(0, COLORS.skyTop);
    g.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (const s of STARS) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + s.tw));
      ctx.fillStyle = `rgba(255, 255, 240, ${a * 0.8})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bulan sabit.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(1180, 70, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.skyTop;
    ctx.beginPath();
    ctx.arc(1194, 60, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Bianglala berputar pelan di latar, dengan gondola menyala. */
  drawFerrisWheel(ctx, time, cx, cy, r) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#8f7cc9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + time * 0.05;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();
      // Gondola menyala.
      const cols = [COLORS.neonPink, COLORS.neonAmber, COLORS.neonCyan];
      ctx.fillStyle = cols[i % 3];
      ctx.beginPath();
      ctx.arc(x, y + 8, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c9b8f0';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    // Kaki penyangga.
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy + r + 40);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + 34, cy + r + 40);
    ctx.stroke();
    ctx.restore();
  }

  drawStringLights(ctx, time) {
    ctx.save();
    for (const l of STRING_LIGHTS) {
      const glow = 0.6 + 0.4 * Math.sin(time * 3 + l.x * 0.05);
      ctx.fillStyle = l.color;
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = glow * 0.25;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ panel samping

  drawSidePanels(ctx, game, time) {
    // Panel kiri: skor & bola. Panel kanan: misi & petunjuk.
    this.panel(ctx, 16, 60, 320, 560);
    this.panel(ctx, 944, 60, 320, 560);

    // --- Panel kiri ---
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.neonAmber;
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText('PASAR MALAM', 176, 108);
    ctx.fillStyle = COLORS.neonPink;
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText('P I N B A L L', 176, 136);

    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText('SKOR', 176, 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px "Trebuchet MS", monospace';
    ctx.fillText(String(game.displayScore).padStart(6, '0'), 176, 232);

    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText('TERTINGGI', 176, 268);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 24px "Trebuchet MS", monospace';
    ctx.fillText(String(Math.max(game.highScore, game.score)).padStart(6, '0'), 176, 296);

    // Pengali skor.
    ctx.fillStyle = game.multiplier > 1 ? COLORS.neonPink : COLORS.muted;
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText(`PENGALI  x${game.multiplier}`, 176, 348);
    if (game.combo > 1) {
      ctx.fillStyle = COLORS.neonCyan;
      ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
      ctx.fillText(`KOMBO ${game.combo} — JAGA TERUS!`, 176, 376);
    }

    // Bola tersisa.
    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText('BOLA TERSISA', 176, 420);
    for (let i = 0; i < 3; i++) {
      const cx = 126 + i * 50;
      ctx.beginPath();
      ctx.arc(cx, 452, 14, 0, Math.PI * 2);
      ctx.fillStyle = i < game.ballsLeft ? '#e8ecf5' : 'rgba(120,110,150,0.35)';
      ctx.fill();
      ctx.strokeStyle = '#7c6aa8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(cx - 4, 447, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Status multiball.
    if (game.multiball) {
      ctx.fillStyle = COLORS.neonOrange;
      ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
      ctx.fillText('★ JAM RAMAI ★', 176, 520);
      ctx.fillStyle = COLORS.text;
      ctx.font = '15px "Trebuchet MS", sans-serif';
      ctx.fillText('Multiball aktif — semua bola', 176, 544);
      ctx.fillText('bernilai ganda!', 176, 564);
    } else if (game.jackpotLit) {
      ctx.fillStyle = COLORS.neonOrange;
      ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
      ctx.fillText('★ JACKPOT SIAP ★', 176, 520);
      ctx.fillStyle = COLORS.text;
      ctx.font = '15px "Trebuchet MS", sans-serif';
      ctx.fillText('Tembak target tengah!', 176, 544);
    }

    // --- Panel kanan: misi jajanan ---
    ctx.fillStyle = COLORS.neonCyan;
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText('MISI JAJANAN', 1104, 108);
    ctx.fillStyle = COLORS.muted;
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillText('Kumpulkan 5 jajanan untuk', 1104, 132);
    ctx.fillText('menyalakan JACKPOT', 1104, 152);
    SNACKS.forEach((snack, i) => {
      const y = 196 + i * 46;
      const lit = game.litSnacks.has(snack.id);
      roundRect(ctx, 972, y - 18, 264, 36, 10);
      ctx.fillStyle = lit ? snack.color : 'rgba(60, 48, 96, 0.7)';
      ctx.fill();
      ctx.strokeStyle = lit ? '#ffffff' : '#4a3a72';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = lit ? '#1a1030' : '#cfc4ea';
      ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${lit ? '✓' : '○'}  ${snack.name}`, 988, y + 6);
      ctx.textAlign = 'right';
      ctx.fillText(lit ? 'KENA!' : '', 1220, y + 6);
      ctx.textAlign = 'center';
    });

    // Petunjuk kontrol.
    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText('CARA MAIN', 1104, 448);
    ctx.fillStyle = COLORS.text;
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillText('Z / ←  flipper kiri', 1104, 474);
    ctx.fillText('/  atau  →  flipper kanan', 1104, 496);
    ctx.fillText('SPASI  tahan & lepas: luncur', 1104, 518);
    ctx.fillText('Mouse  klik flipper juga bisa', 1104, 540);
    ctx.fillText('M  musik on/off', 1104, 562);
    ctx.fillStyle = COLORS.neonAmber;
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText('Tembak ramp ORBIT untuk +500', 1104, 592);
  }

  panel(ctx, x, y, w, h) {
    roundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = COLORS.panelBg;
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ------------------------------------------------------------ meja

  drawTable(ctx, game, time) {
    ctx.save();
    ctx.translate(TABLE_X, TABLE_Y);
    // Bingkai meja: bentuk busur atas (elips) + sisi, dengan garis neon.
    ctx.beginPath();
    ctx.moveTo(10, 780);
    ctx.lineTo(10, 180);
    ctx.ellipse(280, 180, 270, 180, 0, Math.PI, 0);
    ctx.lineTo(550, 780);
    ctx.lineTo(550, 700);
    ctx.lineTo(512, 700);
    ctx.lineTo(512, 640);
    ctx.closePath();
    ctx.fillStyle = COLORS.playfield;
    ctx.fill();
    ctx.strokeStyle = COLORS.playfieldEdge;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 183, 3, 0.35)';
    ctx.lineWidth = 12;
    ctx.stroke();

    // Pola lantai pasar malam samar di dalam meja.
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = '#8f7cc9';
    ctx.lineWidth = 1;
    for (let y = 120; y < 780; y += 48) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(540, y);
      ctx.stroke();
    }
    ctx.restore();

    // Lampu-lampu kecil di sepanjang tepi meja (mengikuti busur elips).
    for (let i = 0; i < 14; i++) {
      const a = Math.PI + (i / 13) * Math.PI;
      const x = 280 + Math.cos(a) * 258;
      const y = 180 - Math.sin(a) * 168;
      const cols = [COLORS.neonAmber, COLORS.neonPink, COLORS.neonCyan];
      ctx.fillStyle = cols[i % 3];
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    this.drawRamp(ctx, game, time);
    this.drawSkillShot(ctx, game, time);
    this.drawRollovers(ctx, game);
    this.drawBumpers(ctx, game, time);
    this.drawTargets(ctx, game);
    this.drawJackpot(ctx, game, time);
    this.drawPasarLights(ctx, game, time);
    this.drawFairyDrape(ctx, game, time);
    this.drawSlingshots(ctx, game);
    this.drawPlunger(ctx, game);
    this.drawFlippers(ctx, game);
    this.drawBalls(ctx, game);
    this.drawFloaters(ctx, game);
    this.drawDrain(ctx, game);
    ctx.restore();
  }

  /** Lampu huruf P-A-S-A-R: menyala satu per satu mengikuti kombo. */
  drawPasarLights(ctx, game, time) {
    const letters = ['P', 'A', 'S', 'A', 'R'];
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText('KOMBO', 280, 492);
    letters.forEach((letter, i) => {
      const x = 195 + i * 42;
      const y = 522;
      const lit = game.combo >= i + 1;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fillStyle = lit ? COLORS.neonAmber : 'rgba(70, 58, 110, 0.8)';
      ctx.fill();
      ctx.strokeStyle = lit ? '#ffffff' : '#6d5a9e';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (lit) {
        ctx.globalAlpha = 0.3 + 0.2 * Math.sin(time * 4 + i);
        ctx.beginPath();
        ctx.arc(x, y, 20, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.neonAmber;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = lit ? '#1a1030' : '#cfc4ea';
      ctx.fillText(letter, x, y + 5);
    });
    ctx.restore();
  }

  /** Untaian lampu hias melengkung di tengah bawah meja (dekorasi, bukan target). */
  drawFairyDrape(ctx, game, time) {
    ctx.save();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = 30 + t * 500;
      const y = 575 + Math.sin(t * Math.PI) * 22;
      const cols = [COLORS.neonAmber, COLORS.neonPink, COLORS.neonCyan];
      ctx.fillStyle = cols[i % 3];
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(time * 2 + i * 0.7);
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Kanal ramp: busur bercahaya di atas meja. */
  drawRamp(ctx, game, time) {
    ctx.save();
    ctx.strokeStyle = game.rampFlash > 0 ? '#ffffff' : 'rgba(46, 196, 182, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(280, 180, 216, 140, 0, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = COLORS.neonCyan;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ORBIT BIANGALALA  +500', 432, 62);
    // Panah arah ramp.
    ctx.fillStyle = 'rgba(46,196,182,0.9)';
    ctx.beginPath();
    ctx.moveTo(120, 190);
    ctx.lineTo(104, 182);
    ctx.lineTo(104, 198);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** Target skill shot di puncak. */
  drawSkillShot(ctx, game, time) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 4);
    ctx.save();
    ctx.translate(SKILL_SHOT.x, SKILL_SHOT.y);
    ctx.fillStyle = game.skillFlash > 0 ? '#ffffff' : `rgba(255, 215, 0, ${0.5 + pulse * 0.4})`;
    ctx.beginPath();
    ctx.arc(0, 0, SKILL_SHOT.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3a2500';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SKILL', 0, -1);
    ctx.fillText('SHOT', 0, 11);
    ctx.restore();
  }

  drawRollovers(ctx, game) {
    for (const r of game.rollovers) {
      const snack = SNACKS.find((s) => s.id === r.id);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.beginPath();
      ctx.arc(0, 0, r.r, 0, Math.PI * 2);
      ctx.fillStyle = r.lit ? snack.color : 'rgba(70, 58, 110, 0.8)';
      ctx.fill();
      ctx.strokeStyle = r.lit ? '#ffffff' : '#6d5a9e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = r.lit ? '#1a1030' : '#cfc4ea';
      ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(snack.short, 0, 3);
      ctx.restore();
    }
  }

  /** Bumper lapak jajanan: tenda bergaris + nama makanan. */
  drawBumpers(ctx, game, time) {
    for (const b of game.bumpers) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const glow = b.flash > 0 ? 1 : 0.45 + 0.15 * Math.sin(time * 2 + b.x);
      // Cincin cahaya.
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 8, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = glow * 0.25;
      ctx.fill();
      ctx.globalAlpha = 1;
      // Badan lapak.
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fillStyle = '#2a1c4e';
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 4;
      ctx.stroke();
      // Tenda bergaris di atas bumper.
      ctx.beginPath();
      ctx.arc(0, 0, b.r - 6, Math.PI, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.fillStyle = '#fff7e6';
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(i * 8 - 2, -b.r + 6, 4, 8);
      }
      // Nama makanan.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, 0, 12);
      ctx.restore();
    }
  }

  drawTargets(ctx, game) {
    for (const t of game.targets) {
      const snack = SNACKS.find((s) => s.id === t.id);
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.fillStyle = t.lit ? snack.color : 'rgba(70, 58, 110, 0.85)';
      if (t.side === 'top') {
        ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
        ctx.strokeStyle = t.lit ? '#ffffff' : '#6d5a9e';
        ctx.lineWidth = 2;
        ctx.strokeRect(-t.w / 2, -t.h / 2, t.w, t.h);
      } else {
        roundRect(ctx, -t.w / 2, -t.h / 2, t.w, t.h, 4);
        ctx.fill();
        ctx.strokeStyle = t.lit ? '#ffffff' : '#6d5a9e';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = t.lit ? '#1a1030' : '#cfc4ea';
      ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      if (t.side === 'top') {
        ctx.fillText(snack.name, 0, 3);
      } else {
        ctx.save();
        ctx.rotate(t.side === 'left' ? -Math.PI / 2 : Math.PI / 2);
        ctx.fillText(snack.name, 0, 3);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  /** Target jackpot di tengah: bintang besar yang menyala saat siap. */
  drawJackpot(ctx, game, time) {
    ctx.save();
    ctx.translate(JACKPOT.x, JACKPOT.y);
    const lit = game.jackpotLit;
    const pulse = lit ? 0.7 + 0.3 * Math.sin(time * 6) : 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = lit ? '#ffd166' : '#4a3a72';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? JACKPOT.r + 6 : (JACKPOT.r + 6) * 0.45;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = lit ? '#1a1030' : '#cfc4ea';
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JACK', 0, -2);
    ctx.fillText('POT', 0, 10);
    ctx.restore();
  }

  drawSlingshots(ctx, game) {
    for (const s of SLINGSHOTS) {
      const flash = game.slingFlash[s.side];
      ctx.save();
      const baseX = s.side === 'left' ? 108 : 452;
      ctx.beginPath();
      if (s.side === 'left') {
        ctx.moveTo(baseX - 12, 668);
        ctx.lineTo(baseX + 62, 668);
        ctx.lineTo(baseX + 62, 620);
        ctx.closePath();
      } else {
        ctx.moveTo(baseX - 12, 668);
        ctx.lineTo(baseX + 62, 668);
        ctx.lineTo(baseX - 12, 620);
        ctx.closePath();
      }
      ctx.fillStyle = flash > 0 ? '#ffffff' : 'rgba(255, 93, 143, 0.55)';
      ctx.fill();
      ctx.strokeStyle = COLORS.neonPink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  /** Jalur peluncur + meter kekuatan. */
  drawPlunger(ctx, game) {
    ctx.save();
    // Pegas di bawah jalur peluncur.
    const ball = game.balls[game.balls.length - 1];
    const resting = game.state === 'ready' || game.state === 'attract';
    if (resting && ball) {
      ctx.strokeStyle = '#8f7cc9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let y = 720; y < 760; y += 8) {
        ctx.moveTo(524, y);
        ctx.lineTo(538, y + 4);
      }
      ctx.stroke();
    }
    // Meter kekuatan saat mengisi.
    if (game.plungerCharging) {
      const h = 220 * game.plungerPower;
      ctx.fillStyle = 'rgba(40, 28, 70, 0.9)';
      ctx.fillRect(520, 460, 22, 220);
      const g = ctx.createLinearGradient(0, 680, 0, 460);
      g.addColorStop(0, '#2ec4b6');
      g.addColorStop(0.6, '#ffb703');
      g.addColorStop(1, '#ff5d8f');
      ctx.fillStyle = g;
      ctx.fillRect(522, 680 - h, 18, h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(520, 460, 22, 220);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('POWER', 531, 448);
    }
    ctx.restore();
  }

  drawFlippers(ctx, game) {
    for (const f of [game.flipperL, game.flipperR]) {
      const tip = f.tip();
      ctx.save();
      ctx.strokeStyle = f.active ? '#ffe9a8' : '#ffb703';
      ctx.lineCap = 'round';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(f.px, f.py);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(f.px, f.py - 3);
      ctx.lineTo(tip.x, tip.y - 3);
      ctx.stroke();
      // Poros flipper.
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath();
      ctx.arc(f.px, f.py, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawBalls(ctx, game) {
    for (const ball of game.balls) {
      if (!ball.alive) continue;
      // Jejak gerak.
      ctx.save();
      for (let i = 0; i < ball.trail.length; i++) {
        const p = ball.trail[i];
        ctx.globalAlpha = (i / ball.trail.length) * 0.25;
        ctx.fillStyle = '#e8ecf5';
        ctx.beginPath();
        ctx.arc(p.x, p.y, ball.r * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Bola krom.
      const g = ctx.createRadialGradient(ball.x - 3, ball.y - 4, 1, ball.x, ball.y, ball.r + 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, '#dfe6f2');
      g.addColorStop(1, '#5a6b8c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2c3550';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawFloaters(ctx, game) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const f of game.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
      ctx.fillText(f.text, f.x, f.y - (1 - f.life) * 30);
      if (f.label) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
        ctx.fillText(f.label, f.x, f.y - (1 - f.life) * 30 - 16);
      }
    }
    ctx.restore();
  }

  drawDrain(ctx, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 93, 143, 0.8)';
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▼  DRAIN  ▼', 280, 772);
    ctx.restore();
  }

  // ------------------------------------------------------------ overlay

  drawMessage(ctx, game) {
    if (game.messageTimer <= 0 || !game.message) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.messageTimer);
    // Banner di tengah meja.
    roundRect(ctx, TABLE_X - 10, 330, TABLE_W + 20, 52, 14);
    ctx.fillStyle = 'rgba(20, 12, 44, 0.92)';
    ctx.fill();
    ctx.strokeStyle = COLORS.neonAmber;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, TABLE_X + TABLE_W / 2, 363);
    ctx.restore();
  }

  drawAttract(ctx, game, time) {
    ctx.save();
    // Judul besar di atas meja (meja di belakangnya diredupkan).
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(13, 11, 38, 0.8)';
    ctx.fillRect(TABLE_X, TABLE_Y, TABLE_W, 300);
    ctx.fillStyle = COLORS.neonAmber;
    ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
    ctx.shadowColor = COLORS.neonPink;
    ctx.shadowBlur = 24;
    ctx.fillText('PASAR', TABLE_X + TABLE_W / 2, 150);
    ctx.fillText('MALAM', TABLE_X + TABLE_W / 2, 215);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.neonPink;
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.fillText('★ PINBALL ★', TABLE_X + TABLE_W / 2, 262);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    const blink = 0.6 + 0.4 * Math.sin(time * 3);
    ctx.globalAlpha = blink;
    ctx.fillText('TEKAN SPASI UNTUK MAIN', TABLE_X + TABLE_W / 2, 300);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawGameOver(ctx, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(13, 11, 38, 0.72)';
    ctx.fillRect(TABLE_X, TABLE_Y, TABLE_W, TABLE_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.neonPink;
    ctx.font = 'bold 52px "Trebuchet MS", sans-serif';
    ctx.fillText('GAME OVER', TABLE_X + TABLE_W / 2, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillText(`SKOR AKHIR: ${game.score}`, TABLE_X + TABLE_W / 2, 380);
    ctx.fillStyle = COLORS.neonAmber;
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.fillText('TEKAN SPASI UNTUK MAIN LAGI', TABLE_X + TABLE_W / 2, 430);
    ctx.restore();
  }
}
