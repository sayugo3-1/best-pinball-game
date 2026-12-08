// main.js — titik masuk Pasar Malam Pinball.
// Membuat canvas, game, renderer, suara dan input; menjalankan loop 60 fps.
// Parameter URL:
//   ?shot=1  — keadaan "sedang main" untuk screenshot: permainan langsung berjalan,
//              bola di meja, skor dan lampu sudah menyala (tetap render kode game
//              yang sama, bukan gambar editan).
//   ?demo=1  — mode demo auto-play (dipakai layar judul).

import { PinballGame, STATES } from './game.js';
import { Ball } from './physics.js';
import { Renderer, CANVAS_W, CANVAS_H } from './render.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const demoMode = params.get('demo') === '1';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const sound = new SoundBank();
const game = new PinballGame(sound);
const renderer = new Renderer(canvas);
const input = new Input(game, canvas, sound);
// Pegangan untuk pengujian otomatis (tidak dipakai permainan itu sendiri).
window.__pinball = game;

/** Keadaan permainan yang siap difoto: skor besar, misi hampir selesai, bola di meja. */
function stageScreenshotShot(kind) {
  game.startGame();
  game.demo = true; // AI menjaga bola tetap hidup selama pemotretan
  game.stagedShot = true; // jangan timpa banner pementasan dengan pesan demo
  game.state = STATES.PLAYING;
  game.score = kind === '1' ? 12850 : kind === '2' ? 34200 : 52100;
  game.displayScore = game.score;
  game.highScore = 52100;
  game.combo = 6;
  game.multiplier = 3;
  // Nyalakan sebagian / semua jajanan supaya panel misi terlihat hidup.
  const snacks = ['sate', 'bakso', 'martabak', 'esteh', 'jagung'];
  const litCount = kind === '1' ? 3 : kind === '2' ? 5 : 4;
  for (let i = 0; i < litCount; i++) {
    game.litSnacks.add(snacks[i]);
    const t = game.targets.find((tt) => tt.id === snacks[i]);
    if (t) t.lit = true;
    const r = game.rollovers.find((rr) => rr.id === snacks[i]);
    if (r) r.lit = true;
  }
  if (kind === '2') {
    game.jackpotLit = true;
  }
  if (kind === '3') {
    game.multiball = true;
    const extra = new Ball(200, 260);
    extra.vx = 180;
    extra.vy = 120;
    game.balls.push(extra);
  }
  // Bola utama di tengah meja, sedang meluncur ke bawah ke arah flipper.
  const ball = game.balls[0];
  if (ball) {
    ball.x = kind === '3' ? 320 : 250;
    ball.y = kind === '3' ? 300 : 380;
    ball.vx = kind === '1' ? 260 : -180;
    ball.vy = 220;
  }
  game.showMessage(
    kind === '2' ? 'JACKPOT SIAP! TEMBAK TARGET TENGAH!' : kind === '3' ? 'JAM RAMAI — MULTIBALL!' : 'ORBIT BIANGALALA! +500',
    999,
  );
}

if (shotMode) {
  stageScreenshotShot(shotMode);
} else if (demoMode) {
  game.demo = true;
}

// Loop utama: langkah fisika tetap 1/60 detik, diakumulasi dari waktu nyata supaya
// permainan berjalan secepat waktu nyata walau frame render melambat (mis. di
// headless). Maksimal 4 langkah per frame; sisanya dibuang agar tidak menumpuk.
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let steps = 0;
  while (acc >= 1 / 60 && steps < 4) {
    game.update(1 / 60);
    acc -= 1 / 60;
    steps++;
  }
  if (steps === 4) acc = 0;
  renderer.draw(game, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Teks status kecil di bawah canvas (bukan bagian permainan).
const statusEl = document.getElementById('status');
if (statusEl) {
  statusEl.textContent = 'Pasar Malam Pinball — Z / ← flipper kiri · / / → flipper kanan · Spasi luncurkan bola · M musik';
}
