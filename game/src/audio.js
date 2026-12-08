// audio.js — semua bunyi Pasar Malam Pinball disintesis langsung dari WebAudio.
// Tidak ada file suara: setiap efek adalah osilator + noise yang dibentuk di kode.
// Musik latar: petikan pentatonik pelan ala gamelan, dijadwalkan dari sebuah pola nada.

/** Nada pentatonik (slendro-ish) untuk musik latar dan fanfare. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const BASE_FREQ = 220; // A3

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicOn = true;
    this.musicTimer = null;
    this.musicStep = 0;
    this.unlocked = false;
  }

  /** Buat AudioContext setelah interaksi pertama pengguna (aturan autoplay browser). */
  unlock() {
    if (this.unlocked) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);
      this.unlocked = true;
      if (this.musicOn) this.startMusic();
    } catch (e) {
      this.unlocked = false;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (!this.ctx) return;
    if (this.musicOn) this.startMusic();
    else this.stopMusic();
    return this.musicOn;
  }

  /** Satu nada osilator dengan envelope naik-turun cepat. */
  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Ledakan noise pendek (untuk benturan dan whoosh). */
  noise(dur, vol, filterFreq, when = 0, sweepTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    filter.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  /** Flipper: klik tajam yang menghentak. */
  flipper() {
    this.noise(0.06, 0.5, 1800);
    this.tone(180, 0.07, 'square', 0.18, 0, 90);
  }

  /** Bumper lapak: dentang rendah + bunyi "thock". */
  bumper() {
    this.tone(220, 0.12, 'sine', 0.5, 0, 110);
    this.noise(0.05, 0.35, 900);
    this.tone(660, 0.09, 'triangle', 0.22);
  }

  /** Target jajanan menyala: ding pentatonik naik. */
  target(litCount) {
    const f = BASE_FREQ * Math.pow(2, SCALE[Math.min(litCount, 10)] / 12);
    this.tone(f, 0.18, 'triangle', 0.4);
    this.tone(f * 2, 0.12, 'sine', 0.18, 0.02);
  }

  /** Rollover: pling lembut. */
  rollover() {
    this.tone(880, 0.1, 'sine', 0.25);
    this.tone(1320, 0.08, 'sine', 0.12, 0.03);
  }

  /** Ramp loop: whoosh naik. */
  ramp() {
    this.noise(0.35, 0.4, 400, 0, 3200);
    this.tone(330, 0.3, 'sine', 0.2, 0, 990);
  }

  /** Skill shot: arpeggio cepat. */
  skillShot() {
    [0, 4, 7, 12].forEach((s, i) => {
      this.tone(BASE_FREQ * Math.pow(2, s / 12), 0.14, 'triangle', 0.35, i * 0.06);
    });
  }

  /** Jackpot: fanfare pendek. */
  jackpot() {
    const seq = [0, 4, 7, 12, 16, 19, 24];
    seq.forEach((s, i) => {
      this.tone(BASE_FREQ * Math.pow(2, s / 12), 0.22, 'square', 0.16, i * 0.07);
      this.tone(BASE_FREQ * 2 * Math.pow(2, s / 12), 0.18, 'triangle', 0.2, i * 0.07);
    });
    this.noise(0.5, 0.25, 2400, 0.1, 4800);
  }

  /** Multiball dimulai: gong + riuh. */
  multiball() {
    this.tone(98, 0.9, 'sine', 0.5, 0, 49);
    this.tone(147, 0.7, 'triangle', 0.3, 0.05);
    this.noise(0.6, 0.3, 1200, 0, 3600);
  }

  /** Bola hilang: nada turun yang muram. */
  drain() {
    this.tone(392, 0.25, 'triangle', 0.3, 0, 196);
    this.tone(311, 0.35, 'triangle', 0.3, 0.18, 155);
  }

  /** Peluncur dilepas: bunyi pegas. */
  launch(power) {
    this.tone(120 + power * 300, 0.18, 'sawtooth', 0.2, 0, 480 + power * 500);
    this.noise(0.12, 0.25, 800, 0, 2400);
  }

  /** Slingshot: ketukan cepat. */
  sling() {
    this.noise(0.05, 0.4, 1400);
    this.tone(150, 0.06, 'square', 0.2, 0, 80);
  }

  /** Musik latar: pola petikan pentatonik yang berulang pelan. */
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const pattern = [0, 2, 4, 7, 9, 7, 4, 2, 0, -3, 0, 4, 7, 12, 9, 7];
    this.musicStep = 0;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.muted || !this.musicOn) return;
      const step = pattern[this.musicStep % pattern.length];
      const f = BASE_FREQ * Math.pow(2, step / 12);
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.5, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t0);
      osc.stop(t0 + 1);
      // Denting oktaf di langkah genap, seperti bonang.
      if (this.musicStep % 4 === 2) {
        const osc2 = this.ctx.createOscillator();
        const g2 = this.ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(f * 2, t0);
        g2.gain.setValueAtTime(0, t0);
        g2.gain.linearRampToValueAtTime(0.22, t0 + 0.01);
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
        osc2.connect(g2);
        g2.connect(this.musicGain);
        osc2.start(t0);
        osc2.stop(t0 + 0.7);
      }
      this.musicStep++;
    }, 340);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
