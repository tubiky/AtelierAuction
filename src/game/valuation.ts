import { HUE_NAMES, type Features, type Hue } from './analysis';
import { CANVAS_SIZES, FRAMES, type CanvasSizeId, type FrameId } from './catalog';
import { ruleScore, type CollectorDef, type TasteRule } from './collectors';

export interface Trend {
  id: string;
  label: string;
  bonus(f: Features): number;
}

const hueTrend = (hue: Hue): Trend => ({
  id: `hue-${hue}`,
  label: `${HUE_NAMES[hue]} 그림이 유행`,
  bonus: (f) => Math.min(1, (f.hues[hue] * Math.min(1, f.coverage / 0.15)) / 0.3),
});

export const TRENDS: Trend[] = [
  hueTrend('red'), hueTrend('yellow'), hueTrend('green'), hueTrend('blue'), hueTrend('purple'), hueTrend('pink'),
  { id: 'symmetry', label: '대칭 그림이 유행', bonus: (f) => Math.max(0, (f.symmetry - 0.6) / 0.35) },
  { id: 'colorful', label: '알록달록한 그림이 유행', bonus: (f) => Math.min(1, f.colorCount / 8) },
  { id: 'minimal', label: '여백의 미가 유행', bonus: (f) => (f.coverage > 0.02 && f.coverage < 0.3 ? 1 : 0) },
  { id: 'dark', label: '어두운 그림이 유행', bonus: (f) => Math.min(1, f.hues.dark / 0.4) },
];

export function trendById(id: string): Trend {
  return TRENDS.find((t) => t.id === id) ?? TRENDS[0];
}

export interface AppraiseContext {
  fameLevel: number;
  size: CanvasSizeId;
  frame: FrameId;
  trend: Trend;
  seenBefore: boolean;
}

export interface Appraisal {
  collectorId: string;
  score: number;
  value: number;
  best: TasteRule;
  bestScore: number;
  worst: TasteRule;
  worstScore: number;
  reaction: string;
  mood: 'love' | 'like' | 'meh' | 'dislike';
}

export function appraise(c: CollectorDef, f: Features, ctx: AppraiseContext): Appraisal {
  let sum = 0;
  let weight = 0;
  let best = c.rules[0];
  let bestValue = -1;
  let bestScore = 0;
  let worst = c.rules[0];
  let worstScore = 2;
  for (const rule of c.rules) {
    const s = ruleScore(rule, f);
    sum += s * rule.w;
    weight += rule.w;
    if (s * rule.w > bestValue) {
      bestValue = s * rule.w;
      best = rule;
      bestScore = s;
    }
    if (s < worstScore) {
      worstScore = s;
      worst = rule;
    }
  }
  let score = weight ? sum / weight : 0;
  const blank = f.coverage < 0.02;
  if (blank) score = c.id === 'sophia' ? 0.35 : 0.03;

  const size = CANVAS_SIZES.find((s) => s.id === ctx.size)!;
  const frame = FRAMES.find((fr) => fr.id === ctx.frame)!;
  const fameMult = 1 + 0.4 * (ctx.fameLevel - 1);
  const frameLike = c.frames?.includes(ctx.frame) ? 1.15 : 1;
  const sizeLike = c.sizes?.includes(ctx.size) ? 1.25 : 1;
  const trendMult = 1 + 0.3 * ctx.trend.bonus(f);
  const seen = ctx.seenBefore ? 0.82 : 1;
  const value = c.budget * fameMult * size.multiplier * frame.multiplier * frameLike * sizeLike * trendMult * seen *
    (0.1 + 1.3 * Math.pow(score, 1.6));

  let reaction: string;
  let mood: Appraisal['mood'];
  if (blank) {
    reaction = c.id === 'sophia' ? '텅 빈 캔버스… 개념 미술인가요?' : '아무것도 안 그렸잖아요?';
    mood = c.id === 'sophia' ? 'meh' : 'dislike';
  } else if (score >= 0.7) {
    reaction = best.good;
    mood = 'love';
  } else if (score >= 0.45) {
    reaction = worstScore < 0.3 ? `${best.good} 하지만… ${worst.bad}` : best.good;
    mood = 'like';
  } else if (score >= 0.25) {
    reaction = worst.bad;
    mood = 'meh';
  } else {
    reaction = worst.bad;
    mood = 'dislike';
  }
  return { collectorId: c.id, score, value, best, bestScore, worst, worstScore, reaction, mood };
}

/** 금액 단위 맞추기 */
export function roundPrice(value: number): number {
  if (value < 20000) return Math.round(value / 500) * 500;
  if (value < 200000) return Math.round(value / 1000) * 1000;
  return Math.round(value / 5000) * 5000;
}
