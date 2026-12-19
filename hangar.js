const container = document.getElementById('hangar');
const tankName = document.getElementById('tank-name');
const tankStats = document.getElementById('tank-stats');
const tankButtons = Array.from(document.querySelectorAll('.tank-button'));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x11151a);
scene.fog = new THREE.Fog(0x11151a, 20, 55);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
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

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(50, 50),
  new THREE.MeshPhongMaterial({ color: 0x252b33, shininess: 20 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const grid = new THREE.GridHelper(50, 50, 0x3a4654, 0x2c3540);
grid.position.y = 0.01;
scene.add(grid);

const wallMaterial = new THREE.MeshPhongMaterial({ color: 0x1c222a, shininess: 10, side: THREE.BackSide });
const backWall = new THREE.Mesh(new THREE.BoxGeometry(36, 10, 1), wallMaterial);
backWall.position.set(0, 5, -18);
scene.add(backWall);

[-18, 18].forEach((x) => {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 10, 36), wallMaterial);
  wall.position.set(x, 5, 0);
  scene.add(wall);
});

const beamMaterial = new THREE.MeshBasicMaterial({ color: 0xfff2d0 });
[-8, 0, 8].forEach((x) => {
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3, 0.15, 0.5), beamMaterial);
  beam.position.set(x, 9, -6);
  scene.add(beam);
});

function createTank(color) {
  const group = new THREE.Group();
  const hullMaterial = new THREE.MeshPhongMaterial({ color, shininess: 50, specular: 0x555555 });
  const darkMaterial = new THREE.MeshPhongMaterial({ color: 0x1c1c1c, shininess: 20 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 3.6), hullMaterial);
  hull.position.y = 0.7;
  group.add(hull);

  const front = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.8), hullMaterial);
  front.position.set(0, 0.95, 1.6);
  front.rotation.x = -0.25;
  group.add(front);

  [-1, 1].forEach((side) => {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 4.1), darkMaterial);
    track.position.set(side * 1.45, 0.45, 0);
    group.add(track);

    [-1.3, 0, 1.3].forEach((z) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.62, 12), darkMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 1.45, 0.45, z);
      group.add(wheel);
    });
  });

  const turret = new THREE.Group();
  turret.position.y = 1.05;
  group.add(turret);

  const turretMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.55, 16), hullMaterial);
  turretMesh.position.y = 0.25;
  turret.add(turretMesh);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.8, 10), darkMaterial);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.35, 1.9);
  turret.add(barrel);

  return { group, turret };
}

const tankConfigs = [
  { name: 'Средний танк', color: 0x4f7a3a, stats: 'Здоровье 100 · Урон 25 · Скорость 7' },
  { name: 'Тяжёлый танк', color: 0x8f3535, stats: 'Здоровье 150 · Урон 35 · Скорость 5' },
  { name: 'Быстрый танк', color: 0x355a8f, stats: 'Здоровье 80 · Урон 20 · Скорость 9' }
];

const platformMaterial = new THREE.MeshPhongMaterial({ color: 0x303844, shininess: 40 });
const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x4da3ff });
const tanks = [];

tankConfigs.forEach((config, index) => {
  const x = (index - 1) * 5;
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.3, 24), platformMaterial);
  platform.position.set(x, 0.15, 0);
  scene.add(platform);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.05, 8, 32), ringMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.32, 0);
  scene.add(ring);

  const tank = createTank(config.color);
  tank.group.position.set(x, 0.3, 0);
  tank.group.rotation.y = index * 0.4;
  scene.add(tank.group);
  tanks.push({ group: tank.group, turret: tank.turret, config, x });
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

function selectTank(index) {
  orbit.target.set(tanks[index].x, 1.2, 0);
  orbit.radius = 8;
  tankName.textContent = tanks[index].config.name;
  tankStats.textContent = tanks[index].config.stats;
  tankButtons.forEach((button, buttonIndex) => {
    button.classList.toggle('active', buttonIndex === index);
  });
}

tankButtons.forEach((button, index) => {
  button.addEventListener('click', () => selectTank(index));
});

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
  orbit.radius = clamp(orbit.radius + event.deltaY * 0.01, 6, 16);
}, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  tanks.forEach((tank, index) => {
    tank.group.rotation.y += dt * 0.25;
    tank.turret.rotation.y = Math.sin(clock.elapsedTime * 0.5 + index) * 0.3;
  });

  updateCamera();
  renderer.render(scene, camera);
}

selectTank(1);
animate();
