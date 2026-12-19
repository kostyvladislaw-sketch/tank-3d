const canvas = document.getElementById('hangar-canvas');
const tankName = document.getElementById('tank-name');
const tankStats = document.getElementById('tank-stats');
const tankList = document.getElementById('tank-list');
const fpsText = document.getElementById('hangar-fps');
const playLink = document.querySelector('.play-button');

const engine = new BABYLON.Engine(canvas, true);
const scene = new BABYLON.Scene(engine);
scene.clearColor = new BABYLON.Color4(0.067, 0.082, 0.102, 1);

const camera = new BABYLON.ArcRotateCamera('camera', -Math.PI / 2, 1.1, 12, new BABYLON.Vector3(0, 1.2, 0), scene);
camera.attachControl(canvas, true);
camera.lowerRadiusLimit = 6;
camera.upperRadiusLimit = 18;
camera.lowerBetaLimit = 0.35;
camera.upperBetaLimit = 1.35;

new BABYLON.HemisphericLight('hemisphere', new BABYLON.Vector3(0, 1, 0), scene);
const keyLight = new BABYLON.DirectionalLight('key', new BABYLON.Vector3(-0.4, -1, -0.4), scene);
keyLight.position = new BABYLON.Vector3(5, 10, 7);

const fillLight = new BABYLON.PointLight('fill', new BABYLON.Vector3(-7, 6, 4), scene);
fillLight.diffuse = new BABYLON.Color3(0.4, 0.67, 1);
fillLight.intensity = 0.8;

const warmLight = new BABYLON.PointLight('warm', new BABYLON.Vector3(7, 6, -4), scene);
warmLight.diffuse = new BABYLON.Color3(1, 0.67, 0.4);
warmLight.intensity = 0.7;

function color3(hex) {
  return new BABYLON.Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

function standardMaterial(name, color, shininess) {
  const material = new BABYLON.StandardMaterial(name, scene);
  material.diffuseColor = color3(color);
  material.specularColor = new BABYLON.Color3(0.27, 0.27, 0.27);
  material.specularPower = shininess;
  return material;
}

function createFloorTexture() {
  const texture = new BABYLON.DynamicTexture('floor-texture', 512, scene, true);
  const context = texture.getContext();
  context.fillStyle = '#252b33';
  context.fillRect(0, 0, 512, 512);
  context.strokeStyle = '#3a4654';
  context.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    context.beginPath();
    context.moveTo(i, 0);
    context.lineTo(i, 512);
    context.stroke();
    context.beginPath();
    context.moveTo(0, i);
    context.lineTo(512, i);
    context.stroke();
  }
  texture.update();
  return texture;
}

const floor = BABYLON.MeshBuilder.CreateGround('floor', { width: 50, height: 50 }, scene);
floor.position.y = -0.1;
const floorMaterial = standardMaterial('floor', 0x252b33, 20);
floorMaterial.diffuseTexture = createFloorTexture();
floor.material = floorMaterial;
floor.isPickable = false;

const beamMaterial = new BABYLON.StandardMaterial('beams', scene);
beamMaterial.emissiveColor = new BABYLON.Color3(1, 0.95, 0.82);
[-8, 0, 8].forEach((x) => {
  const beam = BABYLON.MeshBuilder.CreateBox('beam', { width: 3, height: 0.15, depth: 0.5 }, scene);
  beam.position = new BABYLON.Vector3(x, 9, -6);
  beam.material = beamMaterial;
  beam.isPickable = false;
});

const tankConfigs = [
  { type: 'light', name: 'Лёгкий танк', icon: '⚡', color: 0x8a9a3a, stats: 'Здоровье 80 · Урон 20 · Скорость 9' },
  { type: 'medium', name: 'Средний танк', icon: '🔰', color: 0x4f7a3a, stats: 'Здоровье 100 · Урон 25 · Скорость 7' },
  { type: 'heavy', name: 'Тяжёлый танк', icon: '🛡️', color: 0x8f3535, stats: 'Здоровье 150 · Урон 35 · Скорость 5' },
  { type: 'ptsau', name: 'ПТ-САУ', icon: '🎯', color: 0x355a8f, stats: 'Здоровье 120 · Урон 45 · Скорость 4' }
];

const platformMaterial = standardMaterial('platform', 0x303844, 40);
const ringMaterial = new BABYLON.StandardMaterial('rings', scene);
ringMaterial.emissiveColor = new BABYLON.Color3(0.3, 0.64, 1);
const tanks = [];

tankConfigs.forEach((config, index) => {
  const x = (index - 1.5) * 4.2;
  const platformRadius = config.type === 'heavy' ? 2.6 : 2.2;
  const platform = BABYLON.MeshBuilder.CreateCylinder('platform', {
    diameterTop: platformRadius * 2,
    diameterBottom: (platformRadius + 0.2) * 2,
    height: 0.3,
    tessellation: 24
  }, scene);
  platform.position = new BABYLON.Vector3(x, 0.15, 0);
  platform.material = platformMaterial;
  platform.isPickable = false;

  const ring = BABYLON.MeshBuilder.CreateTorus('ring', {
    diameter: (platformRadius + 0.05) * 2,
    thickness: 0.1,
    tessellation: 32
  }, scene);
  ring.rotation.x = Math.PI / 2;
  ring.position = new BABYLON.Vector3(x, 0.32, 0);
  ring.material = ringMaterial;
  ring.isPickable = false;

  const tank = BabylonTankModel.createTank(scene, config);
  tank.root.position = new BABYLON.Vector3(x, 0.18, 0);
  tank.root.rotation.y = index * 0.4;
  tanks.push({ root: tank.root, turret: tank.turret, canRotate: tank.canRotate, config, x });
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
  camera.target = new BABYLON.Vector3(tanks[index].x, 1.2, 0);
  camera.radius = 10;
  tankName.textContent = `${tanks[index].config.icon} ${tanks[index].config.name}`;
  tankStats.textContent = tanks[index].config.stats;
  tankButtons.forEach((button, buttonIndex) => {
    button.classList.toggle('active', buttonIndex === index);
  });
}

window.addEventListener('resize', () => engine.resize());

let elapsed = 0;
let fpsFrames = 0;
let fpsTime = 0;
let qualityRatio = 1;

engine.runRenderLoop(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  elapsed += dt;

  tanks.forEach((tank, index) => {
    tank.root.rotation.y += dt * 0.25;
    if (tank.canRotate) tank.turret.rotation.y = Math.sin(elapsed * 0.5 + index) * 0.3;
  });

  fpsFrames += 1;
  fpsTime += dt;
  if (fpsTime >= 1) {
    const fps = Math.round(fpsFrames / fpsTime);
    fpsText.textContent = fps;
    if (fps < 50 && qualityRatio > 0.6) {
      qualityRatio = Math.max(0.6, qualityRatio - 0.1);
      engine.setHardwareScalingLevel(1 / qualityRatio);
    } else if (fps > 58 && qualityRatio < 1.5) {
      qualityRatio = Math.min(1.5, qualityRatio + 0.05);
      engine.setHardwareScalingLevel(1 / qualityRatio);
    }
    fpsFrames = 0;
    fpsTime = 0;
  }

  scene.render();
});

const savedType = loadTankType();
const savedIndex = tankConfigs.findIndex((config) => config.type === savedType);
selectTank(savedIndex >= 0 ? savedIndex : 1);
