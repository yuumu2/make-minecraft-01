// The hotbar: five block types, chosen with 1-5 or the wheel, with live counts. Mining a block
// adds to the matching slot; placing spends one.
import { BLOCK_TYPES } from './config.js';

export class Hotbar {
  constructor(element) {
    this.el = element;
    this.selected = 0;
    this.counts = Object.fromEntries(BLOCK_TYPES.map((t) => [t.key, 0]));
    this.el.addEventListener('mousedown', (event) => {
      const slot = event.target.closest('[data-slot]');
      if (slot) this.selected = Number(slot.dataset.slot);
    });
    this.render();
  }

  get type() {
    return BLOCK_TYPES[this.selected];
  }

  setCounts(counts) {
    this.counts = counts;
    this.render();
  }

  add(key, amount = 1) {
    this.counts[key] = (this.counts[key] ?? 0) + amount;
    this.render();
  }

  spend(key) {
    if ((this.counts[key] ?? 0) <= 0) return false;
    this.counts[key] -= 1;
    this.render();
    return true;
  }

  select(index) {
    this.selected = ((index % BLOCK_TYPES.length) + BLOCK_TYPES.length) % BLOCK_TYPES.length;
    this.render();
  }

  cycle(dir) {
    this.select(this.selected + dir);
  }

  render() {
    this.el.innerHTML = BLOCK_TYPES.map((type, i) => {
      const count = this.counts[type.key] ?? 0;
      return `<div class="slot${i === this.selected ? ' sel' : ''}${count === 0 ? ' empty' : ''}" data-slot="${i}">
        <span class="key">${i + 1}</span>
        <span class="swatch" style="background:${type.swatch}"></span>
        <span class="name">${type.name}</span>
        <span class="count">${count}</span>
      </div>`;
    }).join('');
  }
}
