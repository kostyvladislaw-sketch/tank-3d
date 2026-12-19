export const MAP_THEMES = {
  summer: {
    id: 'summer',
    name: 'Летняя деревня',
    ground: 0x6f8f5a,
    rock: 0x7a7162,
    foliage: 0x2f6b3a,
    sky: 0x9bc7e8,
    treeCount: 48,
    crateCount: 10
  },
  desert: {
    id: 'desert',
    name: 'Пустыня',
    ground: 0xc2a36b,
    rock: 0xa77a4a,
    foliage: 0x6b7a3a,
    sky: 0xe8c98a,
    treeCount: 16,
    crateCount: 8
  },
  winter: {
    id: 'winter',
    name: 'Зимняя карта',
    ground: 0xdde5ea,
    rock: 0x8a96a3,
    foliage: 0x2f4f3a,
    sky: 0xb8c7d9,
    treeCount: 56,
    crateCount: 8,
    lake: true
  }
};

const rockPositions = [
  [-15, -12, 2.2],
  [12, -18, 2.8],
  [-25, 5, 2],
  [22, 8, 2.4],
  [-8, 18, 1.8],
  [18, 25, 2.2],
  [-30, -25, 3],
  [30, -30, 2.6],
  [0, -30, 2.4],
  [-20, 30, 2],
  [28, 32, 2.8],
  [5, 5, 1.6]
];

let seed = 123456789;

function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

export function generateMap(mapId) {
  seed = 123456789;
  const theme = MAP_THEMES[mapId] || MAP_THEMES.summer;
  const obstacles = rockPositions.map(([x, z, size]) => ({
    type: 'rock',
    x,
    z,
    size,
    radius: size * 1.1,
    height: size * 1.8
  }));

  if (theme.id === 'summer') {
    obstacles.push(
      { type: 'house', x: -22, z: -8, size: 3.5, radius: 4.5, height: 7 },
      { type: 'house', x: 20, z: 12, size: 3, radius: 4, height: 6 }
    );
  }

  if (theme.id === 'desert') {
    obstacles.push(
      { type: 'wreck', x: -10, z: 20, size: 2.5, radius: 2.8, height: 3.5 },
      { type: 'wreck', x: 25, z: -20, size: 2.8, radius: 3.1, height: 4 }
    );
  }

  const destructibles = [];
  const trees = [];

  function isFree(x, z, radius) {
    if (Math.abs(x) > 40 || Math.abs(z) > 40) return false;
    if (Math.hypot(x, z - 30) < 10 + radius) return false;
    if (obstacles.some((obstacle) => Math.hypot(x - obstacle.x, z - obstacle.z) < radius + obstacle.radius + 1)) return false;
    if (destructibles.some((crate) => Math.hypot(x - crate.x, z - crate.z) < radius + crate.radius + 1)) return false;
    if (trees.some((tree) => Math.hypot(x - tree.x, z - tree.z) < radius + tree.radius + 1)) return false;
    return true;
  }

  for (let i = 0; i < theme.crateCount; i += 1) {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const x = (random() - 0.5) * 72;
      const z = (random() - 0.5) * 72;
      if (!isFree(x, z, 1)) continue;
      destructibles.push({ type: 'crate', x, z, size: 1.2, radius: 1, height: 1.4, health: 40 });
      break;
    }
  }

  for (let i = 0; i < theme.treeCount; i += 1) {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const x = (random() - 0.5) * 78;
      const z = (random() - 0.5) * 78;
      if (Math.abs(x) < 5 || Math.abs(z) < 5) continue;
      const scale = 0.8 + random() * 0.7;
      const radius = 0.55 * scale;
      if (!isFree(x, z, radius)) continue;
      trees.push({ x, z, scale, rotation: random() * Math.PI * 2, radius, height: 5 * scale });
      break;
    }
  }

  return { theme, obstacles, destructibles, trees };
}
