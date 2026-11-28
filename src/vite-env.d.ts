/// <reference types="vite/client" />

interface ThreeGameDiagnostics {
  frame: number;
  phase: string;
  scene: string;
  day: number;
  money: number;
  strokes: number;
  renderer: { calls: number; triangles: number; geometries: number; textures: number };
  canvas: { clientWidth: number; clientHeight: number; width: number; height: number };
}

interface ThreeGameTestHooks {
  seed(value: number): void | Promise<void>;
  setState(name: string): { state: string } | Promise<{ state: string }>;
  setPausedForScreenshot(paused: boolean): void | Promise<void>;
  setReducedMotion(enabled: boolean): void | Promise<void>;
  hideDebugUi(hidden: boolean): void | Promise<void>;
}

interface AtelierDevHooks {
  state(): import('./game/state').GameState;
  phase(): string;
  give(money: number, fameXp?: number): void;
  canvasPoint(u: number, v: number): { x: number; y: number };
  analyze(): import('./game/analysis').Features;
  appraiseAll(): { id: string; score: number; value: number; reaction: string }[];
  speed(s: number): void;
  unlockAll(): void;
  lastResult(): { sold: boolean; price: number; buyer: string | null } | null;
}

interface Window {
  __THREE_GAME_DIAGNOSTICS__?: ThreeGameDiagnostics;
  __THREE_GAME_TEST_HOOKS__?: ThreeGameTestHooks;
  __AA__?: AtelierDevHooks;
}
