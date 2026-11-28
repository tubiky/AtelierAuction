import * as THREE from 'three';
import { createSeededRandom } from '../utils/random';

function make(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(c: HTMLCanvasElement, repeat?: [number, number]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

export function planks(base: [number, number, number], seed: number, repeat: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = make(512, 512);
  const rng = createSeededRandom(seed);
  const ph = 48;
  for (let row = 0; row < 512 / ph; row += 1) {
    let x = -rng() * 200;
    while (x < 512) {
      const len = 160 + rng() * 240;
      const k = 0.85 + rng() * 0.3;
      ctx.fillStyle = `rgb(${base[0] * k},${base[1] * k},${base[2] * k})`;
      ctx.fillRect(x, row * ph, len, ph);
      ctx.strokeStyle = 'rgba(30,18,8,0.16)';
      for (let g = 0; g < 6; g += 1) {
        const gy = row * ph + 5 + rng() * (ph - 10);
        ctx.lineWidth = 0.6 + rng();
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + len * 0.3, gy + rng() * 5 - 2.5, x + len * 0.7, gy + rng() * 5 - 2.5, x + len, gy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(20,12,5,0.5)';
      ctx.fillRect(x, row * ph, 2, ph);
      x += len;
    }
    ctx.fillStyle = 'rgba(20,12,5,0.55)';
    ctx.fillRect(0, row * ph, 512, 2);
  }
  return tex(c, repeat);
}

export function plaster(color: string, seed: number, repeat: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = make(256, 256);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);
  const rng = createSeededRandom(seed);
  for (let i = 0; i < 7000; i += 1) {
    const v = rng() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.05 * rng()})`;
    ctx.fillRect(rng() * 256, rng() * 256, 1 + rng() * 2, 1 + rng() * 2);
  }
  return tex(c, repeat);
}

export function curtain(): THREE.CanvasTexture {
  const [c, ctx] = make(512, 64);
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  for (let i = 0; i <= 16; i += 1) {
    grad.addColorStop(i / 16, i % 2 === 0 ? '#5e0f17' : '#9b1f2a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 64);
  return tex(c, [2, 1]);
}

export function sky(): THREE.CanvasTexture {
  const [c, ctx] = make(256, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#8fc3ec');
  g.addColorStop(0.7, '#d9ecf7');
  g.addColorStop(1, '#f3efe0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [x, y, r] of [[60, 70, 26], [90, 64, 32], [124, 74, 22], [190, 120, 18], [212, 114, 24]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7fa66a';
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.quadraticCurveTo(80, 170, 160, 210);
  ctx.quadraticCurveTo(220, 180, 256, 200);
  ctx.lineTo(256, 256);
  ctx.fill();
  return tex(c);
}

export function paddleTexture(num: number, color: string): THREE.CanvasTexture {
  const [c, ctx] = make(128, 128);
  ctx.fillStyle = '#fbf7ec';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = '#1d1b18';
  ctx.font = 'bold 62px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 68);
  return tex(c);
}

export function signTexture(text: string): THREE.CanvasTexture {
  const [c, ctx] = make(512, 96);
  ctx.fillStyle = '#1c1410';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#c99a2e';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.fillStyle = '#e8c56a';
  ctx.font = 'bold 44px "Apple SD Gothic Neo", "Malgun Gothic", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50);
  return tex(c);
}
