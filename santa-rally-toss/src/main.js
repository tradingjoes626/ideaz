import * as THREE from 'three';
import '@fontsource/black-han-sans/latin-400.css';
import '@fontsource/outfit/latin-500.css';
import '@fontsource/outfit/latin-700.css';
import '@fontsource/outfit/latin-900.css';
import { initToss } from './toss.js';
import { startGame } from './game.js';

// The game code expects the global THREE that the site version loaded from a CDN.
window.THREE = THREE;

(async () => {
  const toss = await initToss();
  const game = startGame(toss);
  toss.attach(game);
})();
