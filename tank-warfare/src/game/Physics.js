import { BABYLON } from '../babylon.js';

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function rotateTowards(current, target, maxStep) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + clamp(delta, -maxStep, maxStep);
}

export function forwardFromHeading(heading) {
  return new BABYLON.Vector3(Math.sin(heading), 0, Math.cos(heading));
}

export function distance2D(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function canTankMove(tank, next, world, tanks) {
  if (Math.abs(next.x) > world.bounds || Math.abs(next.z) > world.bounds) return false;

  for (const obstacle of world.obstacles) {
    if (distance2D(next, obstacle.position) < obstacle.radius + tank.radius) return false;
  }

  return tanks.every((other) => other === tank || BABYLON.Vector3.Distance(next, other.root.position) >= tank.radius + other.radius);
}

export function hasLineOfSight(from, to, world) {
  const start = from.root.position;
  const end = to.root.position;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) return true;

  return world.obstacles.every((obstacle) => {
    const t = clamp(((obstacle.position.x - start.x) * dx + (obstacle.position.z - start.z) * dz) / lengthSquared, 0, 1);
    const closestX = start.x + dx * t;
    const closestZ = start.z + dz * t;
    return Math.hypot(closestX - obstacle.position.x, closestZ - obstacle.position.z) >= obstacle.radius;
  });
}
