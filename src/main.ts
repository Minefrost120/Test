import './styles/global.css';
import './styles/menu.css';
import './styles/office.css';
import './styles/cameras.css';
import './styles/effects.css';
import './styles/story.css';
import './styles/freeroam.css';
import { Game } from './game/Game';

const game = new Game();
void game.boot().catch((error: unknown) => {
  console.error('[nightshift] fatal error', error);
  const errorElement = document.getElementById('boot-error');
  if (errorElement) {
    errorElement.hidden = false;
    errorElement.textContent =
      error instanceof Error ? error.message : 'The game could not start in this browser.';
  }
  const status = document.getElementById('boot-status');
  if (status) status.textContent = 'STARTUP FAILED';
});
