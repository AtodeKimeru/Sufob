import { createRoot } from 'react-dom/client';
import { CanvasController } from './canvas/CanvasController';
import { HudRoot } from './hud/HudRoot';

const canvasRoot = document.getElementById('canvas-root');
const hudRootElement = document.getElementById('hud-root');

if (canvasRoot === null || hudRootElement === null) {
  throw new Error('SUFOB view: missing #canvas-root or #hud-root mount element');
}

const canvasController = new CanvasController();
canvasController.mount(canvasRoot);

const hudRoot = createRoot(hudRootElement);
hudRoot.render(<HudRoot />);
