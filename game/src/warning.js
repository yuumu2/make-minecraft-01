// The two-second warning: a pulsing red vignette, the HUD countdown turning hot, and a pair of
// alarm blips so the player feels the rim go before it does.

export class Warning {
  constructor(audio, vignette) {
    this.audio = audio;
    this.vignette = vignette;
    this.active = false;
    this.time = 0;
    this.tickedAt = 0;
  }

  begin() {
    if (this.active) return;
    this.active = true;
    this.time = 0;
    this.tickedAt = 99;
    this.audio.warning();
  }

  update(dt, remaining) {
    this.time += dt;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 16);
    this.vignette.style.opacity = String(this.active ? 0.4 + pulse * 0.55 : 0);
    if (!this.active) return;
    // one last sharp tick as the rim gives way
    if (remaining <= 0.55 && this.tickedAt > 0.55) {
      this.tickedAt = remaining;
      this.audio.tick();
    }
  }

  end() {
    this.active = false;
    this.vignette.style.opacity = '0';
  }
}
