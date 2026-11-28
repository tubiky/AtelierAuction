import './styles.css';
import { Game } from './game/Game';

const app = document.querySelector<HTMLElement>('#app');
const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!app || !canvas) throw new Error('Missing #app or #game-canvas element.');

const game = new Game(app, canvas);
game.start();
