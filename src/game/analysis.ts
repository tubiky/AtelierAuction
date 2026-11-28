/** 그림 분석: 픽셀과 붓질 기록에서 수집가가 볼 특징을 뽑습니다. */

export const HUES = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink', 'dark'] as const;
export type Hue = (typeof HUES)[number];

export const HUE_NAMES: Record<Hue, string> = {
  red: '빨강', orange: '주황', yellow: '노랑', green: '초록', cyan: '청록', blue: '파랑',
  purple: '보라', pink: '분홍', dark: '어두운 색',
};

export interface StrokeStat {
  tool: string;
  colorId: string;
  precious: boolean;
  length: number;
  size: number;
}

export interface Features {
  /** 칠해진 면적 0~1 */
  coverage: number;
  /** 쓰인 색 가짓수 (대략) */
  colorCount: number;
  brightness: number;
  saturation: number;
  /** 따뜻함 -1(차가움) ~ 1(따뜻함) */
  warmth: number;
  symmetry: number;
  /** 경계선 밀도 0~1 */
  complexity: number;
  strokes: number;
  lineShare: number;
  glitterShare: number;
  preciousShare: number;
  hues: Record<Hue, number>;
  /** 최근 판 그림들과 다른 정도 0~1 */
  novelty: number;
}

export type Signature = number[];

const BG = [243, 238, 227];

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function classify(h: number, s: number, l: number): Hue | null {
  if (l < 0.2 || (l < 0.42 && s < 0.25)) return 'dark';
  if (h >= 12 && h < 50 && l < 0.4 && s > 0.2) return 'dark'; // 흙빛·갈색
  if (s < 0.18 || l > 0.93) return null; // 흰색·회색
  if (h < 12 || h >= 345) return l > 0.72 ? 'pink' : 'red';
  if (h < 42) return 'orange';
  if (h < 70) return 'yellow';
  if (h < 160) return 'green';
  if (h < 200) return 'cyan';
  if (h < 255) return 'blue';
  if (h < 290) return 'purple';
  return 'pink';
}

const W = 128;
const H = 96;

export function analyzePainting(
  source: HTMLCanvasElement,
  strokes: StrokeStat[],
  history: Signature[],
): { features: Features; signature: Signature } {
  const small = document.createElement('canvas');
  small.width = W;
  small.height = H;
  const ctx = small.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;

  const painted = new Uint8Array(W * H);
  const hueCounts: Record<Hue, number> = { red: 0, orange: 0, yellow: 0, green: 0, cyan: 0, blue: 0, purple: 0, pink: 0, dark: 0 };
  const bins = new Array(24).fill(0);
  let paintedCount = 0;
  let lightSum = 0;
  let satSum = 0;
  let whiteCount = 0;

  for (let i = 0; i < W * H; i += 1) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const dist = Math.abs(r - BG[0]) + Math.abs(g - BG[1]) + Math.abs(b - BG[2]);
    if (dist < 36) continue;
    painted[i] = 1;
    paintedCount += 1;
    const [h, s, l] = rgbToHsl(r, g, b);
    lightSum += l;
    satSum += s;
    const hue = classify(h, s, l);
    if (hue) hueCounts[hue] += 1;
    else if (l > 0.85) whiteCount += 1;
    if (s >= 0.18 && l >= 0.2 && l <= 0.93) bins[Math.floor(h / 15) % 24] += 1;
  }

  const total = W * H;
  const coverage = paintedCount / total;
  const hues = {} as Record<Hue, number>;
  for (const hue of HUES) hues[hue] = paintedCount ? hueCounts[hue] / paintedCount : 0;

  let colorCount = 0;
  for (const count of bins) if (paintedCount && count / paintedCount >= 0.03) colorCount += 1;
  if (hues.dark >= 0.05) colorCount += 1;
  if (paintedCount && whiteCount / paintedCount >= 0.05) colorCount += 1;

  const warmth = hues.red + hues.orange + hues.yellow + hues.pink * 0.5 - (hues.blue + hues.cyan + hues.green * 0.5 + hues.purple * 0.5);

  // 좌우 대칭: 한쪽이라도 칠해진 픽셀에서 거울 위치와의 색 차이
  let symDiff = 0;
  let symCount = 0;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W / 2; x += 1) {
      const a = y * W + x;
      const b = y * W + (W - 1 - x);
      if (!painted[a] && !painted[b]) continue;
      const d = Math.abs(data[a * 4] - data[b * 4]) + Math.abs(data[a * 4 + 1] - data[b * 4 + 1]) + Math.abs(data[a * 4 + 2] - data[b * 4 + 2]);
      symDiff += Math.min(1, d / 180);
      symCount += 1;
    }
  }
  const symmetry = symCount ? 1 - symDiff / symCount : 0;

  // 복잡도: 이웃 픽셀 색 차이가 큰 경계 비율
  let edges = 0;
  for (let y = 0; y < H - 1; y += 1) {
    for (let x = 0; x < W - 1; x += 1) {
      const i = (y * W + x) * 4;
      const right = i + 4;
      const down = i + W * 4;
      const dr = Math.abs(data[i] - data[right]) + Math.abs(data[i + 1] - data[right + 1]) + Math.abs(data[i + 2] - data[right + 2]);
      const dd = Math.abs(data[i] - data[down]) + Math.abs(data[i + 1] - data[down + 1]) + Math.abs(data[i + 2] - data[down + 2]);
      if (dr > 70) edges += 1;
      if (dd > 70) edges += 1;
    }
  }
  const complexity = Math.min(1, (edges / (2 * total)) * 5);

  const totalInk = strokes.reduce((s, st) => s + st.length * st.size, 0) || 1;
  const share = (pred: (s: StrokeStat) => boolean) =>
    strokes.filter(pred).reduce((s, st) => s + st.length * st.size, 0) / totalInk;
  const lineShare = strokes.length ? strokes.filter((s) => s.tool === 'line').length / strokes.length : 0;

  const features: Features = {
    coverage,
    colorCount,
    brightness: paintedCount ? lightSum / paintedCount : 0.9,
    saturation: paintedCount ? satSum / paintedCount : 0,
    warmth: Math.max(-1, Math.min(1, warmth)),
    symmetry,
    complexity,
    strokes: strokes.filter((s) => s.tool !== 'eraser').length,
    lineShare,
    glitterShare: share((s) => s.tool === 'glitter'),
    preciousShare: share((s) => s.precious && s.tool !== 'eraser'),
    hues,
    novelty: 1,
  };

  const signature: Signature = [...HUES.map((h) => hues[h]), coverage, features.brightness, symmetry, complexity];
  let minDist = Infinity;
  for (const prev of history) {
    let d = 0;
    for (let i = 0; i < signature.length; i += 1) d += Math.abs(signature[i] - (prev[i] ?? 0));
    minDist = Math.min(minDist, d);
  }
  features.novelty = history.length ? Math.max(0, Math.min(1, minDist * 1.4)) : 1;
  return { features, signature };
}
