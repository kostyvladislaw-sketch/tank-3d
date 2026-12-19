import { canTankMove, forwardFromHeading, hasLineOfSight, rotateTowards } from './Physics.js';

export class BotAI {
  constructor(tank, world, getPlayer, getTanks, combat) {
    this.tank = tank;
    this.world = world;
    this.getPlayer = getPlayer;
    this.getTanks = getTanks;
    this.combat = combat;
    this.velocity = 0;
    this.aimOffset = (Math.random() - 0.5) * 0.12;
  }

  update(dt) {
    const tank = this.tank;
    const player = this.getPlayer();
    if (!player || tank.health <= 0) return;

    const dx = player.root.position.x - tank.root.position.x;
    const dz = player.root.position.z - tank.root.position.z;
    const distance = Math.hypot(dx, dz);
    const desired = Math.atan2(dx, dz);

    tank.heading = rotateTowards(tank.heading, desired, tank.turnSpeed * dt);
    tank.aimHeading = desired + this.aimOffset;
    tank.root.rotation.y = tank.heading;
    tank.turret.rotation.y = tank.aimHeading - tank.heading;
    tank.cooldown -= dt;

    let move = 0;
    if (distance > 15) move = 1;
    if (distance < 8) move = -0.6;
    if (tank.health < tank.maxHealth * 0.3) move = -1;

    const targetSpeed = move * tank.speed;
    this.velocity += (targetSpeed - this.velocity) * Math.min(1, dt * 2);

    if (Math.abs(this.velocity) > 0.01) {
      const forward = forwardFromHeading(tank.heading);
      const next = tank.root.position.clone().addInPlace(forward.scale(this.velocity * dt));
      next.y = 0;
      if (canTankMove(tank, next, this.world, this.getTanks())) {
        tank.root.position.copyFrom(next);
      } else {
        tank.heading += tank.turnSpeed * dt;
        this.velocity *= -0.2;
      }
    }

    if (distance < 45 && tank.cooldown <= 0 && hasLineOfSight(tank, player, this.world)) {
      this.combat.shoot(tank, 'ap', 0.08);
      tank.cooldown = 1.8 + Math.random() * 1.8;
    }
  }
}
