/** 물감, 붓, 도구, 캔버스, 액자 — 가격과 효과 */

export interface PaintColor {
  id: string;
  name: string;
  hex: string;
  pack: string;
  /** 금·은 같은 귀한 안료 */
  precious?: boolean;
}

export interface ColorPack {
  id: string;
  name: string;
  price: number;
  fame: number;
  description: string;
}

export const COLOR_PACKS: ColorPack[] = [
  { id: 'basic', name: '기본 물감', price: 0, fame: 1, description: '모든 화가의 시작' },
  { id: 'ocean', name: '바다 물감', price: 25000, fame: 1, description: '남색, 청록, 물빛' },
  { id: 'pastel', name: '파스텔 물감', price: 30000, fame: 1, description: '분홍, 라벤더, 민트, 살구, 하늘' },
  { id: 'neon', name: '형광 물감', price: 60000, fame: 2, description: '눈이 번쩍! 형광 분홍·연두·하늘' },
  { id: 'jewel', name: '보석 안료', price: 150000, fame: 3, description: '금, 은, 루비, 에메랄드 — 귀한 안료' },
];

export const COLORS: PaintColor[] = [
  { id: 'ink', name: '먹색', hex: '#23211f', pack: 'basic' },
  { id: 'white', name: '흰색', hex: '#fbfaf5', pack: 'basic' },
  { id: 'red', name: '빨강', hex: '#d6372c', pack: 'basic' },
  { id: 'orange', name: '주황', hex: '#ec7b26', pack: 'basic' },
  { id: 'yellow', name: '노랑', hex: '#f3c530', pack: 'basic' },
  { id: 'green', name: '초록', hex: '#3d9a49', pack: 'basic' },
  { id: 'blue', name: '파랑', hex: '#2c5fc8', pack: 'basic' },
  { id: 'brown', name: '갈색', hex: '#835530', pack: 'basic' },
  { id: 'navy', name: '남색', hex: '#1c2c69', pack: 'ocean' },
  { id: 'teal', name: '청록', hex: '#1a8b8a', pack: 'ocean' },
  { id: 'aqua', name: '물빛', hex: '#5ccbdb', pack: 'ocean' },
  { id: 'pink', name: '분홍', hex: '#f3a5c0', pack: 'pastel' },
  { id: 'lavender', name: '라벤더', hex: '#b7a2e0', pack: 'pastel' },
  { id: 'mint', name: '민트', hex: '#a3dcc2', pack: 'pastel' },
  { id: 'peach', name: '살구', hex: '#f7c49c', pack: 'pastel' },
  { id: 'sky', name: '하늘', hex: '#a7d2f2', pack: 'pastel' },
  { id: 'neonpink', name: '형광 분홍', hex: '#ff2aa6', pack: 'neon' },
  { id: 'lime', name: '형광 연두', hex: '#9cff2c', pack: 'neon' },
  { id: 'cyan', name: '형광 하늘', hex: '#1ff0ff', pack: 'neon' },
  { id: 'gold', name: '금', hex: '#d6a62a', pack: 'jewel', precious: true },
  { id: 'silver', name: '은', hex: '#bfc4c9', pack: 'jewel', precious: true },
  { id: 'ruby', name: '루비', hex: '#9a1230', pack: 'jewel', precious: true },
  { id: 'emerald', name: '에메랄드', hex: '#0d7a4e', pack: 'jewel', precious: true },
];

export type ToolId = 'round' | 'flat' | 'spray' | 'glitter' | 'eraser' | 'line' | 'fill';

export interface ToolDef {
  id: ToolId;
  name: string;
  price: number;
  fame: number;
  description: string;
  kind: 'brush' | 'tool';
}

export const TOOLS: ToolDef[] = [
  { id: 'round', name: '둥근 붓', price: 0, fame: 1, description: '기본 붓', kind: 'brush' },
  { id: 'eraser', name: '지우개', price: 0, fame: 1, description: '캔버스 바탕색으로 지워요', kind: 'tool' },
  { id: 'flat', name: '납작 붓', price: 30000, fame: 1, description: '서예처럼 굵기가 변하는 붓', kind: 'brush' },
  { id: 'line', name: '직선 자', price: 20000, fame: 1, description: '반듯한 직선. 기하학 애호가가 좋아해요', kind: 'tool' },
  { id: 'fill', name: '페인트 통', price: 35000, fame: 1, description: '닫힌 영역을 한 번에 칠하기', kind: 'tool' },
  { id: 'spray', name: '에어브러시', price: 40000, fame: 2, description: '부드럽게 흩뿌리기', kind: 'brush' },
  { id: 'glitter', name: '반짝이 붓', price: 80000, fame: 2, description: '반짝반짝! 아이들과 괴짜 수집가가 열광', kind: 'brush' },
];

export interface UpgradeDef {
  id: 'mirror';
  name: string;
  price: number;
  fame: number;
  description: string;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'mirror', name: '거울 대칭 모드', price: 50000, fame: 1, description: '좌우가 똑같이 그려져요' },
];

export type CanvasSizeId = 'S' | 'M' | 'L';

export interface CanvasSize {
  id: CanvasSizeId;
  name: string;
  price: number;
  fame: number;
  multiplier: number;
  /** 3D 캔버스 크기(m) */
  width: number;
  height: number;
}

export const CANVAS_SIZES: CanvasSize[] = [
  { id: 'S', name: '소품 캔버스', price: 5000, fame: 1, multiplier: 1, width: 0.8, height: 0.6 },
  { id: 'M', name: '중형 캔버스', price: 15000, fame: 1, multiplier: 1.7, width: 1.12, height: 0.84 },
  { id: 'L', name: '대작 캔버스', price: 40000, fame: 2, multiplier: 2.4, width: 1.52, height: 1.14 },
];

export type FrameId = 'none' | 'wood' | 'modern' | 'gold';

export interface FrameDef {
  id: FrameId;
  name: string;
  price: number;
  fame: number;
  multiplier: number;
  color: string;
}

export const FRAMES: FrameDef[] = [
  { id: 'none', name: '액자 없음', price: 0, fame: 1, multiplier: 1, color: '#e9e4d8' },
  { id: 'wood', name: '원목 액자', price: 8000, fame: 1, multiplier: 1.15, color: '#8a5a33' },
  { id: 'modern', name: '알루미늄 액자', price: 20000, fame: 1, multiplier: 1.25, color: '#c9ccd0' },
  { id: 'gold', name: '금박 액자', price: 45000, fame: 2, multiplier: 1.45, color: '#c99a2e' },
];

export const PROMOTION = { id: 'promo', name: '신문 광고', price: 50000, fameXp: 45, description: '명성 +45. 소문이 퍼져요' };

export const FAME_LEVELS = [0, 100, 260, 520, 900];
export const FAME_TITLES = ['무명 화가', '동네 화가', '신진 작가', '인기 작가', '거장'];

export function fameLevel(xp: number): number {
  let level = 1;
  for (let i = 0; i < FAME_LEVELS.length; i += 1) if (xp >= FAME_LEVELS[i]) level = i + 1;
  return level;
}

export function rentFor(day: number): number {
  return 8000 + 2500 * (day - 1);
}

export const GOAL = { money: 1_000_000, day: 20 };
export const START_MONEY = 50000;

export function colorById(id: string): PaintColor {
  return COLORS.find((c) => c.id === id) ?? COLORS[0];
}

export function won(amount: number): string {
  return `₩${Math.round(amount).toLocaleString('ko-KR')}`;
}
