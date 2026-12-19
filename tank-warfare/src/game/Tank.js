import { BABYLON } from '../babylon.js';

export const TANK_PRESETS = {
  light: { type: 'light', name: 'Лёгкий танк', icon: '⚡', color: 0x8a9a3a, health: 80, damage: 20, speed: 9, turnSpeed: 2.2, radius: 1.5, armor: 0.1, reload: 0.9 },
  medium: { type: 'medium', name: 'Средний танк', icon: '🔰', color: 0x4f7a3a, health: 100, damage: 25, speed: 7, turnSpeed: 1.8, radius: 1.8, armor: 0.2, reload: 1.2 },
  heavy: { type: 'heavy', name: 'Тяжёлый танк', icon: '🛡️', color: 0x8f3535, health: 150, damage: 35, speed: 5, turnSpeed: 1.2, radius: 2.2, armor: 0.35, reload: 1.8 },
  ptsau: { type: 'ptsau', name: 'ПТ-САУ', icon: '🎯', color: 0x355a8f, health: 120, damage: 45, speed: 4, turnSpeed: 1.0, radius: 1.9, armor: 0.25, reload: 2.2 }
};

function color3(hex) {
  return new BABYLON.Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

function tankMaterial(scene, color, shininess) {
  const name = `tank-${color}-${shininess}`;
  const existing = scene.getMaterialByName(name);
  if (existing) return existing;
  const material = new BABYLON.StandardMaterial(name, scene);
  material.diffuseColor = color3(color);
  material.specularColor = new BABYLON.Color3(0.27, 0.27, 0.27);
  material.specularPower = shininess;
  return material;
}

export function createTankModel(scene, config) {
  const root = new BABYLON.TransformNode(`tank-${config.type}`, scene);
  const hullMaterial = tankMaterial(scene, config.color, 50);
  const darkMaterial = tankMaterial(scene, 0x1c1c1c, 20);
  const isLight = config.type === 'light';
  const isHeavy = config.type === 'heavy';
  const isPtSau = config.type === 'ptsau';
  const simple = Boolean(config.simple);

  const hullWidth = isHeavy ? 2.8 : isLight ? 2.0 : 2.4;
  const hullLength = isHeavy ? 4.0 : isLight ? 3.2 : 3.6;
  const hullHeight = isHeavy ? 0.9 : 0.7;
  const trackWidth = isHeavy ? 0.7 : isLight ? 0.45 : 0.55;
  const trackX = hullWidth / 2 + 0.25;
  const trackLength = hullLength + 0.5;

  function box(name, width, height, depth, material, parent, position, rotation) {
    const mesh = BABYLON.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    mesh.material = material;
    mesh.parent = parent;
    mesh.position = position;
    if (rotation) mesh.rotation = rotation;
    mesh.isPickable = false;
    return mesh;
  }

  function cylinder(name, diameterTop, diameterBottom, height, tessellation, material, parent, position, rotation) {
    const mesh = BABYLON.MeshBuilder.CreateCylinder(name, { diameterTop, diameterBottom, height, tessellation }, scene);
    mesh.material = material;
    mesh.parent = parent;
    mesh.position = position;
    if (rotation) mesh.rotation = rotation;
    mesh.isPickable = false;
    return mesh;
  }

  const hullY = 0.35 + hullHeight / 2;
  box('hull', hullWidth, hullHeight, hullLength, hullMaterial, root, new BABYLON.Vector3(0, hullY, 0));

  if (!simple) {
    box('front', hullWidth * 0.9, 0.45, 0.8, hullMaterial, root, new BABYLON.Vector3(0, hullY + 0.25, hullLength / 2 - 0.2), new BABYLON.Vector3(-0.25, 0, 0));
  }

  const wheelRadius = isHeavy ? 0.34 : isLight ? 0.24 : 0.28;
  const wheelOffset = hullLength * 0.36;
  const wheelZ = isLight ? [-wheelOffset, wheelOffset] : [-wheelOffset, 0, wheelOffset];

  [-1, 1].forEach((side) => {
    box('track', trackWidth, 0.65, trackLength, darkMaterial, root, new BABYLON.Vector3(side * trackX, 0.45, 0));

    if (!simple) {
      wheelZ.forEach((z) => {
        cylinder('wheel', wheelRadius * 2, wheelRadius * 2, trackWidth + 0.07, 10, darkMaterial, root, new BABYLON.Vector3(side * trackX, 0.45, z), new BABYLON.Vector3(0, 0, Math.PI / 2));
      });
    }
  });

  const turret = new BABYLON.TransformNode('turret', scene);
  turret.parent = root;
  turret.position = new BABYLON.Vector3(0, 1.05, 0);

  let muzzleZ;
  if (isPtSau) {
    box('casemate', 1.8, 0.7, 2.2, hullMaterial, turret, new BABYLON.Vector3(0, 0.25, -0.2));
    const barrelLength = 4.2;
    cylinder('barrel', 0.16, 0.24, barrelLength, 8, darkMaterial, turret, new BABYLON.Vector3(0, 0.35, barrelLength / 2 + 0.5), new BABYLON.Vector3(Math.PI / 2, 0, 0));
    muzzleZ = barrelLength + 0.55;
  } else {
    const turretRadius = isHeavy ? 1.25 : isLight ? 0.8 : 1.0;
    cylinder('turret', turretRadius * 1.7, turretRadius * 2, 0.55, isHeavy ? 16 : 12, hullMaterial, turret, new BABYLON.Vector3(0, 0.25, 0));

    const barrelLength = isHeavy ? 3.2 : isLight ? 2.2 : 2.8;
    cylinder('barrel', isHeavy ? 0.28 : 0.2, isHeavy ? 0.36 : 0.28, barrelLength, 8, darkMaterial, turret, new BABYLON.Vector3(0, 0.35, barrelLength / 2 + 0.5), new BABYLON.Vector3(Math.PI / 2, 0, 0));
    muzzleZ = barrelLength + 0.55;
  }

  const muzzle = new BABYLON.TransformNode('muzzle', scene);
  muzzle.parent = turret;
  muzzle.position = new BABYLON.Vector3(0, 0.35, muzzleZ);

  return { root, turret, muzzle, canRotate: !isPtSau };
}
