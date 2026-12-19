import { BABYLON } from '../babylon.js';
import { Projectile } from './Projectile.js';
import { forwardFromHeading } from './Physics.js';

export const SHELL_TYPES = {
  ap: { name: 'AP', damage: 25, speed: 60, armorPierce: 0.8 },
  he: { name: 'HE', damage: 40, speed: 45, armorPierce: 0.4 },
  apcr: { name: 'APCR', damage: 20, speed: 80, armorPierce: 1 }
};

function color3(hex) {
  return new BABYLON.Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

export class Combat {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.projectiles = [];
    this.effects = [];
    this.playerBulletMaterial = this.emissiveMaterial('player-bullet', 0xffee88);
    this.enemyBulletMaterial = this.emissiveMaterial('enemy-bullet', 0xff7755);
    this.onShoot = null;
    this.onExplosion = null;
    this.onPlayerDeath = null;
    this.onEnemyDestroyed = null;
    this.onCrateDestroyed = null;
  }

  emissiveMaterial(name, color) {
    const material = new BABYLON.StandardMaterial(name, this.scene);
    material.emissiveColor = color3(color);
    material.disableLighting = true;
    return material;
  }

  shoot(tank, shellType = 'ap', spread = 0) {
    const shell = SHELL_TYPES[shellType] || SHELL_TYPES.ap;
    const origin = tank.muzzle.getAbsolutePosition();
    const direction = BABYLON.Vector3.TransformNormal(BABYLON.Axis.Z, tank.turret.getWorldMatrix()).normalize();

    if (spread > 0) {
      direction.addInPlace(new BABYLON.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread * 0.3, (Math.random() - 0.5) * spread).normalize());
      direction.normalize();
    }

    const damage = tank.damage * (shell.damage / 25);
    const projectile = new Projectile(
      this.scene,
      origin,
      direction,
      { ...shell, damage },
      tank,
      tank.isPlayer ? this.playerBulletMaterial : this.enemyBulletMaterial
    );
    this.projectiles.push(projectile);
    tank.velocity = (tank.velocity || 0) - 0.8;
    this.effect(origin, tank.isPlayer ? 0xffee88 : 0xff7755, 0.25, 0.08);
    if (this.onShoot) this.onShoot(tank.isPlayer);
  }

  update(dt, player, enemies) {
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const projectile = this.projectiles[i];
      let dead = !projectile.update(dt);

      if (!dead) {
        for (const obstacle of this.world.obstacles) {
          const distance = Math.hypot(projectile.mesh.position.x - obstacle.position.x, projectile.mesh.position.z - obstacle.position.z);
          if (distance < obstacle.radius && projectile.mesh.position.y < obstacle.height) {
            dead = true;
            if (obstacle.destructible) this.damageDestructible(obstacle.destructible, projectile.damage);
            else this.effect(projectile.mesh.position, 0xffaa55, 0.4, 0.2);
            break;
          }
        }
      }

      if (!dead) {
        const targets = projectile.owner === player ? enemies : [player];
        for (const target of targets) {
          const center = target.root.position.clone();
          center.y = 1;
          if (BABYLON.Vector3.Distance(projectile.mesh.position, center) < target.radius) {
            dead = true;
            this.hitTank(projectile, target);
            break;
          }
        }
      }

      if (dead) {
        projectile.dispose();
        this.projectiles.splice(i, 1);
      }
    }

    this.updateEffects(dt);
  }

  hitTank(projectile, target) {
    const forward = forwardFromHeading(target.heading);
    const impact = projectile.velocity.normalize();
    const dot = Math.abs(forward.dot(impact));

    if (dot > 0.85 && projectile.armorPierce < 0.95 && Math.random() < 0.25) {
      this.effect(projectile.mesh.position, 0xfff2a0, 0.5, 0.25);
      return;
    }

    const armorFactor = 1 - target.armor * (1 - projectile.armorPierce);
    const angleFactor = 1.2 - dot * 0.4;
    const damage = Math.max(1, projectile.damage * armorFactor * angleFactor);
    target.health -= damage;
    this.effect(projectile.mesh.position, 0xffaa55, 0.5, 0.25);

    if (target.health <= 0) {
      const deathPosition = target.root.position.clone();
      deathPosition.y = 1;
      this.effect(deathPosition, 0xff5522, 1.4, 0.6);
      if (target.isPlayer) {
        if (this.onPlayerDeath) this.onPlayerDeath();
      } else if (this.onEnemyDestroyed) {
        this.onEnemyDestroyed(target);
      }
    }
  }

  damageDestructible(destructible, damage) {
    destructible.health -= damage;
    const hitPosition = destructible.position.clone();
    hitPosition.y = 1;
    this.effect(hitPosition, 0xffaa55, 0.5, 0.25);
    if (destructible.health <= 0) {
      this.world.destroyDestructible(destructible);
      const destroyPosition = destructible.position.clone();
      destroyPosition.y = 1;
      this.effect(destroyPosition, 0xff5522, 1.2, 0.5);
      if (this.onCrateDestroyed) this.onCrateDestroyed();
    }
  }

  effect(position, color, scale, life) {
    const mesh = BABYLON.MeshBuilder.CreateSphere('effect', { diameter: 0.8, segments: 6 }, this.scene);
    mesh.position = position.clone();
    if (mesh.position.y === 0) mesh.position.y = 1;
    mesh.scaling.setAll(scale);
    const material = new BABYLON.StandardMaterial('effect-material', this.scene);
    material.emissiveColor = color3(color);
    material.alpha = 0.85;
    material.disableLighting = true;
    mesh.material = material;
    mesh.isPickable = false;
    this.effects.push({ mesh, life, maxLife: life });
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i -= 1) {
      const item = this.effects[i];
      item.life -= dt;
      item.mesh.scaling.scaleInPlace(1 + dt * 3);
      item.mesh.material.alpha = Math.max(0, item.life / item.maxLife);
      if (item.life <= 0) {
        const material = item.mesh.material;
        item.mesh.dispose();
        if (material) material.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  clear() {
    this.projectiles.forEach((projectile) => projectile.dispose());
    this.effects.forEach((item) => {
      item.mesh.dispose();
      if (item.mesh.material) item.mesh.material.dispose();
    });
    this.projectiles = [];
    this.effects = [];
  }
}
