import { MAP_THEMES } from '../game/MapGenerator.js';

export function initMenu({ onStart, onMenu }) {
  const menu = document.getElementById('menu');
  const gameover = document.getElementById('gameover');
  const hud = document.getElementById('hud');
  const minimap = document.getElementById('minimap');
  const mapsContainer = document.getElementById('maps');
  const gameoverTitle = document.getElementById('gameover-title');
  const gameoverText = document.getElementById('gameover-text');

  let selectedMap = 'summer';
  try {
    const saved = localStorage.getItem('tank-warfare-map');
    if (MAP_THEMES[saved]) selectedMap = saved;
  } catch (error) {
    selectedMap = 'summer';
  }

  const mapButtons = Object.values(MAP_THEMES).map((theme) => {
    const button = document.createElement('button');
    button.className = 'map-button';
    button.dataset.map = theme.id;
    button.textContent = theme.name;
    button.addEventListener('click', () => selectMap(theme.id));
    mapsContainer.appendChild(button);
    return button;
  });

  function selectMap(mapId) {
    selectedMap = mapId;
    try {
      localStorage.setItem('tank-warfare-map', mapId);
    } catch (error) {
      selectedMap = mapId;
    }
    mapButtons.forEach((button) => button.classList.toggle('active', button.dataset.map === mapId));
  }

  function showMenu() {
    menu.classList.remove('hidden');
    gameover.classList.add('hidden');
    hud.classList.add('hidden');
    minimap.classList.add('hidden');
  }

  function showGame() {
    menu.classList.add('hidden');
    gameover.classList.add('hidden');
    hud.classList.remove('hidden');
    minimap.classList.remove('hidden');
  }

  function showGameOver(result) {
    gameoverTitle.textContent = result.victory ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ';
    gameoverText.textContent = `Счёт: ${result.score} · Врагов осталось: ${result.enemiesLeft}`;
    menu.classList.add('hidden');
    hud.classList.add('hidden');
    minimap.classList.add('hidden');
    gameover.classList.remove('hidden');
  }

  document.getElementById('start-button').addEventListener('click', () => onStart(selectedMap));
  document.getElementById('restart-button').addEventListener('click', () => onStart(selectedMap));
  document.getElementById('menu-button').addEventListener('click', () => {
    showMenu();
    if (onMenu) onMenu();
  });

  selectMap(selectedMap);
  return { getSelectedMap: () => selectedMap, showMenu, showGame, showGameOver };
}
