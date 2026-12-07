import './style.css';
import { Game } from './game';

const canvas = document.getElementById('scene') as HTMLCanvasElement | null;

if (!canvas) {
  throw new Error('Missing #scene canvas');
}

try {
  const game = new Game(canvas);
  game.start();
  if (import.meta.env.DEV) {
    // handy while learning: poke at window.__shardfall in the console
    (window as unknown as Record<string, unknown>).__shardfall = game;
  }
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
