export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
  }

  update(state) {
    const context = this.context;
    const size = this.canvas.width;
    const scale = size / 100;
    context.clearRect(0, 0, size, size);
    context.fillStyle = 'rgba(20, 26, 20, 0.75)';
    context.fillRect(0, 0, size, size);

    const toMap = (position) => ({
      x: (position.x + 50) * scale,
      y: (position.z + 50) * scale
    });

    context.fillStyle = 'rgba(160, 160, 160, 0.45)';
    state.world.obstacles.forEach((obstacle) => {
      const point = toMap(obstacle.position);
      context.fillRect(point.x - 1, point.y - 1, 2, 2);
    });

    state.enemies.forEach((enemy) => {
      const point = toMap(enemy.root.position);
      context.fillStyle = '#d95555';
      context.beginPath();
      context.arc(point.x, point.y, 3, 0, Math.PI * 2);
      context.fill();
    });

    if (state.player) {
      const point = toMap(state.player.root.position);
      context.fillStyle = '#62c370';
      context.beginPath();
      context.arc(point.x, point.y, 4, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#62c370';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(point.x, point.y);
      context.lineTo(
        point.x + Math.sin(state.player.heading) * 9,
        point.y + Math.cos(state.player.heading) * 9
      );
      context.stroke();
    }
  }
}
