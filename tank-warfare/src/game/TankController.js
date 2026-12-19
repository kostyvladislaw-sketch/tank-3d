import { canTankMove, forwardFromHeading } from './Physics.js';

export class TankController {
  constructor(tank, world) {
    this.tank = tank;
    this.world = world;
    this.velocity = 0;
  }

  update(dt, input, tanks) {
    const tank = this.tank;
    let turn = 0;
    let throttle = 0;

    if (tank.canRotate !== false) {
      if (input.keys.KeyA) turn += 1;
      if (input.keys.KeyD) turn -= 1;
    }
    if (input.keys.KeyW) throttle += 1;
    if (input.keys.KeyS) throttle -= 1;

    const boost = input.keys.ShiftLeft || input.keys.ShiftRight ? 1.5 : 1;
    const targetSpeed = throttle * tank.speed * boost;

    if (input.keys.Space) {
      this.velocity *= Math.pow(0.02, dt);
    } else {
      this.velocity += (targetSpeed - this.velocity) * Math.min(1, dt * 3);
    }

    tank.heading += turn * tank.turnSpeed * dt;
    tank.root.rotation.y = tank.heading;
    tank.cooldown = Math.max(0, tank.cooldown - dt);

    if (Math.abs(this.velocity) > 0.01) {
      const forward = forwardFromHeading(tank.heading);
      const next = tank.root.position.clone().addInPlace(forward.scale(this.velocity * dt));
      next.y = 0;
      if (canTankMove(tank, next, this.world, tanks)) {
        tank.root.position.copyFrom(next);
      } else {
        this.velocity *= -0.2;
      }
    }

    tank.velocity = this.velocity;
  }
}
