// The hotbar: turf, dirt, stone, timber and crystal slots, each showing the block's side texture
// from the atlas and how many of that block are carried. Selection is the number keys or the wheel;
// mining adds to a count, placing spends it, and a fresh round refills the starter pack. The DOM is
// painted once and only the counts and the selected slot change.

import { ATLAS_TILE_PIXELS, BLOCKS, HOTBAR, START_COUNTS } from './config.js';

/** Draw one 16x16 atlas tile into a slot's icon canvas, scaled up by CSS with crisp pixels. */
function paintIcon(canvas, atlas, tile) {
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(
    atlas,
    tile * ATLAS_TILE_PIXELS, 0, ATLAS_TILE_PIXELS, ATLAS_TILE_PIXELS,
    0, 0, canvas.width, canvas.height,
  );
}

/** Build the hotbar UI over the game's inventory of five block kinds. */
export function createHotbar(atlas) {
  const root = document.getElementById('hotbar');
  const label = document.getElementById('held');
  const counts = new Map(HOTBAR.map((id) => [id, START_COUNTS[id] ?? 0]));
  const slots = [];
  let selected = 0;

  for (let index = 0; index < HOTBAR.length; index += 1) {
    const id = HOTBAR[index];
    const block = BLOCKS[id];
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.title = block.name;

    const icon = document.createElement('canvas');
    icon.width = ATLAS_TILE_PIXELS;
    icon.height = ATLAS_TILE_PIXELS;
    icon.className = 'icon';
    paintIcon(icon, atlas, block.side);

    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = String(index + 1);

    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = '0';

    slot.append(icon, key, count);
    root.append(slot);
    slots.push({ id, slot, count });
  }

  function refresh() {
    for (let index = 0; index < slots.length; index += 1) {
      const entry = slots[index];
      const amount = counts.get(entry.id) ?? 0;
      entry.count.textContent = String(amount);
      entry.slot.classList.toggle('empty', amount === 0);
      entry.slot.classList.toggle('selected', index === selected);
    }
    label.textContent = BLOCKS[HOTBAR[selected]].name;
  }

  function select(index) {
    selected = (index + HOTBAR.length) % HOTBAR.length;
    refresh();
  }

  refresh();

  return {
    /** Back to the starter pack and the first slot, for a fresh round. */
    reset() {
      for (const id of HOTBAR) counts.set(id, START_COUNTS[id] ?? 0);
      selected = 0;
      refresh();
    },
    /** Step the selection by one slot, wrapping around. */
    step(direction) {
      select(selected + direction);
    },
    select,
    selectedId: () => HOTBAR[selected],
    selectedIndex: () => selected,
    /** Mining: bank one of a block kind. */
    add(id) {
      if (!counts.has(id)) return;
      counts.set(id, (counts.get(id) ?? 0) + 1);
      refresh();
    },
    /** Placing: spend one of a block kind, or report that none is carried. */
    take(id) {
      const amount = counts.get(id) ?? 0;
      if (amount <= 0) return false;
      counts.set(id, amount - 1);
      refresh();
      return true;
    },
    counts,
  };
}
