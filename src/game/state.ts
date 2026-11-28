import type { Features, Signature, StrokeStat } from './analysis';
import { fameLevel, START_MONEY, type CanvasSizeId, type FrameId, type ToolId } from './catalog';

export interface SoldWork {
  day: number;
  title: string;
  price: number;
  buyer: string | null;
  thumb: string;
  size: CanvasSizeId;
  frame: FrameId;
}

export interface StoredWork {
  id: string;
  title: string;
  image: string;
  size: CanvasSizeId;
  frame: FrameId;
  features: Features;
  signature: Signature;
  strokes: StrokeStat[];
  seenBy: string[];
  day: number;
}

export interface GameState {
  version: 1;
  seed: number;
  day: number;
  money: number;
  fameXp: number;
  packs: string[];
  tools: ToolId[];
  upgrades: string[];
  /** 수집가별로 알아낸 취향 라벨 (좋아함/싫어함) */
  notes: Record<string, { likes: string[]; dislikes: string[] }>;
  sold: SoldWork[];
  storage: StoredWork[];
  signatures: Signature[];
  totalEarned: number;
  bestSale: number;
  phase: 'morning' | 'studio' | 'evening';
  wonGame: boolean;
  bankrupt: boolean;
  /** 오늘 이미 그림을 경매에 올렸는지 */
  auctionedToday: boolean;
}

const KEY = 'atelier-auction:v1';

export function newState(seed = Math.floor(Math.random() * 1e9)): GameState {
  return {
    version: 1,
    seed,
    day: 1,
    money: START_MONEY,
    fameXp: 0,
    packs: ['basic'],
    tools: ['round', 'eraser'],
    upgrades: [],
    notes: {},
    sold: [],
    storage: [],
    signatures: [],
    totalEarned: 0,
    bestSale: 0,
    phase: 'morning',
    wonGame: false,
    bankrupt: false,
    auctionedToday: false,
  };
}

export function loadState(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (parsed.version !== 1) return null;
    return { ...newState(parsed.seed), ...parsed };
  } catch {
    return null;
  }
}

export function saveState(state: GameState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // 저장 공간 부족: 오래된 기록부터 줄여서 다시 시도
    state.sold = state.sold.slice(-12);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* 무시 */
    }
  }
}

export function clearState(): void {
  localStorage.removeItem(KEY);
}

export function level(state: GameState): number {
  return fameLevel(state.fameXp);
}

/** 날짜별로 같은 결과가 나오는 난수 */
export function dayRng(state: GameState, salt: number): () => number {
  let t = (state.seed ^ (state.day * 2654435761) ^ (salt * 40503)) >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function addNote(state: GameState, collectorId: string, label: string, like: boolean): boolean {
  const note = (state.notes[collectorId] ??= { likes: [], dislikes: [] });
  const list = like ? note.likes : note.dislikes;
  if (list.includes(label)) return false;
  list.push(label);
  return true;
}
