import { BABYLON } from '../babylon.js';

export class Projectile {
  constructor(scene, origin, direction, shell, owner, material) {
    this.mesh = BABYLON.MeshBuilder.CreateSphere('projectile', { diameter: 0.32, segments: 6 }, scene);
    this.mesh.position = origin.clone();
    this.mesh.material = material;
    this.mesh.isPickable = false;
    this.velocity = direction.scale(shell.speed);
    this.life = 4;
    this.damage = shell.damage;
    this.armorPierce = shell.armorPierce;
    this.owner = owner;
  }

  update(dt) {
    this.life -= dt;
    this.velocity.y -= 9.8 * 0.35 * dt;
    this.mesh.position.addInPlace(this.velocity.scale(dt));
    return this.life > 0
      && Math.abs(this.mesh.position.x) < 50
      && Math.abs(this.mesh.position.z) < 50
      && this.mesh.position.y > 0.1
      && this.mesh.position.y < 30;
  }

  dispose() {
    this.mesh.dispose();
  }
}
