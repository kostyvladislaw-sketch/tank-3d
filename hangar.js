const container = document.getElementById('hangar');
const tankName = document.getElementById('tank-name');
const tankStats = document.getElementById('tank-stats');
const tankList = document.getElementById('tank-list');
const fpsText = document.getElementById('hangar-fps');
const playLink = document.querySelector('.play-button');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x11151a);
scene.fog = new THREE.Fog(0x11151a, 20, 55);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
renderer.outputEncoding = THREE.sRGBEncoding;
container.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x202020, 0.7));

const keyLight = new THREE.DirectionalLight(0xffffff, 1);
keyLight.position.set(5, 10, 7);
scene.add(keyLight);

const fillLight = new THREE.PointLight(0x66aaff, 0.8, 35);
fillLight.position.set(-7, 6, 4);
scene.add(fillLight);

const warmLight = new THREE.PointLight(0xffaa66, 0.7, 35);
warmLight.position.set(7, 6, -4);
scene.add(warmLight);

const geometryCache = new Map();
const materialCache = new Map();

function boxGeometry(width, height, depth) {
  const key = `box:${width}:${height}:${depth}`;
  if (!geometryCache.has(key)) geometryCache.set(key, new THREE.BoxGeometry(width, height, depth));
  return geometryCache.get(key);
}

function cylinderGeometry(radiusTop, radiusBottom, height, segments) {
  const key = `cylinder:${radiusTop}:${radiusBottom}:${height}:${segments}`;
  if (!geometryCache.has(key)) geometryCache.set(key, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments));
  return geometryCache.get(key);
}

function phongMaterial(color, shininess) {
  const key = `phong:${color}:${shininess}`;
  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshPhongMaterial({ color, shininess, specular: 0x444444 }));
  }
  return materialCache.get(key);
}

function makeStatic(mesh) {
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  scene.add(mesh);
  return mesh;
}

const floor = new THREE.Mesh(boxGeometry(50, 0.2, 50), phongMaterial(0x252b33, 20));
floor.position.y = -0.1;
makeStatic(floor);

const grid = new THREE.GridHelper(50, 50, 0x3a4654, 0x2c3540);
grid.position.y = 0.01;
makeStatic(grid);

const wallMaterial = new THREE.MeshPhongMaterial({ color: 0x1c222a, shininess: 10, side: THREE.BackSide });
const backWall = new THREE.Mesh(boxGeometry(36, 10, 1), wallMaterial);
backWall.position.set(0, 5, -18);
makeStatic(backWall);

[-18, 18].forEach((x) => {
  const wall = new THREE.Mesh(boxGeometry(1, 10, 36), wallMaterial);
  wall.position.set(x, 5, 0);
  makeStatic(wall);
});

const beamMaterial = new THREE.MeshBasicMaterial({ color: 0xfff2d0 });
[-8, 0, 8].forEach((x) => {
  const beam = new THREE.Mesh(boxGeometry(3, 0.15, 0.5), beamMaterial);
  beam.position.set(x, 9, -6);
  makeStatic(beam);
});

const tankConfigs = [
  { type: 'light', name: 'Лёгкий танк', icon: '⚡', color: 0x8a9a3a, stats: 'Здоровье 80 · Урон 20 · Скорость 9' },
  { type: 'medium', name: 'Средний танк', icon: '🔰', color: 0x4f7a3a, stats: 'Здоровье 100 · Урон 25 · Скорость 7' },
  { type: 'heavy', name: 'Тяжёлый танк', icon: '🛡️', color: 0x8f3535, stats: 'Здоровье 150 · Урон 35 · Скорость 5' },
  { type: 'ptsau', name: 'ПТ-САУ', icon: '🎯', color: 0x355a8f, stats: 'Здоровье 120 · Урон 45 · Скорость 4' }
];

const platformMaterial = phongMaterial(0x303844, 40);
const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x4da3ff });
const tanks = [];

tankConfigs.forEach((config, index) => {
  const x = (index - 1.5) * 4.2;
  const platformRadius = config.type === 'heavy' ? 2.6 : 2.2;
  const platform = new THREE.Mesh(cylinderGeometry(platformRadius, platformRadius + 0.2, 0.3, 24), platformMaterial);
  platform.position.set(x, 0.15, 0);
  makeStatic(platform);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(platformRadius + 0.05, 0.05, 8, 32), ringMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.32, 0);
  makeStatic(ring);

  const tank = TankModel.createTank(config);
  tank.group.position.set(x, 0.18, 0);
  tank.group.rotation.y = index * 0.4;
  scene.add(tank.group);
  tanks.push({ group: tank.group, turret: tank.turret, canRotate: tank.canRotate, config, x });
});

const tankButtons = tankConfigs.map((config, index) => {
  const button = document.createElement('button');
  button.className = 'tank-button';

  const icon = document.createElement('span');
  icon.className = 'tank-icon';
  icon.textContent = config.icon;

  const label = document.createElement('span');
  label.textContent = config.name;

  button.append(icon, label);
  button.addEventListener('click', () => selectTank(index));
  tankList.appendChild(button);
  return button;
});

const orbit = {
  theta: 0.6,
  phi: 1.1,
  radius: 12,
  target: new THREE.Vector3(0, 1.2, 0)
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function updateCamera() {
  const sinPhi = Math.sin(orbit.phi);
  camera.position.set(
    orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
    orbit.target.y + orbit.radius * Math.cos(orbit.phi),
    orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
  );
  camera.lookAt(orbit.target);
}

function saveTankType(type) {
  try {
    localStorage.setItem('tank-3d-type', type);
    return true;
  } catch (error) {
    return false;
  }
}

function loadTankType() {
  try {
    return localStorage.getItem('tank-3d-type');
  } catch (error) {
    return null;
  }
}

function selectTank(index) {
  saveTankType(tanks[index].config.type);
  playLink.href = `index.html?tank=${tanks[index].config.type}`;
  orbit.target.set(tanks[index].x, 1.2, 0);
  orbit.radius = 10;
  tankName.textContent = `${tanks[index].config.icon} ${tanks[index].config.name}`;
  tankStats.textContent = tanks[index].config.stats;
  tankButtons.forEach((button, buttonIndex) => {
    button.classList.toggle('active', buttonIndex === index);
  });
}

let dragging = false;
let lastX = 0;
let lastY = 0;

renderer.domElement.addEventListener('mousedown', (event) => {
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
});

window.addEventListener('mouseup', () => {
  dragging = false;
});

window.addEventListener('mousemove', (event) => {
  if (!dragging) return;
  orbit.theta -= (event.clientX - lastX) * 0.005;
  orbit.phi = clamp(orbit.phi - (event.clientY - lastY) * 0.005, 0.35, 1.35);
  lastX = event.clientX;
  lastY = event.clientY;
});

renderer.domElement.addEventListener('wheel', (event) => {
  event.preventDefault();
  orbit.radius = clamp(orbit.radius + event.deltaY * 0.01, 6, 18);
}, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let fpsFrames = 0;
let fpsTime = 0;
let qualityRatio = 1;

function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);

  tanks.forEach((tank, index) => {
    tank.group.rotation.y += dt * 0.25;
    if (tank.canRotate) tank.turret.rotation.y = Math.sin(clock.elapsedTime * 0.5 + index) * 0.3;
  });

  updateCamera();

  fpsFrames += 1;
  fpsTime += rawDt;
  if (fpsTime >= 1) {
    const fps = Math.round(fpsFrames / fpsTime);
    fpsText.textContent = fps;
    if (fps < 50 && qualityRatio > 0.6) {
      qualityRatio = Math.max(0.6, qualityRatio - 0.1);
      renderer.setPixelRatio(qualityRatio);
    } else if (fps > 58 && qualityRatio < 1.5) {
      qualityRatio = Math.min(1.5, qualityRatio + 0.05);
      renderer.setPixelRatio(qualityRatio);
    }
    fpsFrames = 0;
    fpsTime = 0;
  }

  renderer.render(scene, camera);
}

const savedType = loadTankType();
const savedIndex = tankConfigs.findIndex((config) => config.type === savedType);
selectTank(savedIndex >= 0 ? savedIndex : 1);
animate();
