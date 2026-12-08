// input.js — keyboard dan mouse untuk Pasar Malam Pinball.
// Z / panah kiri = flipper kiri, / (slash) / panah kanan = flipper kanan,
// Spasi = tahan untuk mengisi peluncur, lepas untuk meluncurkan.
// Mouse: klik di separuh kiri/kanan meja = flipper; klik-tahan di jalur peluncur = isi.

export class Input {
  constructor(game, canvas, sound) {
    this.game = game;
    this.canvas = canvas;
    this.sound = sound;
    this.leftDown = false;
    this.rightDown = false;
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onMouseDown = this.onMouseDown.bind(this);
    this.onMouseUp = this.onMouseUp.bind(this);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  /** Posisi mouse dalam koordinat canvas (canvas diskalakan CSS). */
  canvasPos(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  onKeyDown(event) {
    if (event.repeat) return;
    this.sound.unlock();
    const k = event.key;
    if (k === 'z' || k === 'Z' || k === 'ArrowLeft') {
      this.leftDown = true;
      this.game.pressLeftFlipper();
      event.preventDefault();
    } else if (k === '/' || k === 'ArrowRight') {
      this.rightDown = true;
      this.game.pressRightFlipper();
      event.preventDefault();
    } else if (k === ' ') {
      this.game.pressPlunger();
      event.preventDefault();
    } else if (k === 'm' || k === 'M') {
      const on = this.sound.toggleMusic();
      this.game.showMessage(on ? 'MUSIK: NYALA' : 'MUSIK: MATI', 1.2);
    } else if (k === 'ArrowUp') {
      this.game.nudge(0, -260);
      event.preventDefault();
    }
  }

  onKeyUp(event) {
    const k = event.key;
    if (k === 'z' || k === 'Z' || k === 'ArrowLeft') {
      this.leftDown = false;
      this.game.releaseLeftFlipper();
    } else if (k === '/' || k === 'ArrowRight') {
      this.rightDown = false;
      this.game.releaseRightFlipper();
    } else if (k === ' ') {
      this.game.releasePlunger();
    }
  }

  onMouseDown(event) {
    this.sound.unlock();
    const p = this.canvasPos(event);
    // Klik di jalur peluncur (kanan meja) = isi peluncur.
    const tableX = 360;
    const laneX = tableX + 512;
    if (p.x > laneX && p.y > 460) {
      this.game.pressPlunger();
      return;
    }
    // Klik separuh kiri/kanan meja = flipper.
    if (p.x < tableX + 280) {
      this.leftDown = true;
      this.game.pressLeftFlipper();
    } else {
      this.rightDown = true;
      this.game.pressRightFlipper();
    }
  }

  onMouseUp(event) {
    if (this.leftDown) {
      this.leftDown = false;
      this.game.releaseLeftFlipper();
    }
    if (this.rightDown) {
      this.rightDown = false;
      this.game.releaseRightFlipper();
    }
    this.game.releasePlunger();
  }
}
