import './style.css';
import { Game } from './game';
import { initNative } from './native';
import { initOffline } from './pwa';

const canvas = document.getElementById('scene') as HTMLCanvasElement | null;

if (!canvas) {
  throw new Error('Missing #scene canvas');
}

try {
  const game = new Game(canvas);
  game.start();
  initOffline();
  void initNative(game);

  // Errors thrown by click handlers (level-up cards, pause menu) never reach
  // the render loop's try/catch. Surface them too, otherwise the screen can
  // be left hidden while the run waits for a tap that will never come.
  window.addEventListener('error', (event) => {
    game.handleGlobalError(event.error ?? event.message);
  });
  window.addEventListener('unhandledrejection', (event) => {
    game.handleGlobalError(event.reason);
  });

  // A debug handle, available in production too: on a phone this is the only
  // way to inspect a stuck run from desktop remote-debugging tools.
  (window as unknown as Record<string, unknown>).__shardfall = game;
} catch (err) {
  console.error(err);
  const overlay = document.getElementById('overlay');
  if (overlay) {
    overlay.classList.add('open', 'dim');
    overlay.innerHTML = `
      <div class="panel">
        <h2>Could not start</h2>
        <p class="lead">This game needs WebGL. Try a different browser, or enable hardware
        acceleration in your browser settings.</p>
      </div>`;
  }
}
