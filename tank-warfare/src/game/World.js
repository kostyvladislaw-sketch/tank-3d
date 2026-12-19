import { BABYLON } from '../babylon.js';
import { generateMap } from './MapGenerator.js';

function color3(hex) {
  return new BABYLON.Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

function cssColor(hex) {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.objects = [];
    this.materials = [];
    this.textures = [];
    this.obstacles = [];
    this.destructibles = [];
    this.bounds = 42;
    this.theme = null;
    this.ground = null;
  }

  trackObject(object) {
    this.objects.push(object);
    return object;
  }

  trackMaterial(material) {
    this.materials.push(material);
    return material;
  }

  trackTexture(texture) {
    this.textures.push(texture);
    return texture;
  }

  material(name, color, shininess = 20) {
    const material = new BABYLON.StandardMaterial(name, this.scene);
    material.diffuseColor = color3(color);
    material.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);
    material.specularPower = shininess;
    return this.trackMaterial(material);
  }

  createGroundTexture(theme) {
    const texture = new BABYLON.DynamicTexture(`ground-${theme.id}`, 512, this.scene, true);
    const context = texture.getContext();
    context.fillStyle = cssColor(theme.ground);
    context.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 9000; i += 1) {
      context.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      context.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    context.strokeStyle = theme.id === 'winter' ? '#9aa7b5' : '#8a7350';
    context.lineWidth = 54;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(0, 256);
    context.lineTo(512, 256);
    context.moveTo(256, 0);
    context.lineTo(256, 512);
    context.stroke();

    context.strokeStyle = theme.id === 'winter' ? '#b8c7d9' : '#967e58';
    context.lineWidth = 38;
    context.beginPath();
    context.moveTo(0, 256);
    context.lineTo(512, 256);
    context.moveTo(256, 0);
    context.lineTo(256, 512);
    context.stroke();

    texture.update();
    return this.trackTexture(texture);
  }

  clear() {
    this.objects.reverse().forEach((object) => object.dispose());
    this.materials.forEach((material) => material.dispose());
    this.textures.forEach((texture) => texture.dispose());
    this.objects = [];
    this.materials = [];
    this.textures = [];
    this.obstacles = [];
    this.destructibles = [];
    this.ground = null;
  }

  build(mapId) {
    this.clear();
    const data = generateMap(mapId);
    this.theme = data.theme;
    this.obstacles = data.obstacles.map((obstacle) => ({
      position: new BABYLON.Vector3(obstacle.x, 0, obstacle.z),
      radius: obstacle.radius,
      height: obstacle.height,
      type: obstacle.type
    }));

    this.ground = this.trackObject(BABYLON.MeshBuilder.CreateGround('ground', { width: 120, height: 120 }, this.scene));
    const groundMaterial = this.trackMaterial(new BABYLON.StandardMaterial('ground-material', this.scene));
    groundMaterial.diffuseTexture = this.createGroundTexture(data.theme);
    groundMaterial.disableLighting = true;
    this.ground.material = groundMaterial;
    this.ground.isPickable = true;

    const wallMaterial = this.material('walls', 0x55504a);
    const rockMaterial = this.material('rocks', data.theme.rock);
    const houseMaterial = this.material('houses', 0x8a6a4a);
    const roofMaterial = this.material('roofs', 0x5a3a2a);
    const wreckMaterial = this.material('wrecks', 0x6a4a3a);
    const crateMaterial = this.material('crates', 0x8a6a3a);
    [[0, 45, 90, 2], [0, -45, 90, 2], [45, 0, 2, 90], [-45, 0, 2, 90]].forEach(([x, z, w, d]) => {
      const wall = this.trackObject(BABYLON.MeshBuilder.CreateBox('wall', { width: w, height: 2, depth: d }, this.scene));
      wall.position = new BABYLON.Vector3(x, 1, z);
      wall.material = wallMaterial;
      wall.isPickable = false;
    });

    data.obstacles.forEach((obstacle, index) => {
      if (obstacle.type === 'rock') {
        const mesh = index % 2 === 0
          ? this.trackObject(BABYLON.MeshBuilder.CreateBox('rock', { width: obstacle.size * 1.6, height: obstacle.size * 1.8, depth: obstacle.size * 1.6 }, this.scene))
          : this.trackObject(BABYLON.MeshBuilder.CreateSphere('rock', { diameter: obstacle.size * 2, segments: 2 }, this.scene));
        mesh.position = new BABYLON.Vector3(obstacle.x, index % 2 === 0 ? obstacle.size * 0.9 : obstacle.size * 0.8, obstacle.z);
        mesh.rotation.y = index * 0.7;
        mesh.material = rockMaterial;
        mesh.isPickable = false;
      }

      if (obstacle.type === 'house') {
        const walls = this.trackObject(BABYLON.MeshBuilder.CreateBox('house', { width: obstacle.size * 2, height: obstacle.size * 1.6, depth: obstacle.size * 2 }, this.scene));
        walls.position = new BABYLON.Vector3(obstacle.x, obstacle.size * 0.8, obstacle.z);
        walls.material = houseMaterial;
        walls.isPickable = false;
        const roof = this.trackObject(BABYLON.MeshBuilder.CreateCylinder('roof', { diameterTop: 0, diameterBottom: obstacle.size * 3, height: obstacle.size, tessellation: 4 }, this.scene));
        roof.position = new BABYLON.Vector3(obstacle.x, obstacle.size * 1.6 + obstacle.size * 0.5, obstacle.z);
        roof.rotation.y = Math.PI / 4;
        roof.material = roofMaterial;
        roof.isPickable = false;
      }

      if (obstacle.type === 'wreck') {
        const hull = this.trackObject(BABYLON.MeshBuilder.CreateBox('wreck', { width: obstacle.size * 1.4, height: obstacle.size * 0.6, depth: obstacle.size * 2 }, this.scene));
        hull.position = new BABYLON.Vector3(obstacle.x, obstacle.size * 0.4, obstacle.z);
        hull.rotation.y = index * 0.7;
        hull.material = wreckMaterial;
        hull.isPickable = false;
        const turret = this.trackObject(BABYLON.MeshBuilder.CreateCylinder('wreck-turret', { diameter: obstacle.size, height: obstacle.size * 0.4, tessellation: 10 }, this.scene));
        turret.position = new BABYLON.Vector3(obstacle.x, obstacle.size * 0.8, obstacle.z);
        turret.material = wreckMaterial;
        turret.isPickable = false;
      }
    });

    data.destructibles.forEach((crate) => {
      const mesh = this.trackObject(BABYLON.MeshBuilder.CreateBox('crate', { size: crate.size }, this.scene));
      mesh.position = new BABYLON.Vector3(crate.x, crate.height / 2, crate.z);
      mesh.rotation.y = Math.random() * Math.PI;
      mesh.material = crateMaterial;
      mesh.isPickable = false;
      const destructible = {
        mesh,
        position: new BABYLON.Vector3(crate.x, 0, crate.z),
        radius: crate.radius,
        height: crate.height,
        health: crate.health,
        maxHealth: crate.health
      };
      this.destructibles.push(destructible);
      this.obstacles.push({ position: destructible.position, radius: crate.radius, height: crate.height, destructible });
    });

    const trunkMaterial = this.material('trunks', 0x5b4632);
    const foliageMaterial = this.material('foliage', data.theme.foliage);
    const trunkMaster = this.trackObject(BABYLON.MeshBuilder.CreateCylinder('trunk', { diameterTop: 0.5, diameterBottom: 0.7, height: 2.6, tessellation: 6 }, this.scene));
    trunkMaster.material = trunkMaterial;
    trunkMaster.isPickable = false;
    const foliageMaster = this.trackObject(BABYLON.MeshBuilder.CreateCylinder('foliage', { diameterTop: 0, diameterBottom: 3.6, height: 4.2, tessellation: 8 }, this.scene));
    foliageMaster.material = foliageMaterial;
    foliageMaster.isPickable = false;

    data.trees.forEach((tree, index) => {
      const trunk = index === 0 ? trunkMaster : this.trackObject(trunkMaster.createInstance(`trunk-${index}`));
      const foliage = index === 0 ? foliageMaster : this.trackObject(foliageMaster.createInstance(`foliage-${index}`));
      trunk.position = new BABYLON.Vector3(tree.x, 1.3 * tree.scale, tree.z);
      trunk.rotation.y = tree.rotation;
      trunk.scaling.setAll(tree.scale);
      trunk.isPickable = false;
      foliage.position = new BABYLON.Vector3(tree.x, 4.7 * tree.scale, tree.z);
      foliage.rotation.y = tree.rotation;
      foliage.scaling.setAll(tree.scale);
      foliage.isPickable = false;
      this.obstacles.push({ position: new BABYLON.Vector3(tree.x, 0, tree.z), radius: tree.radius, height: tree.height });
    });

    if (data.theme.lake) {
      const ice = this.trackObject(BABYLON.MeshBuilder.CreateGround('ice', { width: 24, height: 24 }, this.scene));
      ice.position.y = 0.02;
      const iceMaterial = this.trackMaterial(new BABYLON.StandardMaterial('ice-material', this.scene));
      iceMaterial.diffuseColor = new BABYLON.Color3(0.55, 0.75, 0.9);
      iceMaterial.specularColor = new BABYLON.Color3(1, 1, 1);
      iceMaterial.specularPower = 80;
      iceMaterial.alpha = 0.85;
      ice.material = iceMaterial;
      ice.isPickable = false;
    }

    return data.theme;
  }

  destroyDestructible(destructible) {
    const index = this.destructibles.indexOf(destructible);
    if (index === -1) return;
    this.destructibles.splice(index, 1);
    destructible.mesh.dispose();
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.destructible !== destructible);
  }
}
