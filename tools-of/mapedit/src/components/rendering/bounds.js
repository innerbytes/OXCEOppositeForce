import { projectTile } from './projection.js';
import { getTileSelectorBounds } from './selector.js';

export function getVisibleMapBounds({
  map,
  assets,
  activeLevel,
  selection,
  showNodes = true,
}) {
  const bounds = {
    left: -(map.height - 1) * 16,
    right: (map.width - 1) * 16 + 32,
    top: 24 - activeLevel * 24,
    bottom: (map.width + map.height - 2) * 8 + 40 - activeLevel * 24,
  };
  const cached = new Map();
  for (let z = 0; z <= activeLevel; z++) {
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const point = projectTile(x, y, z);
        if (
          showNodes &&
          z === activeLevel &&
          map.nodeTiles?.[`${x},${y},${z}`]
        ) {
          includeSelector(point);
        }

        const offset = ((z * map.height + y) * map.width + x) * 4;
        for (const reference of map.tiles.subarray(offset, offset + 4)) {
          if (!reference) {
            continue;
          }

          const part = map.parts[reference];
          const frames = part.ufoDoor ? [part.frames[0]] : part.frames;
          for (const frame of new Set(frames)) {
            include(
              assets.terrainSets[part.setIndex].sprites[frame],
              point.x,
              point.y - part.yOffset,
            );
          }
        }
      }
    }
  }

  if (selection) {
    includeSelector(projectTile(selection.x, selection.y, selection.z));
  }

  return bounds;

  function includeSelector(point) {
    const selector = getTileSelectorBounds(point);
    bounds.left = Math.min(bounds.left, selector.left);
    bounds.right = Math.max(bounds.right, selector.right);
    bounds.top = Math.min(bounds.top, selector.top);
    bounds.bottom = Math.max(bounds.bottom, selector.bottom);
  }

  function include(pixels, x, y) {
    if (!pixels) {
      return;
    }

    if (!cached.has(pixels)) {
      cached.set(pixels, getSpriteBounds(pixels));
    }

    const sprite = cached.get(pixels);
    if (!sprite) {
      return;
    }

    bounds.left = Math.min(bounds.left, x + sprite.left);
    bounds.right = Math.max(bounds.right, x + sprite.right);
    bounds.top = Math.min(bounds.top, y + sprite.top);
    bounds.bottom = Math.max(bounds.bottom, y + sprite.bottom);
  }
}

function getSpriteBounds(pixels) {
  let left = 32;
  let right = 0;
  let top = 40;
  let bottom = 0;
  for (let index = 0; index < pixels.length; index++) {
    if (!pixels[index]) {
      continue;
    }

    const x = index % 32;
    const y = Math.floor(index / 32);
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + 1);
  }

  return right ? { left, right, top, bottom } : null;
}
