import * as THREE from 'three';
import type { StrokeStat } from '../game/analysis';
import { colorById, type ToolId } from '../game/catalog';

export const PAINT_W = 800;
export const PAINT_H = 600;
export const BG_HEX = '#f3eee3';

/** 캔버스에 그리는 엔진. Three.js 텍스처로 이젤에 표시됩니다. */
export class PaintSurface {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private undoStack: ImageData[] = [];
  private lineBase: ImageData | null = null;
  private last: { x: number; y: number } | null = null;
  private start: { x: number; y: number } | null = null;
  private current: StrokeStat | null = null;
  private rngState = 1;
  strokes: StrokeStat[] = [];
  tool: ToolId = 'round';
  colorId = 'ink';
  size = 18;
  mirror = false;
  onChange: () => void = () => undefined;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = PAINT_W;
    this.canvas.height = PAINT_H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.clear(false);
  }

  get isEmpty(): boolean {
    return this.strokes.length === 0;
  }

  clear(recordUndo = true): void {
    if (recordUndo) this.pushUndo();
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = BG_HEX;
    this.ctx.fillRect(0, 0, PAINT_W, PAINT_H);
    // 캔버스 천 질감
    this.ctx.fillStyle = 'rgba(0,0,0,0.018)';
    for (let y = 0; y < PAINT_H; y += 3) this.ctx.fillRect(0, y, PAINT_W, 1);
    for (let x = 0; x < PAINT_W; x += 3) this.ctx.fillRect(x, 0, 1, PAINT_H);
    if (!recordUndo) this.strokes = [];
    this.changed();
  }

  reset(): void {
    this.undoStack = [];
    this.strokes = [];
    this.clear(false);
  }

  loadImage(image: HTMLImageElement, strokes: StrokeStat[]): void {
    this.reset();
    this.ctx.drawImage(image, 0, 0, PAINT_W, PAINT_H);
    this.strokes = strokes.slice();
    this.changed();
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.ctx.putImageData(prev, 0, 0);
    this.strokes.pop();
    this.changed();
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  begin(x: number, y: number): void {
    this.pushUndo();
    const color = colorById(this.colorId);
    this.current = { tool: this.tool, colorId: this.colorId, precious: !!color.precious, length: 0, size: this.size };
    this.start = { x, y };
    this.last = { x, y };
    if (this.tool === 'fill') {
      this.floodFill(Math.round(x), Math.round(y), this.tool === 'fill' ? color.hex : BG_HEX);
      if (this.mirror) this.floodFill(Math.round(PAINT_W - 1 - x), Math.round(y), color.hex);
      this.current.length = 200;
      this.current.size = 60;
      this.finish();
      return;
    }
    if (this.tool === 'line') {
      this.lineBase = this.ctx.getImageData(0, 0, PAINT_W, PAINT_H);
      return;
    }
    this.stamp(x, y, x, y);
    this.changed();
  }

  move(x: number, y: number): void {
    if (!this.current || !this.last || !this.start) return;
    if (this.tool === 'line') {
      this.ctx.putImageData(this.lineBase!, 0, 0);
      this.drawLine(this.start.x, this.start.y, x, y);
      this.last = { x, y };
      this.changed();
      return;
    }
    const dist = Math.hypot(x - this.last.x, y - this.last.y);
    if (dist < 0.8) return;
    this.stamp(this.last.x, this.last.y, x, y);
    this.current.length += dist;
    this.last = { x, y };
    this.changed();
  }

  end(): void {
    if (!this.current) return;
    if (this.tool === 'line' && this.start && this.last) {
      this.current.length = Math.hypot(this.last.x - this.start.x, this.last.y - this.start.y);
      this.lineBase = null;
      if (this.current.length < 3) {
        this.undo();
        this.current = null;
        return;
      }
    }
    this.finish();
  }

  /** 붓질 중 포인터가 캔버스 밖으로 나가면 선을 끊습니다 */
  lift(): void {
    if (this.tool !== 'line') this.end();
  }

  get drawing(): boolean {
    return this.current !== null;
  }

  toDataURL(width = 400, quality = 0.82): string {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = Math.round((width * PAINT_H) / PAINT_W);
    c.getContext('2d')!.drawImage(this.canvas, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  }

  private finish(): void {
    if (this.current) {
      this.current.length = Math.max(1, this.current.length);
      this.strokes.push(this.current);
    }
    this.current = null;
    this.start = null;
    this.last = null;
    this.changed();
  }

  private pushUndo(): void {
    this.undoStack.push(this.ctx.getImageData(0, 0, PAINT_W, PAINT_H));
    if (this.undoStack.length > 20) this.undoStack.shift();
  }

  private changed(): void {
    this.texture.needsUpdate = true;
    this.onChange();
  }

  private random(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private stamp(x0: number, y0: number, x1: number, y1: number): void {
    this.paintSegment(x0, y0, x1, y1);
    if (this.mirror) this.paintSegment(PAINT_W - x0, y0, PAINT_W - x1, y1);
  }

  private drawLine(x0: number, y0: number, x1: number, y1: number): void {
    const ctx = this.ctx;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colorById(this.colorId).hex;
    ctx.lineWidth = this.size;
    ctx.lineCap = 'round';
    const draw = (a: number, b: number, c: number, d: number) => {
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      ctx.stroke();
    };
    draw(x0, y0, x1, y1);
    if (this.mirror) draw(PAINT_W - x0, y0, PAINT_W - x1, y1);
  }

  private paintSegment(x0: number, y0: number, x1: number, y1: number): void {
    const ctx = this.ctx;
    const hex = this.tool === 'eraser' ? BG_HEX : colorById(this.colorId).hex;
    const size = this.size;
    ctx.globalAlpha = 1;
    switch (this.tool) {
      case 'round':
      case 'eraser': {
        ctx.strokeStyle = hex;
        ctx.lineWidth = size;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        break;
      }
      case 'flat': {
        // 45도 기울어진 납작 붓: 진행 방향에 따라 굵기가 달라짐
        const vx = Math.cos(-Math.PI / 4) * size * 0.6;
        const vy = Math.sin(-Math.PI / 4) * size * 0.6;
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.moveTo(x0 - vx, y0 - vy);
        ctx.lineTo(x0 + vx, y0 + vy);
        ctx.lineTo(x1 + vx, y1 + vy);
        ctx.lineTo(x1 - vx, y1 - vy);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = hex;
        ctx.stroke();
        break;
      }
      case 'spray': {
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
        ctx.fillStyle = hex;
        for (let s = 0; s <= steps; s += 1) {
          const cx = x0 + ((x1 - x0) * s) / steps;
          const cy = y0 + ((y1 - y0) * s) / steps;
          const dots = Math.ceil(size * 0.9);
          for (let i = 0; i < dots; i += 1) {
            const a = this.random() * Math.PI * 2;
            const r = Math.sqrt(this.random()) * size;
            ctx.globalAlpha = 0.25 + this.random() * 0.35;
            ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.6, 1.6);
          }
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'glitter': {
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
        for (let s = 0; s <= steps; s += 1) {
          const cx = x0 + ((x1 - x0) * s) / steps;
          const cy = y0 + ((y1 - y0) * s) / steps;
          for (let i = 0; i < 3; i += 1) {
            const a = this.random() * Math.PI * 2;
            const r = this.random() * size;
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r;
            const roll = this.random();
            ctx.fillStyle = roll < 0.55 ? hex : roll < 0.8 ? '#fffbe8' : '#f4d35e';
            const star = 2 + this.random() * size * 0.18;
            ctx.beginPath();
            ctx.moveTo(px, py - star);
            ctx.lineTo(px + star * 0.3, py - star * 0.3);
            ctx.lineTo(px + star, py);
            ctx.lineTo(px + star * 0.3, py + star * 0.3);
            ctx.lineTo(px, py + star);
            ctx.lineTo(px - star * 0.3, py + star * 0.3);
            ctx.lineTo(px - star, py);
            ctx.lineTo(px - star * 0.3, py - star * 0.3);
            ctx.closePath();
            ctx.fill();
          }
        }
        break;
      }
      default:
        break;
    }
  }

  private floodFill(sx: number, sy: number, hex: string): void {
    if (sx < 0 || sy < 0 || sx >= PAINT_W || sy >= PAINT_H) return;
    const image = this.ctx.getImageData(0, 0, PAINT_W, PAINT_H);
    const data = image.data;
    const idx = (sy * PAINT_W + sx) * 4;
    const tr = data[idx];
    const tg = data[idx + 1];
    const tb = data[idx + 2];
    const fr = parseInt(hex.slice(1, 3), 16);
    const fg = parseInt(hex.slice(3, 5), 16);
    const fb = parseInt(hex.slice(5, 7), 16);
    if (Math.abs(tr - fr) + Math.abs(tg - fg) + Math.abs(tb - fb) < 8) return;
    const tol = 60;
    const match = (i: number) => Math.abs(data[i] - tr) + Math.abs(data[i + 1] - tg) + Math.abs(data[i + 2] - tb) <= tol;
    const visited = new Uint8Array(PAINT_W * PAINT_H);
    const stack = [sx, sy];
    while (stack.length) {
      const y = stack.pop()!;
      let x = stack.pop()!;
      let p = y * PAINT_W + x;
      while (x >= 0 && !visited[p] && match(p * 4)) {
        x -= 1;
        p -= 1;
      }
      x += 1;
      p += 1;
      let up = false;
      let down = false;
      while (x < PAINT_W && !visited[p] && match(p * 4)) {
        visited[p] = 1;
        data[p * 4] = fr;
        data[p * 4 + 1] = fg;
        data[p * 4 + 2] = fb;
        if (y > 0) {
          const q = p - PAINT_W;
          const ok = !visited[q] && match(q * 4);
          if (ok && !up) {
            stack.push(x, y - 1);
            up = true;
          } else if (!ok) up = false;
        }
        if (y < PAINT_H - 1) {
          const q = p + PAINT_W;
          const ok = !visited[q] && match(q * 4);
          if (ok && !down) {
            stack.push(x, y + 1);
            down = true;
          } else if (!ok) down = false;
        }
        x += 1;
        p += 1;
      }
    }
    this.ctx.putImageData(image, 0, 0);
  }
}
