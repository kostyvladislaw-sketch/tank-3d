import { BABYLON } from '../babylon.js';

export class ThirdPersonCamera {
  constructor(camera) {
    this.camera = camera;
    this.desired = new BABYLON.Vector3();
    this.look = new BABYLON.Vector3();
    this.shake = 0;
  }

  addShake(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  update(dt, player, elapsed, mode, aiming) {
    if (!player) return;

    if (mode === 'menu') {
      const t = elapsed * 0.25;
      this.desired.set(
        player.root.position.x + Math.sin(t) * 10,
        7,
        player.root.position.z + Math.cos(t) * 10
      );
      this.lerp(this.desired, 0.05);
      this.look.set(player.root.position.x, 1, player.root.position.z);
      this.camera.setTarget(this.look);
      return;
    }

    const forwardX = Math.sin(player.heading);
    const forwardZ = Math.cos(player.heading);
    const distance = aiming ? 6 : 9;
    const height = aiming ? 4 : 6;
    this.desired.set(
      player.root.position.x - forwardX * distance,
      height,
      player.root.position.z - forwardZ * distance
    );
    this.lerp(this.desired, 1 - Math.pow(0.001, dt));
    this.look.set(
      player.root.position.x + forwardX * 5,
      1.2,
      player.root.position.z + forwardZ * 5
    );

    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.camera.position.z += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 2);
    }

    this.camera.setTarget(this.look);
  }

  lerp(target, factor) {
    this.camera.position.x += (target.x - this.camera.position.x) * factor;
    this.camera.position.y += (target.y - this.camera.position.y) * factor;
    this.camera.position.z += (target.z - this.camera.position.z) * factor;
  }
}
