// table.js — geometri meja Pasar Malam Pinball.
// Ruang meja: 560 x 780, titik (0,0) di kiri atas. Semua dinding adalah segmen garis
// (lihat physics.js Wall), bumper adalah lapak jajanan, dan ramp adalah kanal melengkung
// di sepanjang busur atas meja. Angka-angka di sini menentukan bagaimana meja dimainkan.

import { Wall, Bumper } from './physics.js';

export const TABLE_W = 560;
export const TABLE_H = 780;

/** Lima jajanan yang harus dikumpulkan untuk menyalakan jackpot. */
export const SNACKS = [
  { id: 'sate', name: 'SATE', short: 'SATE', color: '#ff9f1c' },
  { id: 'bakso', name: 'BAKSO', short: 'BAKSO', color: '#ff5d8f' },
  { id: 'martabak', name: 'MARTABAK', short: 'MARTABAK', color: '#ffd166' },
  { id: 'esteh', name: 'ES TEH', short: 'ES', color: '#2ec4b6' },
  { id: 'jagung', name: 'JAGUNG', short: 'JG', color: '#e07a5f' },
];

/** Tembok pembatas jalur peluncur (kanan) dan area bermain. */
const LANE_X = 512;

/** Membangun semua dinding meja. Urutan: busur atas, sisi, jalur peluncur, pemandu bawah. */
export function buildWalls() {
  const walls = [];
  const add = (x1, y1, x2, y2, bounce = 0.35, oneWay = false) => {
    walls.push(new Wall(x1, y1, x2, y2, bounce, oneWay));
  };

  // Busur atas meja: setengah elips dari kiri ke kanan, dibuat dari segmen-segmen.
  // Puncaknya tepat di y=0 supaya bola yang meluncur tetap terlihat di layar.
  // Restitusi rendah (0.12) supaya bola MELUNCUR mengikuti busur, bukan memantul.
  const cx = 280;
  const cy = 180;
  const rx = 270;
  const ry = 180;
  const arcSteps = 26;
  let prevX = 10;
  let prevY = 180;
  for (let i = 1; i <= arcSteps; i++) {
    const a = Math.PI - (i / arcSteps) * Math.PI; // dari kiri (180°) ke kanan (0°)
    const x = cx + Math.cos(a) * rx;
    const y = cy - Math.sin(a) * ry;
    add(prevX, prevY, x, y, 0.12);
    prevX = x;
    prevY = y;
  }

  // Sisi kiri dan kanan area bermain.
  add(10, 180, 10, 560, 0.35);
  add(LANE_X, 180, LANE_X, 640, 0.35); // pembatas kiri jalur peluncur

  // Dinding luar jalur peluncur (kanan) — bola meluncur ke atas lewat sini.
  add(550, 180, 550, 700, 0.4);

  // Pemandu miring kiri/kanan di atas flipper (inlane & outlane).
  // Kiri: outlane luar, inlane dalam.
  add(10, 560, 96, 640, 0.3);
  add(96, 640, 150, 668, 0.3);
  // Kanan (area bermain, sebelum jalur peluncur).
  add(LANE_X, 560, 430, 640, 0.3);
  add(430, 640, 380, 668, 0.3);

  // Pemandu miring di bawah bumper, mengarahkan bola ke tengah.
  add(120, 300, 210, 340, 0.3);
  add(440, 300, 350, 340, 0.3);

  // Dasar jalur peluncur: bola yang gagal meluncur beristirahat di sini dan
  // bisa diluncurkan ulang (bukan drain — drain hanya di antara flipper).
  add(512, 700, 550, 700, 0.2);

  return walls;
}

/** Bumper lapak jajanan: tiga lapak bundar di tengah atas meja. */
export function buildBumpers() {
  return [
    new Bumper(215, 175, 27, 'SATE', '#ff9f1c'),
    new Bumper(345, 175, 27, 'BAKSO', '#ff5d8f'),
    new Bumper(280, 250, 27, 'MARTABAK', '#ffd166'),
  ];
}

/**
 * Target berdiri (stand-up target): persegi kecil yang menyala saat kena bola.
 * Lima target jajanan: tiga di dinding kiri/kanan tengah, dua di jalur atas.
 */
export function buildTargets() {
  return [
    { id: 'sate', x: 44, y: 400, w: 12, h: 44, lit: false, flash: 0, side: 'left' },
    { id: 'bakso', x: 44, y: 460, w: 12, h: 44, lit: false, flash: 0, side: 'left' },
    { id: 'martabak', x: 500, y: 400, w: 12, h: 44, lit: false, flash: 0, side: 'right' },
    { id: 'esteh', x: 500, y: 460, w: 12, h: 44, lit: false, flash: 0, side: 'right' },
    { id: 'jagung', x: 262, y: 96, w: 58, h: 12, lit: false, flash: 0, side: 'top' },
  ];
}

/** Jalur rollover di atas: dua lampu yang menyala saat bola lewat. */
export function buildRollovers() {
  return [
    { id: 'esteh', x: 150, y: 130, r: 13, lit: false, flash: 0 },
    { id: 'jagung', x: 410, y: 130, r: 13, lit: false, flash: 0 },
  ];
}

/**
 * Orbit "Bianglala": bukan kanal berdinding, melainkan jalur busur atas meja itu
 * sendiri. Bola yang meluncur cukup kencang mengikuti busur dari kanan ke kiri
 * dan turun di sisi kiri — satu putaran penuh bernilai +500 (lihat game.js).
 * Garis orbit digambar di render.js sebagai panduan visual.
 * Zona skill shot: lingkaran kecil tepat di puncak busur, di jalur bola.
 */
export const ORBIT = {
  topBand: 130, // bola di atas garis ini sedang berada di jalur orbit
  exitX: 150, // bola yang sampai ke kiri garis ini sudah menyelesaikan orbit
  exitTop: 150,
  exitBottom: 260,
};

/** Target skill shot di puncak meja: kena saat peluncuran yang pas. */
export const SKILL_SHOT = { x: 280, y: 18, r: 16 };

/** Target jackpot di tengah meja, menyala saat semua jajanan terkumpul. */
export const JACKPOT = { x: 280, y: 420, r: 24 };

/** Posisi slingshot (segitiga di atas flipper) — digambar dan dicek di game.js. */
export const SLINGSHOTS = [
  { x: 120, y: 620, side: 'left' },
  { x: 440, y: 620, side: 'right' },
];

/** Posisi istirahat bola sebelum diluncurkan (di jalur peluncur). */
export const PLUNGER_REST = { x: 531, y: 690 };

/** Garis drain: bola yang lewat y ini hilang. */
export const DRAIN_Y = 762;

/** Posisi poros flipper. */
export const FLIPPER_LEFT = { x: 196, y: 700 };
export const FLIPPER_RIGHT = { x: 364, y: 700 };
