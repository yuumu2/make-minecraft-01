// HUD readouts (shards, integrity, shed countdown) and the full-screen screens: title, pause,
// win and lose. The overlay buttons report their data-action through `onAction`.

const number = (n) => String(Math.max(0, Math.ceil(n))).padStart(2, '0');

export class HUD {
  constructor() {
    this.root = document.getElementById('hud');
    this.shardCount = document.getElementById('shardCount');
    this.integrity = document.getElementById('integrity');
    this.integrityFill = document.getElementById('integrityFill');
    this.integrityText = document.getElementById('integrityText');
    this.countdown = document.getElementById('countdown');
    this.countdownText = document.getElementById('countdownText');
    this.overlay = document.getElementById('overlay');
    this.crosshair = document.getElementById('crosshair');
    this.hotbar = document.getElementById('hotbar');
    this.shards = -1;
    this.integrityValue = -1;
    this.countdownValue = '';
    this.overlayVisible = true;
    this.onAction = null;

    this.overlay.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      event.stopPropagation();
      this.onAction?.(button.dataset.action);
    });
  }

  setGameVisible(visible) {
    this.root.classList.toggle('hidden', !visible);
    this.crosshair.classList.toggle('hidden', !visible);
    this.hotbar.classList.toggle('hidden', !visible);
  }

  setShards(n, total) {
    if (n === this.shards) return;
    this.shards = n;
    this.shardCount.textContent = `${n}`;
    this.shardCount.nextElementSibling.textContent = ` / ${total}`;
  }

  setIntegrity(fraction) {
    const pct = Math.round(Math.max(0, fraction) * 100);
    if (pct === this.integrityValue) return;
    this.integrityValue = pct;
    this.integrityFill.style.width = `${pct}%`;
    this.integrityText.textContent = `${pct}%`;
    this.integrity.classList.toggle('low', pct < 35);
  }

  setCountdown(seconds, imminent) {
    const text = `0:${number(seconds)}`;
    if (text !== this.countdownValue) {
      this.countdownValue = text;
      this.countdownText.textContent = text;
    }
    this.countdown.classList.toggle('soon', imminent);
  }

  showOverlay(html, { gameVisible = false } = {}) {
    this.overlay.innerHTML = html;
    this.overlay.classList.remove('hidden');
    this.overlayVisible = true;
    this.setGameVisible(gameVisible);
  }

  hideOverlay() {
    this.overlay.classList.add('hidden');
    this.overlay.innerHTML = '';
    this.overlayVisible = false;
    this.setGameVisible(true);
  }

  showTitle() {
    this.showOverlay(`
      <div class="screen title">
        <p class="eyebrow">A voxel sky isle adrift at dusk</p>
        <h1>FALLAWAY<br><span>ISLE</span></h1>
        <p class="tagline">The ground is leaving. Gather ten crystal shards before it does.</p>
        <div class="controls">
          <span><b>WASD</b> walk</span><span><b>Space</b> jump</span>
          <span><b>Shift</b> sprint</span><span><b>Mouse</b> look</span>
          <span><b>LMB</b> mine</span><span><b>RMB</b> place</span>
          <span><b>1-5</b> blocks</span><span><b>Wheel</b> cycle</span>
        </div>
        <button class="cta" data-action="play">Click to play</button>
        <p class="foot">Build outward to survive &middot; Seed 7</p>
      </div>`);
  }

  showPause() {
    this.showOverlay(`
      <div class="screen">
        <p class="eyebrow">The isle waits</p>
        <h1 style="font-size:clamp(42px,6vw,74px)">PAUSED</h1>
        <p class="tagline">Click to take back the mouse and keep going.</p>
        <button data-action="resume">Resume</button>
      </div>`, { gameVisible: true });
  }

  showWin({ sheds, seconds }) {
    this.showOverlay(`
      <div class="screen win">
        <p class="eyebrow">All ten shards gathered</p>
        <h1 class="gold">ISLE SAVED</h1>
        <p class="stats"><b>${sheds}</b> sheds survived &middot; <b>${seconds}s</b> aloft</p>
        <button data-action="play">Play again</button>
        <p class="foot">The sky keeps the isle a little longer</p>
      </div>`);
  }

  showLose({ shards, sheds, cause, seconds }) {
    this.showOverlay(`
      <div class="screen lose">
        <p class="eyebrow">${cause}</p>
        <h1 class="red">THE ISLE FELL</h1>
        <p class="stats"><span class="gone">${shards} / 10 shards</span> &middot; <b>${sheds}</b> sheds survived &middot; <b>${seconds}s</b></p>
        <button data-action="play">Try again</button>
        <p class="foot">Seed 7 — the isle is always the same, until it isn't</p>
      </div>`, { gameVisible: false });
  }
}
