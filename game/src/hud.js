// The run's readouts and its screens: crystal shards, the isle's remaining integrity and the wait
// until the next slice in the corner, and the one overlay that holds the title, the win and the
// loss. main.js owns the run; this module only paints what it is told and reports a click.

import { RUN } from './config.js';

/**
 * Paint the shard counter, the integrity bar and the next-shed readout, and show the title and end
 * screens. `onAction(kind)` is called with the screen's kind when its button or backdrop is clicked.
 */
export function createHud(onAction) {
  const ui = document.getElementById('ui');
  const shardCount = document.getElementById('shard-count');
  const shardGoal = document.getElementById('shard-goal');
  const integrityValue = document.getElementById('integrity-value');
  const integrityBar = document.getElementById('integrity-bar');
  const nextValue = document.getElementById('next-value');

  const screen = document.getElementById('screen');
  const eyebrow = document.getElementById('screen-eyebrow');
  const heading = document.getElementById('screen-title');
  const line = document.getElementById('screen-line');
  const detail = document.getElementById('screen-detail');
  const action = document.getElementById('screen-action');

  let kind = 'title';

  if (shardGoal) shardGoal.textContent = String(RUN.shardGoal);
  screen.addEventListener('click', () => onAction(kind));

  /** The crystal counter, grown and numbered. */
  function setShards(count) {
    if (shardCount) shardCount.textContent = String(count);
    const done = count >= RUN.shardGoal;
    if (shardCount) shardCount.classList.toggle('done', done);
  }

  /** The isle's integrity: a number and a bar that empties as the crumble takes the stone. */
  function setIntegrity(percent) {
    const safe = Math.max(0, Math.min(100, Math.round(percent)));
    if (integrityValue) integrityValue.textContent = `${safe}%`;
    if (integrityBar) {
      integrityBar.style.width = `${safe}%`;
      integrityBar.classList.toggle('low', safe <= 30);
    }
  }

  /** Seconds to the next crumble slice, reddened while the rim is shaking. */
  function setNext(seconds, warning = false) {
    if (!nextValue) return;
    nextValue.textContent = `${seconds.toFixed(1)}s`;
    nextValue.classList.toggle('warn', warning);
  }

  /** Show a screen and remember which one it is, so a click reports the right action. */
  function show(nextKind, texts) {
    kind = nextKind;
    screen.dataset.screen = nextKind;
    screen.hidden = false;
    ui.classList.toggle('title-state', nextKind === 'title');
    eyebrow.textContent = texts.eyebrow;
    heading.textContent = texts.heading;
    line.textContent = texts.line;
    detail.textContent = texts.detail;
    action.textContent = texts.action;
  }

  function hide() {
    screen.hidden = true;
    ui.classList.remove('title-state');
  }

  function showTitle(seed) {
    show('title', {
      eyebrow: 'A SKY ISLE IN ITS LAST MINUTE',
      heading: 'FALLAWAY ISLE',
      line: 'Crystal sleeps in the stone, and the isle is letting go of its rim.',
      detail: `Gather ${RUN.shardGoal} crystal shards before the crumble eats the ground under you. The rim shivers red before it falls.`,
      action: 'CLICK TO PLAY',
    });
    const seedLabel = document.getElementById('seed-label');
    if (seedLabel) seedLabel.textContent = String(seed);
  }

  function showEnd(endKind, texts) {
    show(endKind, texts);
  }

  return { setShards, setIntegrity, setNext, showTitle, showEnd, hide };
}
