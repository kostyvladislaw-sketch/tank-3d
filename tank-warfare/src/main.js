import { Game } from './game/Game.js';
import { initGarage } from './ui/Garage.js';
import { initMenu } from './ui/Menu.js';
import { HUD } from './ui/HUD.js';
import { Minimap } from './ui/Minimap.js';

const canvas = document.getElementById('game-canvas');
const hud = new HUD();
const minimap = new Minimap(document.getElementById('minimap'));

let garage;
let menu;

const game = new Game(canvas, {
  onStart: () => menu.showGame(),
  onMenu: () => menu.showMenu(),
  onGameOver: (result) => menu.showGameOver(result)
});

garage = initGarage(document.getElementById('garage'));
menu = initMenu({
  onStart: (mapId) => {
    game.initAudio();
    game.start({ tankType: garage.getSelected(), mapId });
  },
  onMenu: () => game.returnToMenu()
});

game.init();

function updateUI() {
  const state = game.getState();
  if (state.mode === 'playing') {
    hud.update(state);
    minimap.update(state);
  }
  requestAnimationFrame(updateUI);
}

updateUI();
