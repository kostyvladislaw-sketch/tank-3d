import { BABYLON } from '../babylon.js';
import { World } from './World.js';
import { Combat, SHELL_TYPES } from './Combat.js';
import { TANK_PRESETS, createTankModel } from './Tank.js';
import { TankController } from './TankController.js';
import { BotAI } from './AI.js';
import { ThirdPersonCamera } from './Camera.js';
import { rotateTowards } from './Physics.js';

function color3(hex) {
  return new BABYLON.Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

export class Game {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.engine = new BABYLON.Engine(canvas, false);
    this.scene = new BABYLON.Scene(this.engine);
    this.scene.clearColor = new BABYLON.Color4(0.61, 0.78, 0.91, 1);
    this.scene.fogMode = BABYLON.Scene.FOGMODE_LINEAR;
    this.scene.fogStart = 55;
    this.scene.fogEnd = 140;
    this.scene.pointerX = window.innerWidth / 2;
    this.scene.pointerY = window.innerHeight / 2;

    this.camera = new BABYLON.FreeCamera('camera', new BABYLON.Vector3(0, 6, 39), this.scene);
    this.camera.setTarget(new BABYLON.Vector3(0, 1.2, 25));
    this.camera.minZ = 0.1;
    this.camera.maxZ = 300;
    this.cameraController = new ThirdPersonCamera(this.camera);

    new BABYLON.HemisphericLight('hemisphere', new BABYLON.Vector3(0, 1, 0), this.scene);
    this.sun = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-0.5, -1, -0.3), this.scene);
    this.sun.position = new BABYLON.Vector3(30, 50, 20);
    this.sun.intensity = 1.1;

    this.world = new World(this.scene);
    this.combat = new Combat(this.scene, this.world);
    this.combat.onShoot = (isPlayer) => {
      this.playShoot(isPlayer);
      if (isPlayer) this.cameraController.addShake(0.15);
    };
    this.combat.onExplosion = () => this.playExplosion();
    this.combat.onPlayerDeath = () => this.endGame(false);
    this.combat.onEnemyDestroyed = (enemy) => this.destroyEnemy(enemy);
    this.combat.onCrateDestroyed = () => {
      this.score += 50;
    };

    this.player = null;
    this.enemies = [];
    this.bots = [];
    this.playerController = null;
    this.mode = 'menu';
    this.score = 0;
    this.elapsed = 0;
    this.mapId = 'summer';
    this.tankType = 'medium';
    this.input = { keys: {}, aiming: false, shell: 'ap' };
    this.audioCtx = null;
    this.engineOscillator = null;
    this.engineGain = null;
    this.fpsFrames = 0;
    this.fpsTime = 0;
    this.qualityRatio = 1;

    this.createShadowMaterial();
    this.bindInput();
  }

  createShadowMaterial() {
    const texture = new BABYLON.DynamicTexture('shadow-texture', 128, this.scene, true);
    const context = texture.getContext();
    const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    texture.update();

    this.shadowMaterial = new BABYLON.StandardMaterial('shadow-material', this.scene);
    this.shadowMaterial.diffuseColor = new BABYLON.Color3(0, 0, 0);
    this.shadowMaterial.opacityTexture = texture;
    this.shadowMaterial.alpha = 0.45;
    this.shadowMaterial.disableLighting = true;
    this.shadowMaterial.backFaceCulling = false;
  }

  addShadow(root) {
    const shadow = BABYLON.MeshBuilder.CreateGround('shadow', { width: 4.8, height: 5.8 }, this.scene);
    shadow.parent = root;
    shadow.position.y = 0.03;
    shadow.material = this.shadowMaterial;
    shadow.isPickable = false;
  }

  bindInput() {
    window.addEventListener('keydown', (event) => {
      this.input.keys[event.code] = true;
      if (event.code === 'Digit1') this.input.shell = 'ap';
      if (event.code === 'Digit2') this.input.shell = 'he';
      if (event.code === 'Digit3') this.input.shell = 'apcr';
    });
    window.addEventListener('keyup', (event) => {
      this.input.keys[event.code] = false;
    });
    window.addEventListener('blur', () => {
      this.input.keys = {};
      this.input.aiming = false;
    });
    window.addEventListener('mousemove', (event) => {
      this.scene.pointerX = event.clientX;
      this.scene.pointerY = event.clientY;
      const crosshair = document.getElementById('crosshair');
      crosshair.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    });
    this.canvas.addEventListener('mousedown', (event) => {
      if (this.mode !== 'playing') return;
      if (event.button === 0 && this.player.cooldown <= 0) {
        this.combat.shoot(this.player, this.input.shell, this.input.aiming ? 0.01 : 0.04);
        this.player.cooldown = this.player.reload;
      }
      if (event.button === 2) this.input.aiming = true;
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 2) this.input.aiming = false;
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('resize', () => this.engine.resize());
  }

  createPlayer(tankType) {
    const preset = TANK_PRESETS[tankType] || TANK_PRESETS.medium;
    const model = createTankModel(this.scene, { type: preset.type, color: preset.color });
    this.addShadow(model.root);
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
      armor: preset.armor,
      reload: preset.reload,
      isPlayer: true,
      velocity: 0
    };
  }

  randomFreePosition(radius) {
    for (let i = 0; i < 100; i += 1) {
      const position = new BABYLON.Vector3((Math.random() - 0.5) * 72, 0, (Math.random() - 0.5) * 72);
      if (Math.abs(position.x) > 40 || Math.abs(position.z) > 40) continue;
      if (this.player && BABYLON.Vector3.Distance(position, this.player.root.position) < 12 + radius) continue;
      const blocked = this.world.obstacles.some((obstacle) => {
        return Math.hypot(position.x - obstacle.position.x, position.z - obstacle.position.z) < radius + obstacle.radius + 1;
      });
      if (!blocked) return position;
    }
    return new BABYLON.Vector3(0, 0, -20);
  }

  createEnemy() {
    const model = createTankModel(this.scene, { type: 'medium', color: 0x8f3535, simple: true });
    this.addShadow(model.root);
    const position = this.randomFreePosition(2);
    model.root.position = position;
    const tank = {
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
      cooldown: 1 + Math.random() * 2,
      damage: 10,
      radius: 1.8,
      armor: 0.2,
      reload: 1.8,
      isPlayer: false,
      velocity: 0
    };

    if (Math.random() < 0.25) {
      model.root.scaling.setAll(1.25);
      tank.radius = 2.2;
      tank.maxHealth = 90;
      tank.health = 90;
      tank.damage = 16;
      tank.armor = 0.35;
      tank.speed *= 0.85;
    }

    tank.heading = Math.atan2(
      this.player.root.position.x - position.x,
      this.player.root.position.z - position.z
    );
    tank.aimHeading = tank.heading;
    model.root.rotation.y = tank.heading;
    this.enemies.push(tank);
    this.bots.push(new BotAI(tank, this.world, () => this.player, () => this.allTanks(), this.combat));
  }

  allTanks() {
    return this.player ? [this.player, ...this.enemies] : [...this.enemies];
  }

  clearBattle() {
    this.combat.clear();
    if (this.player) this.player.root.dispose();
    this.enemies.forEach((enemy) => enemy.root.dispose());
    this.player = null;
    this.enemies = [];
    this.bots = [];
    this.playerController = null;
  }

  start(options) {
    this.clearBattle();
    this.mapId = options.mapId || 'summer';
    this.tankType = options.tankType || 'medium';
    this.score = 0;
    this.input.keys = {};
    this.input.aiming = false;
    this.input.shell = 'ap';
    const theme = this.world.build(this.mapId);
    this.scene.clearColor = new BABYLON.Color4(color3(theme.sky).r, color3(theme.sky).g, color3(theme.sky).b, 1);
    this.scene.fogColor = color3(theme.sky);
    this.player = this.createPlayer(this.tankType);
    this.playerController = new TankController(this.player, this.world);
    for (let i = 0; i < 5; i += 1) this.createEnemy();
    this.mode = 'playing';
    document.body.classList.add('playing');
    if (this.callbacks.onStart) this.callbacks.onStart();
  }

  returnToMenu() {
    this.clearBattle();
    const theme = this.world.build('summer');
    this.scene.clearColor = new BABYLON.Color4(color3(theme.sky).r, color3(theme.sky).g, color3(theme.sky).b, 1);
    this.scene.fogColor = color3(theme.sky);
    this.player = this.createPlayer('medium');
    this.mode = 'menu';
    document.body.classList.remove('playing');
    if (this.callbacks.onMenu) this.callbacks.onMenu();
  }

  destroyEnemy(enemy) {
    enemy.root.dispose();
    this.enemies = this.enemies.filter((item) => item !== enemy);
    this.bots = this.bots.filter((bot) => bot.tank !== enemy);
    this.score += 100;
  }

  endGame(victory) {
    if (this.mode !== 'playing') return;
    this.mode = 'gameover';
    document.body.classList.remove('playing');
    this.saveProgress(victory);
    if (this.callbacks.onGameOver) {
      this.callbacks.onGameOver({ victory, score: this.score, enemiesLeft: this.enemies.length });
    }
  }

  saveProgress(victory) {
    try {
      const current = JSON.parse(localStorage.getItem('tank-warfare-progress') || '{"wins":0,"bestScore":0}');
      current.wins += victory ? 1 : 0;
      current.bestScore = Math.max(current.bestScore || 0, this.score);
      localStorage.setItem('tank-warfare-progress', JSON.stringify(current));
    } catch (error) {
      return;
    }
  }

  updatePlayerAim(dt) {
    const pickInfo = this.scene.pick(this.scene.pointerX, this.scene.pointerY, (mesh) => mesh === this.world.ground);
    if (pickInfo && pickInfo.hit) {
      const dx = pickInfo.pickedPoint.x - this.player.root.position.x;
      const dz = pickInfo.pickedPoint.z - this.player.root.position.z;
      if (dx * dx + dz * dz > 0.5) this.player.aimHeading = Math.atan2(dx, dz);
    }

    if (this.player.canRotate === false) {
      this.player.heading = rotateTowards(this.player.heading, this.player.aimHeading, this.player.turnSpeed * dt);
      this.player.root.rotation.y = this.player.heading;
      this.player.turret.rotation.y = 0;
    } else {
      this.player.turret.rotation.y = this.player.aimHeading - this.player.heading;
    }
  }

  update(dt) {
    if (this.mode === 'playing') {
      this.playerController.update(dt, this.input, this.allTanks());
      this.bots.forEach((bot) => bot.update(dt));
      this.updatePlayerAim(dt);
      this.combat.update(dt, this.player, this.enemies);
      this.cameraController.update(dt, this.player, this.elapsed, this.mode, this.input.aiming);

      if (this.player.health <= 0) this.endGame(false);
      else if (this.enemies.length === 0) this.endGame(true);
    } else {
      this.combat.updateEffects(dt);
      this.cameraController.update(dt, this.player, this.elapsed, this.mode, false);
    }
  }

  initAudio() {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      return;
    }
    this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    this.engineOscillator = this.audioCtx.createOscillator();
    this.engineGain = this.audioCtx.createGain();
    this.engineOscillator.type = 'sawtooth';
    this.engineOscillator.frequency.value = 55;
    this.engineGain.gain.value = 0;
    this.engineOscillator.connect(this.engineGain);
    this.engineGain.connect(this.audioCtx.destination);
    this.engineOscillator.start();
  }

  updateEngineSound() {
    if (!this.audioCtx || !this.engineOscillator || !this.engineGain) return;
    const active = this.mode === 'playing' && this.player;
    const speed = active ? Math.abs(this.player.velocity || 0) : 0;
    this.engineOscillator.frequency.setTargetAtTime(50 + speed * 8, this.audioCtx.currentTime, 0.1);
    this.engineGain.gain.setTargetAtTime(active ? 0.015 + speed * 0.001 : 0, this.audioCtx.currentTime, 0.1);
  }

  playShoot(isPlayer) {
    if (!this.audioCtx) return;
    const oscillator = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(isPlayer ? 180 : 120, this.audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(60, this.audioCtx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, this.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.15);
    oscillator.connect(gain);
    gain.connect(this.audioCtx.destination);
    oscillator.start();
    oscillator.stop(this.audioCtx.currentTime + 0.16);
  }

  playExplosion() {
    if (!this.audioCtx) return;
    const oscillator = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(90, this.audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(30, this.audioCtx.currentTime + 0.4);
    gain.gain.setValueAtTime(0.12, this.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.45);
    oscillator.connect(gain);
    gain.connect(this.audioCtx.destination);
    oscillator.start();
    oscillator.stop(this.audioCtx.currentTime + 0.45);
  }

  getState() {
    return {
      mode: this.mode,
      player: this.player,
      enemies: this.enemies,
      world: this.world,
      score: this.score,
      shell: this.input.shell,
      shellName: SHELL_TYPES[this.input.shell].name
    };
  }

  startLoop() {
    this.engine.runRenderLoop(() => {
      const rawDt = this.engine.getDeltaTime() / 1000;
      const dt = Math.min(rawDt, 0.05);
      this.elapsed += dt;
      this.update(dt);
      this.updateEngineSound();

      this.fpsFrames += 1;
      this.fpsTime += rawDt;
      if (this.fpsTime >= 1) {
        const fps = Math.round(this.fpsFrames / this.fpsTime);
        if (fps < 50 && this.qualityRatio > 0.6) {
          this.qualityRatio = Math.max(0.6, this.qualityRatio - 0.1);
          this.engine.setHardwareScalingLevel(1 / this.qualityRatio);
        } else if (fps > 58 && this.qualityRatio < 1.5) {
          this.qualityRatio = Math.min(1.5, this.qualityRatio + 0.05);
          this.engine.setHardwareScalingLevel(1 / this.qualityRatio);
        }
        this.fpsFrames = 0;
        this.fpsTime = 0;
      }

      this.scene.render();
    });
  }

  init() {
    const theme = this.world.build('summer');
    this.scene.clearColor = new BABYLON.Color4(color3(theme.sky).r, color3(theme.sky).g, color3(theme.sky).b, 1);
    this.scene.fogColor = color3(theme.sky);
    this.player = this.createPlayer('medium');
    this.mode = 'menu';
    this.startLoop();
  }
}
