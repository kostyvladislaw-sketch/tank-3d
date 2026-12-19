import { TANK_PRESETS } from '../game/Tank.js';

export function initGarage(container, onChange) {
  let selected = 'medium';
  try {
    const saved = localStorage.getItem('tank-warfare-tank');
    if (TANK_PRESETS[saved]) selected = saved;
  } catch (error) {
    selected = 'medium';
  }

  const buttons = Object.entries(TANK_PRESETS).map(([type, preset]) => {
    const button = document.createElement('button');
    button.className = 'tank-button';
    button.dataset.type = type;

    const icon = document.createElement('span');
    icon.textContent = preset.icon;
    const label = document.createElement('span');
    label.textContent = preset.name;

    button.append(icon, label);
    button.addEventListener('click', () => select(type));
    container.appendChild(button);
    return button;
  });

  function select(type) {
    selected = type;
    try {
      localStorage.setItem('tank-warfare-tank', type);
    } catch (error) {
      selected = type;
    }
    buttons.forEach((button) => button.classList.toggle('active', button.dataset.type === type));
    if (onChange) onChange(type);
  }

  select(selected);
  return { getSelected: () => selected, select };
}
