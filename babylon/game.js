const container = document.getElementById('game');
const overlay = document.getElementById('overlay');
const overlayText = document.getElementById('overlay-text');
const startButton = document.getElementById('start-button');
const crosshair = document.getElementById('crosshair');
const healthFill = document.getElementById('health-fill');
const healthText = document.getElementById('health-text');
const scoreText = document.getElementById('score');
const waveText = document.getElementById('wave');
const enemiesText = document.getElementById('enemies');
const fpsText = document.getElementById('fps');
const canvas = document.getElementById('game-canvas');

const engine = new BABYLON.Engine(canvas, false);
const scene = new BABYLON.Scene(engine);
scene.clearColor = new BABYLON.Color4(0.61, 0.78, 0.91, 1);
scene.fogMode = BABYLON.Scene.FOGMODE_LINEAR;
scene.fogStart = 55;
scene.fogEnd = 140;
scene.fogColor = new BABYLON.Color3(0.61, 0.78, 0.91);
scene.pointerX = window.innerWidth / 2;
scene.pointerY = window.innerHeight / 2;

const camera = new BABYLON.FreeCamera('camera', new BABYLON.Vector3(0, 6, 39), scene);
camera.setTarget(new BABYLON.Vector3(0, 1.2, 25));
camera.minZ = 0.1;
camera.maxZ = 300;

new BABYLON.HemisphericLight('hemisphere', new BABYLON.Vector3(0, 1, 0), scene);
const sun = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-0.5, -1, -0.3), scene);
sun.position = new BABYLON.Vector3(30, 50, 20);
sun.intensity = 1.1;

const state = {
  mode: 'menu',
  player: null,
  enemies: [],
  bullets: [],
  obstacles: [],
  effects: [],
  keys: {},
  score: 0,
  kills: 0,
  wave: 1,
  spawnCooldown: 0,
  fpsFrames: 0,
  fpsTime: 0,
  qualityRatio: 1,
  mouseX: window.innerWidth / 2,
  mouseY: window.innerHeight / 2
};

const tempNext = new BABYLON.Vector3();
const tempCenter = new BABYLON.Vector3();
const tempDesired = new BABYLON.Vector3();
const tempLook = new BABYLON.Vector3();

function color3(hex) {
  return new BABYLON.Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

function createGroundTexture() {
  const texture = new BABYLON.DynamicTexture('ground-texture', 512, scene, true);
  const context = texture.getContext();
  context.fillStyle = '#6f8f5a';
  context.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9000; i += 1) {
    context.fillStyle = Math.random() > 0.5 ? '#789a63' : '#648552';
    context.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  context.strokeStyle = '#8a7350';
  context.lineWidth = 54;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(0, 256);
  context.lineTo(512, 256);
  context.moveTo(256, 0);
  context.lineTo(256, 512);
  context.stroke();

  context.strokeStyle = '#967e58';
  context.lineWidth = 38;
  context.beginPath();
  context.moveTo(0, 256);
  context.lineTo(512, 256);
  context.moveTo(256, 0);
  context.lineTo(256, 512);
  context.stroke();

  texture.update();
  return texture;
}

const ground = BABYLON.MeshBuilder.CreateGround('ground', { width: 120, height: 120 }, scene);
const groundMaterial = new BABYLON.StandardMaterial('ground-material', scene);
groundMaterial.diffuseTexture = createGroundTexture();
groundMaterial.disableLighting = true;
ground.material = groundMaterial;

function createShadowTexture() {
  const texture = new BABYLON.DynamicTexture('shadow-texture', 128, scene, true);
  const context = texture.getContext();
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  texture.update();
  return texture;
}

const shadowMaterial = new BABYLON.StandardMaterial('shadow-material', scene);
shadowMaterial.diffuseColor = new BABYLON.Color3(0, 0, 0);
shadowMaterial.opacityTexture = createShadowTexture();
shadowMaterial.alpha = 0.45;
shadowMaterial.disableLighting = true;
shadowMaterial.backFaceCulling = false;

function addShadow(parent, width, height) {
  const shadow = BABYLON.MeshBuilder.CreateGround('shadow', { width, height }, scene);
  shadow.parent = parent;
  shadow.position.y = 0.03;
  shadow.material = shadowMaterial;
  shadow.isPickable = false;
  return shadow;
}

function emissiveMaterial(name, color) {
  const material = new BABYLON.StandardMaterial(name, scene);
  material.emissiveColor = color3(color);
  material.disableLighting = true;
  return material;
}

const playerBulletMaterial = emissiveMaterial('player-bullet', 0xffee88);
const enemyBulletMaterial = emissiveMaterial('enemy-bullet', 0xff7755);

const playerPresets = {
  light: { type: 'light', color: 0x8a9a3a, health: 80, damage: 20, speed: 9, turnSpeed: 2.2, radius: 1.5 },
  medium: { type: 'medium', color: 0x4f7a3a, health: 100, damage: 25, speed: 7, turnSpeed: 1.8, radius: 1.8 },
  heavy: { type: 'heavy', color: 0x8f3535, health: 150, damage: 35, speed: 5, turnSpeed: 1.2, radius: 2.2 },
  ptsau: { type: 'ptsau', color: 0x355a8f, health: 120, damage: 45, speed: 4, turnSpeed: 1.0, radius: 1.9 }
};

function selectedPlayerType() {
  const fromUrl = new URLSearchParams(window.location.search).get('tank');
  if (playerPresets[fromUrl]) return fromUrl;
  try {
    const type = localStorage.getItem('tank-3d-type');
    if (playerPresets[type]) return type;
  } catch (error) {
    return 'medium';
  }
  return 'medium';
}

function rotateTowards(current, target, maxStep) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + Math.max(-maxStep, Math.min(maxStep, delta));
}

function createPlayer() {
  const preset = playerPresets[selectedPlayerType()];
  const model = BabylonTankModel.createTank(scene, { type: preset.type, color: preset.color });
  addShadow(model.root, 4.8, 5.8);
  model.root.position = new BABYLON.Vector3(0, 0, 30);
  model.root.rotation.y = Math.PI;
  return {
    root: model.root,
    turret: model.turret,
    muzzle: model.muzzle,
    canRotate: model.canRotate,
    heading: Math.PI,
    aimHeading: Math.PI,
    health: preset.health,
    maxHealth: preset.health,
    speed: preset.speed,
    turnSpeed: preset.turnSpeed,
    cooldown: 0,
    damage: preset.damage,
    radius: preset.radius,
    isPlayer: true
  };
}

function createEnemyTank() {
  const model = BabylonTankModel.createTank(scene, { type: 'medium', color: 0x8f3535, simple: true });
  addShadow(model.root, 4.8, 5.8);
  return {
    root: model.root,
    turret: model.turret,
    muzzle: model.muzzle,
    canRotate: true,
    heading: 0,
    aimHeading: 0,
    health: 50,
    maxHealth: 50,
    speed: 3.2,
    turnSpeed: 1.4,
    cooldown: 0,
    damage: 10,
    radius: 1.8,
    isPlayer: false
  };
}

function enemyTarget() {
  return Math.min(3 + Math.floor((state.wave - 1) / 2), 6);
}

function spawnEnemy() {
  const position = randomFreePosition(2);
  const tank = createEnemyTank();
  tank.root.position = position;
  tank.maxHealth = 50 + (state.wave - 1) * 15;
  tank.health = tank.maxHealth;
  tank.speed = 3.2 + (state.wave - 1) * 0.25;
  tank.damage = 8 + (state.wave - 1) * 2;

  if (state.wave >= 2 && state.wave % 2 === 0 && Math.random() < 0.4) {
    tank.root.scaling.setAll(1.25);
    tank.radius = 2.2;
    tank.maxHealth *= 1.8;
    tank.health = tank.maxHealth;
    tank.damage += 6;
    tank.speed *= 0.85;
  }

  tank.heading = Math.atan2(
    state.player.root.position.x - position.x,
    state.player.root.position.z - position.z
  );
  tank.aimHeading = tank.heading;
  tank.root.rotation.y = tank.heading;
  tank.cooldown = 1 + Math.random() * 2;
  state.enemies.push(tank);
  updateHUD();
}

function clearDynamic() {
  if (state.player) state.player.root.dispose();
  state.enemies.forEach((enemy) => enemy.root.dispose());
  state.bullets.forEach((bullet) => bullet.mesh.dispose());
  state.effects.forEach((item) => {
    item.mesh.dispose();
    if (item.mesh.material) item.mesh.material.dispose();
  });
  state.player = null;
  state.enemies = [];
  state.bullets = [];
  state.effects = [];
}

function controlsHint() {
  if (state.player && state.player.canRotate === false) {
    return 'W/S — движение<br />Мышь — поворот корпуса<br />ЛКМ — огонь';
  }
  return 'W/S — движение<br />A/D — поворот корпуса<br />Мышь — прицел<br />ЛКМ — огонь';
}

function startGame() {
  clearDynamic();
  state.score = 0;
  state.kills = 0;
  state.wave = 1;
  state.spawnCooldown = 0;
  state.player = createPlayer();
  overlayText.innerHTML = controlsHint();
  for (let i = 0; i < enemyTarget(); i += 1) spawnEnemy();
  state.mode = 'playing';
  document.body.classList.add('playing');
  overlay.style.display = 'none';
  startButton.textContent = 'Начать';
  updateHUD();
}

function updateHUD() {
  if (!state.player) return;
  const health = Math.max(0, state.player.health);
  healthFill.style.width = `${(health / state.player.maxHealth) * 100}%`;
  healthFill.style.background = health > 50 ? '#62c370' : health > 25 ? '#e0b34f' : '#d95555';
  healthText.textContent = `${Math.ceil(health)} / ${state.player.maxHealth}`;
  scoreText.textContent = state.score;
  waveText.textContent = state.wave;
  enemiesText.textContent = state.enemies.length;
}

function positionFree(position, radius) {
  if (Math.abs(position.x) > 40 || Math.abs(position.z) > 40) return false;
  if (state.player && BABYLON.Vector3.Distance(position, state.player.root.position) < 10 + radius) return false;

  return state.obstacles.every((obstacle) => {
    return Math.hypot(position.x - obstacle.position.x, position.z - obstacle.position.z) >= radius + obstacle.radius + 1;
  });
}

function randomFreePosition(radius) {
  for (let i = 0; i < 100; i += 1) {
    const position = new BABYLON.Vector3((Math.random() - 0.5) * 76, 0, (Math.random() - 0.5) * 76);
    if (positionFree(position, radius)) return position;
  }
  return new BABYLON.Vector3(0, 0, -20);
}

let mapSeed = 123456789;

function mapRandom() {
  mapSeed = (mapSeed * 16807) % 2147483647;
  return (mapSeed - 1) / 2147483646;
}

function addMap() {
  const positions = [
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

  const rockMaterial = new BABYLON.StandardMaterial('rocks', scene);
  rockMaterial.diffuseColor = color3(0x7a7162);
  const wallMaterial = new BABYLON.StandardMaterial('walls', scene);
  wallMaterial.diffuseColor = color3(0x55504a);

  positions.forEach(([x, z, size], index) => {
    const mesh = index % 2 === 0
      ? BABYLON.MeshBuilder.CreateBox('rock', { width: size * 1.6, height: size * 1.8, depth: size * 1.6 }, scene)
      : BABYLON.MeshBuilder.CreateSphere('rock', { diameter: size * 2, segments: 2 }, scene);
    mesh.position = new BABYLON.Vector3(x, index % 2 === 0 ? size * 0.9 : size * 0.8, z);
    mesh.rotation.y = index * 0.7;
    mesh.material = rockMaterial;
    mesh.isPickable = false;
    state.obstacles.push({ position: new BABYLON.Vector3(x, 0, z), radius: size * 1.1, height: size * 1.8 });
  });

  [[0, 45, 90, 2], [0, -45, 90, 2], [45, 0, 2, 90], [-45, 0, 2, 90]].forEach(([x, z, w, d]) => {
    const wall = BABYLON.MeshBuilder.CreateBox('wall', { width: w, height: 2, depth: d }, scene);
    wall.position = new BABYLON.Vector3(x, 1, z);
    wall.material = wallMaterial;
    wall.isPickable = false;
  });

  const treeCount = 64;
  const trunkMaterial = new BABYLON.StandardMaterial('trunks', scene);
  trunkMaterial.diffuseColor = color3(0x5b4632);
  const foliageMaterial = new BABYLON.StandardMaterial('foliage', scene);
  foliageMaterial.diffuseColor = color3(0x2f6b3a);
  const trunkMaster = BABYLON.MeshBuilder.CreateCylinder('trunk', {
    diameterTop: 0.5,
    diameterBottom: 0.7,
    height: 2.6,
    tessellation: 6
  }, scene);
  trunkMaster.material = trunkMaterial;
  trunkMaster.isPickable = false;
  const foliageMaster = BABYLON.MeshBuilder.CreateCylinder('foliage', {
    diameterTop: 0,
    diameterBottom: 3.6,
    height: 4.2,
    tessellation: 8
  }, scene);
  foliageMaster.material = foliageMaterial;
  foliageMaster.isPickable = false;

  const trees = [];
  let attempts = 0;
  while (trees.length < treeCount && attempts < 2000) {
    attempts += 1;
    const x = (mapRandom() - 0.5) * 78;
    const z = (mapRandom() - 0.5) * 78;
    if (Math.abs(x) < 5 || Math.abs(z) < 5) continue;
    if (Math.hypot(x, z - 30) < 10) continue;

    const scale = 0.8 + mapRandom() * 0.7;
    const blocked = state.obstacles.some((obstacle) => {
      return Math.hypot(x - obstacle.position.x, z - obstacle.position.z) < scale + obstacle.radius + 2;
    });
    if (blocked) continue;

    trees.push({ x, z, scale, rotation: mapRandom() * Math.PI * 2 });
    state.obstacles.push({
      position: new BABYLON.Vector3(x, 0, z),
      radius: 0.55 * scale,
      height: 5 * scale
    });
  }

  trees.forEach((tree, index) => {
    const trunk = index === 0 ? trunkMaster : trunkMaster.createInstance(`trunk-${index}`);
    const foliage = index === 0 ? foliageMaster : foliageMaster.createInstance(`foliage-${index}`);
    trunk.position = new BABYLON.Vector3(tree.x, 1.3 * tree.scale, tree.z);
    trunk.rotation.y = tree.rotation;
    trunk.scaling.setAll(tree.scale);
    trunk.isPickable = false;
    foliage.position = new BABYLON.Vector3(tree.x, 4.7 * tree.scale, tree.z);
    foliage.rotation.y = tree.rotation;
    foliage.scaling.setAll(tree.scale);
    foliage.isPickable = false;
  });
}

function canTankMove(tank, next) {
  if (Math.abs(next.x) > 42 || Math.abs(next.z) > 42) return false;

  for (const obstacle of state.obstacles) {
    if (Math.hypot(next.x - obstacle.position.x, next.z - obstacle.position.z) < obstacle.radius + tank.radius) return false;
  }

  const others = state.player ? state.enemies.concat(state.player) : state.enemies;
  return others.every((other) => other === tank || BABYLON.Vector3.Distance(next, other.root.position) >= tank.radius + other.radius);
}

function hasLineOfSight(from, to) {
  const start = from.root.position;
  const end = to.root.position;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) return true;

  return state.obstacles.every((obstacle) => {
    const t = Math.max(0, Math.min(1, ((obstacle.position.x - start.x) * dx + (obstacle.position.z - start.z) * dz) / lengthSquared));
    const closestX = start.x + dx * t;
    const closestZ = start.z + dz * t;
    return Math.hypot(closestX - obstacle.position.x, closestZ - obstacle.position.z) >= obstacle.radius;
  });
}

function updatePlayer(dt) {
  const player = state.player;
  let turn = 0;
  let move = 0;

  if (player.canRotate !== false) {
    if (state.keys.KeyA) turn += 1;
    if (state.keys.KeyD) turn -= 1;
  }
  if (state.keys.KeyW) move += 1;
  if (state.keys.KeyS) move -= 1;

  player.heading += turn * player.turnSpeed * dt;
  player.root.rotation.y = player.heading;
  player.cooldown = Math.max(0, player.cooldown - dt);

  if (move !== 0) {
    tempNext.set(
      player.root.position.x + Math.sin(player.heading) * move * player.speed * dt,
      0,
      player.root.position.z + Math.cos(player.heading) * move * player.speed * dt
    );
    if (canTankMove(player, tempNext)) player.root.position.copyFrom(tempNext);
  }
}

function updatePlayerAim(dt) {
  const pickInfo = scene.pick(scene.pointerX, scene.pointerY, (mesh) => mesh === ground);
  if (pickInfo && pickInfo.hit) {
    const dx = pickInfo.pickedPoint.x - state.player.root.position.x;
    const dz = pickInfo.pickedPoint.z - state.player.root.position.z;
    if (dx * dx + dz * dz > 0.5) state.player.aimHeading = Math.atan2(dx, dz);
  }

  if (state.player.canRotate === false) {
    state.player.heading = rotateTowards(state.player.heading, state.player.aimHeading, state.player.turnSpeed * dt);
    state.player.root.rotation.y = state.player.heading;
    state.player.turret.rotation.y = 0;
  } else {
    state.player.turret.rotation.y = state.player.aimHeading - state.player.heading;
  }
}

function updateEnemies(dt) {
  const playerPosition = state.player.root.position;

  state.enemies.forEach((enemy) => {
    const position = enemy.root.position;
    const dx = playerPosition.x - position.x;
    const dz = playerPosition.z - position.z;
    const distance = Math.hypot(dx, dz);
    const desired = Math.atan2(dx, dz);

    enemy.heading = rotateTowards(enemy.heading, desired, enemy.turnSpeed * dt);
    enemy.aimHeading = desired;
    enemy.cooldown -= dt;

    let move = 0;
    if (distance > 12) move = 1;
    if (distance < 7) move = -0.6;

    if (move !== 0) {
      tempNext.set(
        position.x + Math.sin(enemy.heading) * move * enemy.speed * dt,
        0,
        position.z + Math.cos(enemy.heading) * move * enemy.speed * dt
      );
      if (canTankMove(enemy, tempNext)) {
        position.copyFrom(tempNext);
      } else {
        enemy.heading += enemy.turnSpeed * dt;
      }
    }

    enemy.root.rotation.y = enemy.heading;
    enemy.turret.rotation.y = enemy.aimHeading - enemy.heading;

    if (distance < 42 && enemy.cooldown <= 0 && hasLineOfSight(enemy, state.player)) {
      shoot(enemy);
      enemy.cooldown = 1.6 + Math.random() * 1.8;
    }
  });
}

function shoot(tank) {
  const origin = tank.muzzle.getAbsolutePosition();
  const direction = BABYLON.Vector3.TransformNormal(BABYLON.Axis.Z, tank.turret.getWorldMatrix()).normalize();
  const mesh = BABYLON.MeshBuilder.CreateSphere('bullet', { diameter: 0.32, segments: 6 }, scene);
  mesh.position = origin;
  mesh.material = tank.isPlayer ? playerBulletMaterial : enemyBulletMaterial;
  mesh.isPickable = false;

  state.bullets.push({
    mesh,
    velocity: direction.scale(45),
    life: 2.2,
    damage: tank.damage,
    owner: tank
  });

  effect(origin, tank.isPlayer ? 0xffee88 : 0xff7755, 0.25, 0.08);
  playShoot(tank.isPlayer);
}

function shootPlayer() {
  if (state.player.cooldown > 0) return;
  shoot(state.player);
  state.player.cooldown = 0.75;
}

function updateBullets(dt) {
  for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
    const bullet = state.bullets[i];
    bullet.life -= dt;
    bullet.mesh.position.addInPlace(bullet.velocity.scale(dt));

    let dead = bullet.life <= 0
      || Math.abs(bullet.mesh.position.x) > 48
      || Math.abs(bullet.mesh.position.z) > 48
      || bullet.mesh.position.y < 0
      || bullet.mesh.position.y > 25;

    if (!dead) {
      for (const obstacle of state.obstacles) {
        if (Math.hypot(bullet.mesh.position.x - obstacle.position.x, bullet.mesh.position.z - obstacle.position.z) < obstacle.radius
          && bullet.mesh.position.y < obstacle.height) {
          dead = true;
          effect(bullet.mesh.position, 0xffaa55, 0.4, 0.2);
          break;
        }
      }
    }

    if (!dead) {
      const targets = bullet.owner === state.player ? state.enemies : [state.player];
      for (const target of targets) {
        tempCenter.copyFrom(target.root.position);
        tempCenter.y = 1;
        if (BABYLON.Vector3.Distance(bullet.mesh.position, tempCenter) < target.radius) {
          target.health -= bullet.damage;
          dead = true;
          effect(bullet.mesh.position, 0xffaa55, 0.5, 0.25);
          updateHUD();
          if (target.health <= 0) {
            if (target.isPlayer) gameOver();
            else destroyEnemy(target);
          }
          break;
        }
      }
    }

    if (dead) {
      bullet.mesh.dispose();
      state.bullets.splice(i, 1);
    }
  }
}

function destroyEnemy(enemy) {
  const position = enemy.root.position.clone();
  position.y = 1;
  effect(position, 0xff5522, 1.4, 0.6);
  enemy.root.dispose();
  state.enemies = state.enemies.filter((item) => item !== enemy);
  state.score += 100;
  state.kills += 1;
  if (state.kills % 5 === 0) state.wave += 1;
  state.spawnCooldown = 1.5;
  playExplosion();
  updateHUD();
}

function gameOver() {
  if (state.mode !== 'playing') return;
  state.mode = 'gameover';
  const position = state.player.root.position.clone();
  position.y = 1;
  effect(position, 0xff3322, 2, 0.8);
  document.body.classList.remove('playing');
  overlay.style.display = 'flex';
  overlayText.innerHTML = `Ты уничтожен.<br />Счёт: ${state.score}<br />Волн: ${state.wave}`;
  startButton.textContent = 'Ещё раз';
  playExplosion();
}

function effect(position, color, scale, life) {
  const mesh = BABYLON.MeshBuilder.CreateSphere('effect', { diameter: 0.8, segments: 6 }, scene);
  mesh.position = position.clone();
  if (mesh.position.y === 0) mesh.position.y = 1;
  mesh.scaling.setAll(scale);
  const material = new BABYLON.StandardMaterial('effect-material', scene);
  material.emissiveColor = color3(color);
  material.alpha = 0.85;
  material.disableLighting = true;
  mesh.material = material;
  mesh.isPickable = false;
  state.effects.push({ mesh, life, maxLife: life });
}

function updateEffects(dt) {
  for (let i = state.effects.length - 1; i >= 0; i -= 1) {
    const item = state.effects[i];
    item.life -= dt;
    item.mesh.scaling.scaleInPlace(1 + dt * 3);
    item.mesh.material.alpha = Math.max(0, item.life / item.maxLife);
    if (item.life <= 0) {
      const material = item.mesh.material;
      item.mesh.dispose();
      if (material) material.dispose();
      state.effects.splice(i, 1);
    }
  }
}

function updateCamera(dt, elapsed) {
  if (!state.player) return;
  const player = state.player;

  if (state.mode === 'menu') {
    const t = elapsed * 0.25;
    tempDesired.set(
      player.root.position.x + Math.sin(t) * 10,
      7,
      player.root.position.z + Math.cos(t) * 10
    );
    camera.position.x += (tempDesired.x - camera.position.x) * 0.05;
    camera.position.y += (tempDesired.y - camera.position.y) * 0.05;
    camera.position.z += (tempDesired.z - camera.position.z) * 0.05;
    tempLook.set(player.root.position.x, 1, player.root.position.z);
    camera.setTarget(tempLook);
    return;
  }

  const forwardX = Math.sin(player.heading);
  const forwardZ = Math.cos(player.heading);
  tempDesired.set(player.root.position.x - forwardX * 9, 6, player.root.position.z - forwardZ * 9);
  const t = 1 - Math.pow(0.001, dt);
  camera.position.x += (tempDesired.x - camera.position.x) * t;
  camera.position.y += (tempDesired.y - camera.position.y) * t;
  camera.position.z += (tempDesired.z - camera.position.z) * t;
  tempLook.set(player.root.position.x + forwardX * 5, 1.2, player.root.position.z + forwardZ * 5);
  camera.setTarget(tempLook);
}

let audioCtx = null;

function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playShoot(isPlayer) {
  if (!audioCtx) return;
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  oscillator.type = 'square';
  oscillator.frequency.setValueAtTime(isPlayer ? 180 : 120, audioCtx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(60, audioCtx.currentTime + 0.12);
  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.start();
  oscillator.stop(audioCtx.currentTime + 0.16);
}

function playExplosion() {
  if (!audioCtx) return;
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(90, audioCtx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(30, audioCtx.currentTime + 0.4);
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.45);
  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.start();
  oscillator.stop(audioCtx.currentTime + 0.45);
}

window.addEventListener('keydown', (event) => {
  state.keys[event.code] = true;
  if (event.code === 'KeyR' && state.mode === 'gameover') startGame();
});

window.addEventListener('keyup', (event) => {
  state.keys[event.code] = false;
});

window.addEventListener('blur', () => {
  state.keys = {};
});

window.addEventListener('mousemove', (event) => {
  state.mouseX = event.clientX;
  state.mouseY = event.clientY;
  crosshair.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
});

canvas.addEventListener('mousedown', (event) => {
  if (event.button === 0 && state.mode === 'playing') shootPlayer();
});

startButton.addEventListener('click', () => {
  initAudio();
  startGame();
});

window.addEventListener('resize', () => engine.resize());

addMap();
state.player = createPlayer();
overlayText.innerHTML = controlsHint();
for (let i = 0; i < enemyTarget(); i += 1) spawnEnemy();
updateHUD();
crosshair.style.transform = `translate(${state.mouseX}px, ${state.mouseY}px)`;

let elapsed = 0;

engine.runRenderLoop(() => {
  const rawDt = engine.getDeltaTime() / 1000;
  const dt = Math.min(rawDt, 0.05);
  elapsed += dt;

  if (state.mode === 'playing') {
    updatePlayer(dt);
    updateEnemies(dt);
    updateCamera(dt, elapsed);
    updatePlayerAim(dt);
    updateBullets(dt);

    if (state.mode === 'playing' && state.enemies.length < enemyTarget()) {
      state.spawnCooldown -= dt;
      if (state.spawnCooldown <= 0) {
        spawnEnemy();
        state.spawnCooldown = 1.5;
      }
    }
  } else {
    updateCamera(dt, elapsed);
  }

  updateEffects(dt);

  state.fpsFrames += 1;
  state.fpsTime += rawDt;
  if (state.fpsTime >= 1) {
    const fps = Math.round(state.fpsFrames / state.fpsTime);
    fpsText.textContent = fps;
    if (fps < 50 && state.qualityRatio > 0.6) {
      state.qualityRatio = Math.max(0.6, state.qualityRatio - 0.1);
      engine.setHardwareScalingLevel(1 / state.qualityRatio);
    } else if (fps > 58 && state.qualityRatio < 1.5) {
      state.qualityRatio = Math.min(1.5, state.qualityRatio + 0.05);
      engine.setHardwareScalingLevel(1 / state.qualityRatio);
    }
    state.fpsFrames = 0;
    state.fpsTime = 0;
  }

  scene.render();
});
