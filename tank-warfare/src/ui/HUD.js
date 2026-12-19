export class HUD {
  constructor() {
    this.healthFill = document.getElementById('health-fill');
    this.healthText = document.getElementById('health-text');
    this.speed = document.getElementById('speed');
    this.reloadFill = document.getElementById('reload-fill');
    this.score = document.getElementById('score');
    this.enemies = document.getElementById('enemies');
    this.shell = document.getElementById('shell');
  }

  update(state) {
    const player = state.player;
    if (!player) return;
    const health = Math.max(0, player.health);
    this.healthFill.style.width = `${(health / player.maxHealth) * 100}%`;
    this.healthFill.style.background = health > 50 ? '#62c370' : health > 25 ? '#e0b34f' : '#d95555';
    this.healthText.textContent = `${Math.ceil(health)} / ${player.maxHealth}`;
    this.speed.textContent = Math.round(Math.abs(player.velocity || 0) * 3.6);
    const reload = player.cooldown > 0 ? 1 - player.cooldown / player.reload : 1;
    this.reloadFill.style.width = `${Math.max(0, Math.min(1, reload)) * 100}%`;
    this.score.textContent = state.score;
    this.enemies.textContent = state.enemies.length;
    this.shell.textContent = state.shellName;
  }
}
