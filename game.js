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

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc7e8);
scene.fog = new THREE.Fog(0x9bc7e8, 55, 140);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = false;
renderer.outputEncoding = THREE.sRGBEncoding;
container.appendChild(renderer.domElement);

const hemisphere = new THREE.HemisphereLight(0xffffff, 0x445533, 0.9);
scene.add(hemisphere);

const sun = new THREE.DirectionalLight(0xfff2d0, 1.1);
sun.position.set(30, 50, 20);
scene.add(sun);

function createGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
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

  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

function createShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 120),
  new THREE.MeshBasicMaterial({ map: createGroundTexture() })
);
ground.rotation.x = -Math.PI / 2;
ground.matrixAutoUpdate = false;
ground.updateMatrix();
scene.add(ground);

const shadowTexture = createShadowTexture();
const tankShadowGeometry = new THREE.PlaneGeometry(4.8, 5.8);
const tankShadowMaterial = new THREE.MeshBasicMaterial({
  map: shadowTexture,
  transparent: true,
  opacity: 0.45,
  depthWrite: false
});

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
  mouse: new THREE.Vector2(0, 0),
  mouseX: window.innerWidth / 2,
  mouseY: window.innerHeight / 2
};

const raycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
const aimPoint = new THREE.Vector3();
const clock = new THREE.Clock();
let audioCtx = null;

const tempForward = new THREE.Vector3();
const tempNext = new THREE.Vector3();
const tempCenter = new THREE.Vector3();
const tempDesired = new THREE.Vector3();
const tempLook = new THREE.Vector3();

const hullGeometry = new THREE.BoxGeometry(2.4, 0.7, 3.6);
const frontGeometry = new THREE.BoxGeometry(2.2, 0.45, 0.8);
const trackGeometry = new THREE.BoxGeometry(0.55, 0.65, 4.1);
const turretGeometry = new THREE.CylinderGeometry(0.95, 1.15, 0.55, 12);
const barrelGeometry = new THREE.CylinderGeometry(0.1, 0.14, 2.8, 8);
const bulletGeometry = new THREE.SphereGeometry(0.16, 6, 6);
const effectGeometry = new THREE.SphereGeometry(0.4, 6, 6);
const playerBulletMaterial = new THREE.MeshBasicMaterial({ color: 0xffee88 });
const enemyBulletMaterial = new THREE.MeshBasicMaterial({ color: 0xff7755 });

function material(color) {
  return new THREE.MeshLambertMaterial({ color });
}

const tankDarkMaterial = material(0x242424);
const enemyHullMaterial = new THREE.MeshPhongMaterial({ color: 0x8f3535, shininess: 35, specular: 0x333333 });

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

function createTank(isPlayer, type) {
  if (isPlayer) {
    const preset = playerPresets[type] || playerPresets.medium;
    const model = TankModel.createTank({ type: preset.type, color: preset.color });
    const shadow = new THREE.Mesh(tankShadowGeometry, tankShadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    model.group.add(shadow);
    return {
      group: model.group,
      turret: model.turret,
      muzzle: model.muzzle,
      heading: 0,
      aimHeading: 0,
      health: preset.health,
      maxHealth: preset.health,
      speed: preset.speed,
      turnSpeed: preset.turnSpeed,
      cooldown: 0,
      damage: preset.damage,
      radius: preset.radius,
      canRotate: model.canRotate,
      isPlayer: true
    };
  }

  const group = new THREE.Group();
  const hullMaterial = enemyHullMaterial;

  const hull = new THREE.Mesh(hullGeometry, hullMaterial);
  hull.position.y = 0.7;
  group.add(hull);

  const front = new THREE.Mesh(frontGeometry, hullMaterial);
  front.position.set(0, 0.95, 1.6);
  front.rotation.x = -0.25;
  group.add(front);

  [-1, 1].forEach((side) => {
    const track = new THREE.Mesh(trackGeometry, tankDarkMaterial);
    track.position.set(side * 1.45, 0.45, 0);
    group.add(track);
  });

  const shadow = new THREE.Mesh(tankShadowGeometry, tankShadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const turret = new THREE.Group();
  turret.position.y = 1.05;
  group.add(turret);

  const turretMesh = new THREE.Mesh(turretGeometry, hullMaterial);
  turretMesh.position.y = 0.25;
  turret.add(turretMesh);

  const barrel = new THREE.Mesh(barrelGeometry, tankDarkMaterial);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.35, 1.9);
  turret.add(barrel);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.35, 3.35);
  turret.add(muzzle);

  return {
    group,
    turret,
    muzzle,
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

function addObstacles() {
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

  positions.forEach(([x, z, size], index) => {
    const geometry = index % 2 === 0
      ? new THREE.BoxGeometry(size * 1.6, size * 1.8, size * 1.6)
      : new THREE.DodecahedronGeometry(size, 0);
    const mesh = new THREE.Mesh(geometry, material(index % 3 === 0 ? 0x6f6658 : 0x7a7162));
    mesh.position.set(x, index % 2 === 0 ? size * 0.9 : size * 0.8, z);
    mesh.rotation.y = index * 0.7;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    scene.add(mesh);
    state.obstacles.push({ mesh, radius: size * 1.1, height: size * 1.8 });
  });

  const wallMaterial = material(0x55504a);
  [[0, 45, 90, 2], [0, -45, 90, 2], [45, 0, 2, 90], [-45, 0, 2, 90]].forEach(([x, z, w, d]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), wallMaterial);
    wall.position.set(x, 1, z);
    wall.matrixAutoUpdate = false;
    wall.updateMatrix();
    scene.add(wall);
  });
}

let mapSeed = 123456789;

function mapRandom() {
  mapSeed = (mapSeed * 16807) % 2147483647;
  return (mapSeed - 1) / 2147483646;
}

function addTrees() {
  const treeCount = 64;
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.25, 0.35, 2.6, 6),
    material(0x5b4632),
    treeCount
  );
  const foliage = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.8, 4.2, 8),
    new THREE.MeshLambertMaterial({ color: 0x2f6b3a, flatShading: true }),
    treeCount
  );
  const treeShadows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(4.5, 4.5),
    tankShadowMaterial,
    treeCount
  );
  const dummy = new THREE.Object3D();
  let placed = 0;
  let attempts = 0;

  while (placed < treeCount && attempts < 2000) {
    attempts += 1;
    const x = (mapRandom() - 0.5) * 78;
    const z = (mapRandom() - 0.5) * 78;
    if (Math.abs(x) < 5 || Math.abs(z) < 5) continue;
    if (Math.hypot(x, z - 30) < 10) continue;

    const scale = 0.8 + mapRandom() * 0.7;
    const blocked = state.obstacles.some((obstacle) => {
      const p = obstacle.mesh.position;
      return Math.hypot(x - p.x, z - p.z) < scale + obstacle.radius + 2;
    });
    if (blocked) continue;

    const rotation = mapRandom() * Math.PI * 2;

    dummy.position.set(x, 1.3 * scale, z);
    dummy.rotation.set(0, rotation, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, 4.7 * scale, z);
    dummy.updateMatrix();
    foliage.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, 0.04, z);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    treeShadows.setMatrixAt(placed, dummy.matrix);

    state.obstacles.push({
      mesh: { position: new THREE.Vector3(x, 0, z) },
      radius: 0.55 * scale,
      height: 5 * scale
    });
    placed += 1;
  }

  trunks.count = placed;
  foliage.count = placed;
  treeShadows.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  foliage.instanceMatrix.needsUpdate = true;
  treeShadows.instanceMatrix.needsUpdate = true;
  trunks.matrixAutoUpdate = false;
  foliage.matrixAutoUpdate = false;
  treeShadows.matrixAutoUpdate = false;
  trunks.updateMatrix();
  foliage.updateMatrix();
  treeShadows.updateMatrix();
  scene.add(trunks);
  scene.add(foliage);
  scene.add(treeShadows);
}

function positionFree(position, radius) {
  if (Math.abs(position.x) > 40 || Math.abs(position.z) > 40) return false;
  if (state.player && position.distanceTo(state.player.group.position) < 10 + radius) return false;

  return state.obstacles.every((obstacle) => {
    const p = obstacle.mesh.position;
    return Math.hypot(position.x - p.x, position.z - p.z) >= radius + obstacle.radius + 1;
  });
}

function randomFreePosition(radius) {
  for (let i = 0; i < 100; i += 1) {
    const position = new THREE.Vector3((Math.random() - 0.5) * 76, 0, (Math.random() - 0.5) * 76);
    if (positionFree(position, radius)) return position;
  }
  return new THREE.Vector3(0, 0, -20);
}

function createPlayer() {
  const tank = createTank(true, selectedPlayerType());
  tank.group.position.set(0, 0, 30);
  tank.heading = Math.PI;
  tank.aimHeading = Math.PI;
  tank.group.rotation.y = tank.heading;
  scene.add(tank.group);
  return tank;
}

function enemyTarget() {
  return Math.min(3 + Math.floor((state.wave - 1) / 2), 6);
}

function spawnEnemy() {
  const position = randomFreePosition(2);
  const tank = createTank(false);
  tank.group.position.copy(position);
  tank.maxHealth = 50 + (state.wave - 1) * 15;
  tank.health = tank.maxHealth;
  tank.speed = 3.2 + (state.wave - 1) * 0.25;
  tank.damage = 8 + (state.wave - 1) * 2;

  if (state.wave >= 2 && state.wave % 2 === 0 && Math.random() < 0.4) {
    tank.group.scale.setScalar(1.25);
    tank.radius = 2.2;
    tank.maxHealth *= 1.8;
    tank.health = tank.maxHealth;
    tank.damage += 6;
    tank.speed *= 0.85;
  }

  tank.heading = Math.atan2(
    state.player.group.position.x - position.x,
    state.player.group.position.z - position.z
  );
  tank.aimHeading = tank.heading;
  tank.group.rotation.y = tank.heading;
  tank.cooldown = 1 + Math.random() * 2;
  scene.add(tank.group);
  state.enemies.push(tank);
  updateHUD();
}

function clearDynamic() {
  if (state.player) scene.remove(state.player.group);
  state.enemies.forEach((enemy) => scene.remove(enemy.group));
  state.bullets.forEach((bullet) => scene.remove(bullet.mesh));
  state.effects.forEach((effectItem) => scene.remove(effectItem.mesh));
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
  clock.getDelta();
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

function rotateTowards(current, target, maxStep) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + THREE.MathUtils.clamp(delta, -maxStep, maxStep);
}

function canTankMove(tank, next) {
  if (Math.abs(next.x) > 42 || Math.abs(next.z) > 42) return false;

  for (const obstacle of state.obstacles) {
    const p = obstacle.mesh.position;
    if (Math.hypot(next.x - p.x, next.z - p.z) < obstacle.radius + tank.radius) return false;
  }

  const others = state.player ? state.enemies.concat(state.player) : state.enemies;
  return others.every((other) => other === tank || next.distanceTo(other.group.position) >= tank.radius + other.radius);
}

function hasLineOfSight(from, to) {
  const start = from.group.position;
  const end = to.group.position;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) return true;

  return state.obstacles.every((obstacle) => {
    const p = obstacle.mesh.position;
    const t = THREE.MathUtils.clamp(((p.x - start.x) * dx + (p.z - start.z) * dz) / lengthSquared, 0, 1);
    const closestX = start.x + dx * t;
    const closestZ = start.z + dz * t;
    return Math.hypot(closestX - p.x, closestZ - p.z) >= obstacle.radius;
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
  player.group.rotation.y = player.heading;
  player.cooldown = Math.max(0, player.cooldown - dt);

  if (move !== 0) {
    tempForward.set(Math.sin(player.heading), 0, Math.cos(player.heading));
    tempNext.copy(player.group.position).addScaledVector(tempForward, move * player.speed * dt);
    if (canTankMove(player, tempNext)) player.group.position.copy(tempNext);
  }
}

function updatePlayerAim(dt) {
  raycaster.setFromCamera(state.mouse, camera);
  if (raycaster.ray.intersectPlane(aimPlane, aimPoint)) {
    const dx = aimPoint.x - state.player.group.position.x;
    const dz = aimPoint.z - state.player.group.position.z;
    if (dx * dx + dz * dz > 0.5) state.player.aimHeading = Math.atan2(dx, dz);
  }

  if (state.player.canRotate === false) {
    state.player.heading = rotateTowards(state.player.heading, state.player.aimHeading, state.player.turnSpeed * dt);
    state.player.group.rotation.y = state.player.heading;
    state.player.turret.rotation.y = 0;
  } else {
    state.player.turret.rotation.y = state.player.aimHeading - state.player.heading;
  }
}

function updateEnemies(dt) {
  const playerPosition = state.player.group.position;

  state.enemies.forEach((enemy) => {
    const position = enemy.group.position;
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
      tempForward.set(Math.sin(enemy.heading), 0, Math.cos(enemy.heading));
      tempNext.copy(position).addScaledVector(tempForward, move * enemy.speed * dt);
      if (canTankMove(enemy, tempNext)) {
        position.copy(tempNext);
      } else {
        enemy.heading += enemy.turnSpeed * dt;
      }
    }

    enemy.group.rotation.y = enemy.heading;
    enemy.turret.rotation.y = enemy.aimHeading - enemy.heading;

    if (distance < 42 && enemy.cooldown <= 0 && hasLineOfSight(enemy, state.player)) {
      shoot(enemy);
      enemy.cooldown = 1.6 + Math.random() * 1.8;
    }
  });
}

function shoot(tank) {
  const origin = new THREE.Vector3();
  tank.muzzle.getWorldPosition(origin);
  const direction = new THREE.Vector3();
  tank.turret.getWorldDirection(direction);

  const mesh = new THREE.Mesh(
    bulletGeometry,
    tank.isPlayer ? playerBulletMaterial : enemyBulletMaterial
  );
  mesh.position.copy(origin);
  scene.add(mesh);

  state.bullets.push({
    mesh,
    velocity: direction.multiplyScalar(45),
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
    bullet.mesh.position.addScaledVector(bullet.velocity, dt);

    let dead = bullet.life <= 0
      || Math.abs(bullet.mesh.position.x) > 48
      || Math.abs(bullet.mesh.position.z) > 48
      || bullet.mesh.position.y < 0
      || bullet.mesh.position.y > 25;

    if (!dead) {
      for (const obstacle of state.obstacles) {
        const p = obstacle.mesh.position;
        if (Math.hypot(bullet.mesh.position.x - p.x, bullet.mesh.position.z - p.z) < obstacle.radius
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
        tempCenter.copy(target.group.position);
        tempCenter.y = 1;
        if (bullet.mesh.position.distanceTo(tempCenter) < target.radius) {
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
      scene.remove(bullet.mesh);
      state.bullets.splice(i, 1);
    }
  }
}

function destroyEnemy(enemy) {
  const position = enemy.group.position.clone();
  position.y = 1;
  effect(position, 0xff5522, 1.4, 0.6);
  scene.remove(enemy.group);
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
  const position = state.player.group.position.clone();
  position.y = 1;
  effect(position, 0xff3322, 2, 0.8);
  document.body.classList.remove('playing');
  overlay.style.display = 'flex';
  overlayText.innerHTML = `Ты уничтожен.<br />Счёт: ${state.score}<br />Волн: ${state.wave}`;
  startButton.textContent = 'Ещё раз';
  playExplosion();
}

function effect(position, color, scale, life) {
  const mesh = new THREE.Mesh(
    effectGeometry,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
  );
  mesh.position.copy(position);
  if (mesh.position.y === 0) mesh.position.y = 1;
  mesh.scale.setScalar(scale);
  scene.add(mesh);
  state.effects.push({ mesh, life, maxLife: life });
}

function updateEffects(dt) {
  for (let i = state.effects.length - 1; i >= 0; i -= 1) {
    const item = state.effects[i];
    item.life -= dt;
    item.mesh.scale.multiplyScalar(1 + dt * 3);
    item.mesh.material.opacity = Math.max(0, item.life / item.maxLife);
    if (item.life <= 0) {
      scene.remove(item.mesh);
      item.mesh.material.dispose();
      state.effects.splice(i, 1);
    }
  }
}

function updateCamera(dt) {
  if (!state.player) return;
  const player = state.player;

  if (state.mode === 'menu') {
    const t = clock.elapsedTime * 0.25;
    tempDesired.set(
      player.group.position.x + Math.sin(t) * 10,
      7,
      player.group.position.z + Math.cos(t) * 10
    );
    camera.position.lerp(tempDesired, 0.05);
    camera.lookAt(player.group.position.x, 1, player.group.position.z);
    return;
  }

  tempForward.set(Math.sin(player.heading), 0, Math.cos(player.heading));
  tempDesired.copy(player.group.position).addScaledVector(tempForward, -9);
  tempDesired.y = 6;
  camera.position.lerp(tempDesired, 1 - Math.pow(0.001, dt));
  tempLook.copy(player.group.position).addScaledVector(tempForward, 5);
  tempLook.y = 1.2;
  camera.lookAt(tempLook);
}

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
  state.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  state.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
  crosshair.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
});

renderer.domElement.addEventListener('mousedown', (event) => {
  if (event.button === 0 && state.mode === 'playing') shootPlayer();
});

startButton.addEventListener('click', () => {
  initAudio();
  startGame();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);

  if (state.mode === 'playing') {
    updatePlayer(dt);
    updateEnemies(dt);
    updateCamera(dt);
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
    updateCamera(dt);
  }

  updateEffects(dt);

  state.fpsFrames += 1;
  state.fpsTime += rawDt;
  if (state.fpsTime >= 1) {
    const fps = Math.round(state.fpsFrames / state.fpsTime);
    fpsText.textContent = fps;
    if (fps < 50 && state.qualityRatio > 0.6) {
      state.qualityRatio = Math.max(0.6, state.qualityRatio - 0.1);
      renderer.setPixelRatio(state.qualityRatio);
    } else if (fps > 58 && state.qualityRatio < 1.5) {
      state.qualityRatio = Math.min(1.5, state.qualityRatio + 0.05);
      renderer.setPixelRatio(state.qualityRatio);
    }
    state.fpsFrames = 0;
    state.fpsTime = 0;
  }

  renderer.render(scene, camera);
}

addObstacles();
addTrees();
state.player = createPlayer();
overlayText.innerHTML = controlsHint();
for (let i = 0; i < enemyTarget(); i += 1) spawnEnemy();
updateHUD();
crosshair.style.transform = `translate(${state.mouseX}px, ${state.mouseY}px)`;
animate();
