import type { FrameId, CanvasSizeId } from './catalog';
import type { Features, Hue } from './analysis';

type NumericFeature = 'coverage' | 'colorCount' | 'brightness' | 'saturation' | 'warmth' | 'symmetry'
  | 'complexity' | 'strokes' | 'lineShare' | 'glitterShare' | 'preciousShare' | 'novelty';

export type TasteRule =
  | { kind: 'target'; feature: NumericFeature; target: number; tol: number; w: number; label: string; good: string; bad: string }
  | { kind: 'hue'; hue: Hue | Hue[]; w: number; label: string; good: string; bad: string; dislike?: boolean };

export interface Look {
  body: string;
  skin: string;
  hair: string;
  accessory: 'sailor' | 'beret' | 'bun' | 'propeller' | 'tophat' | 'glasses' | 'shades' | 'flower' | 'mask';
}

export interface CollectorDef {
  id: string;
  name: string;
  title: string;
  /** 명성 1일 때 기준 예산 */
  budget: number;
  fame: number;
  /** 참석 확률 가중치 */
  weight: number;
  rules: TasteRule[];
  frames?: FrameId[];
  sizes?: CanvasSizeId[];
  look: Look;
  greet: string;
  win: string;
}

export const COLLECTORS: CollectorDef[] = [
  {
    id: 'haewon',
    name: '해원',
    title: '바다 수집가',
    budget: 60000,
    fame: 1,
    weight: 1.2,
    rules: [
      { kind: 'hue', hue: ['blue', 'cyan'], w: 3, label: '파랑·청록', good: '이 푸른빛… 파도 소리가 들려요.', bad: '바다색이 하나도 없네요.' },
      { kind: 'target', feature: 'complexity', target: 0.25, tol: 0.3, w: 1.2, label: '차분한 그림', good: '차분해서 좋아요.', bad: '너무 어지러워요.' },
      { kind: 'target', feature: 'coverage', target: 0.6, tol: 0.4, w: 1, label: '넉넉히 칠한 그림', good: '화면이 꽉 차 있네요.', bad: '조금 비어 보여요.' },
    ],
    frames: ['wood'],
    look: { body: '#2f6fb0', skin: '#f1c9a5', hair: '#2b2522', accessory: 'sailor' },
    greet: '오늘은 바다 같은 그림이 있을까요?',
    win: '내 서재에 걸어야지!',
  },
  {
    id: 'marco',
    name: '마르코',
    title: '정열의 수집가',
    budget: 70000,
    fame: 1,
    weight: 1.2,
    rules: [
      { kind: 'hue', hue: ['red', 'orange'], w: 3, label: '빨강·주황', good: '불타는 빨강! 브라보!', bad: '열정이 부족해… 빨강이 없잖아.' },
      { kind: 'target', feature: 'saturation', target: 0.85, tol: 0.4, w: 1.4, label: '진한 색', good: '색이 살아 있어!', bad: '색이 너무 흐릿해.' },
      { kind: 'target', feature: 'strokes', target: 40, tol: 35, w: 1, label: '붓질이 많은 그림', good: '힘찬 붓질이 느껴져!', bad: '붓질이 너무 적어.' },
    ],
    look: { body: '#b8322a', skin: '#e8b58e', hair: '#1d1a18', accessory: 'beret' },
    greet: '가슴을 뛰게 하는 그림을 보여줘!',
    win: '이 열정, 내가 가져가겠어!',
  },
  {
    id: 'sophia',
    name: '소피아',
    title: '미니멀리스트',
    budget: 80000,
    fame: 1,
    weight: 1,
    rules: [
      { kind: 'target', feature: 'coverage', target: 0.14, tol: 0.2, w: 2.4, label: '여백이 많은 그림', good: '여백이 숨을 쉬네요.', bad: '너무 빽빽해요. 덜어내세요.' },
      { kind: 'target', feature: 'colorCount', target: 1.5, tol: 2.5, w: 1.6, label: '색이 적은 그림', good: '절제된 색, 완벽해요.', bad: '색이 너무 많아요.' },
      { kind: 'target', feature: 'symmetry', target: 0.9, tol: 0.4, w: 1, label: '균형 잡힌 그림', good: '균형이 아름다워요.', bad: '균형이 흐트러졌어요.' },
    ],
    frames: ['modern'],
    look: { body: '#ececec', skin: '#f4d6bd', hair: '#111111', accessory: 'bun' },
    greet: '적을수록 좋아요.',
    win: '이 고요함… 제 거예요.',
  },
  {
    id: 'haneul',
    name: '하늘',
    title: '꼬마 수집가',
    budget: 30000,
    fame: 1,
    weight: 1.1,
    rules: [
      { kind: 'hue', hue: ['yellow', 'pink'], w: 2, label: '노랑·분홍', good: '와! 노랗고 분홍분홍해!', bad: '알록달록한 게 없어…' },
      { kind: 'target', feature: 'brightness', target: 0.65, tol: 0.3, w: 1.5, label: '밝은 그림', good: '엄청 밝아!', bad: '너무 어두워서 무서워…' },
      { kind: 'target', feature: 'colorCount', target: 6, tol: 4, w: 1.2, label: '알록달록한 그림', good: '색깔이 엄청 많아!', bad: '색깔이 더 많으면 좋겠다.' },
      { kind: 'target', feature: 'glitterShare', target: 0.4, tol: 0.4, w: 1.5, label: '반짝이', good: '반짝반짝해!!', bad: '반짝이가 있으면 좋겠다…' },
    ],
    look: { body: '#f2b632', skin: '#f6d2b3', hair: '#4a2e1c', accessory: 'propeller' },
    greet: '용돈 모아서 왔어요!',
    win: '아싸! 내 방에 걸 거야!',
  },
  {
    id: 'demont',
    name: '드 몽 백작',
    title: '고전파',
    budget: 150000,
    fame: 2,
    weight: 1,
    rules: [
      { kind: 'hue', hue: 'dark', w: 2.4, label: '어둡고 깊은 색', good: '깊고 그윽한 어둠이로군.', bad: '가볍군. 깊이가 없어.' },
      { kind: 'target', feature: 'coverage', target: 0.85, tol: 0.35, w: 1.4, label: '빈틈없는 그림', good: '빈틈이 없어 훌륭하네.', bad: '캔버스가 비어 있잖나.' },
      { kind: 'target', feature: 'preciousShare', target: 0.3, tol: 0.3, w: 1.6, label: '금·은 안료', good: '금빛 안료라니, 품격이 있군!', bad: '귀한 안료는 안 썼나?' },
      { kind: 'hue', hue: ['pink', 'cyan'], w: 1, label: '요란한 색은 싫어함', good: '요란하지 않아 좋군.', bad: '천박한 색이 보이는군.', dislike: true },
    ],
    frames: ['gold'],
    look: { body: '#3a2a4a', skin: '#efd2bb', hair: '#d9d4cc', accessory: 'tophat' },
    greet: '흠, 고전의 품격을 보여 주게.',
    win: '내 성의 복도에 어울리겠군.',
  },
  {
    id: 'lee',
    name: '리 박사',
    title: '기하학자',
    budget: 110000,
    fame: 2,
    weight: 1,
    rules: [
      { kind: 'target', feature: 'symmetry', target: 0.95, tol: 0.35, w: 2.6, label: '좌우 대칭', good: '대칭이 완벽하군요!', bad: '대칭이 아니라 불편합니다.' },
      { kind: 'target', feature: 'lineShare', target: 0.6, tol: 0.6, w: 1.6, label: '반듯한 직선', good: '직선이 아름답습니다.', bad: '직선이 하나도 없군요.' },
      { kind: 'target', feature: 'complexity', target: 0.35, tol: 0.35, w: 1, label: '정돈된 그림', good: '정돈되어 있어요.', bad: '너무 어수선합니다.' },
    ],
    frames: ['modern'],
    look: { body: '#4f6b5a', skin: '#f0cfa8', hair: '#5c5c5c', accessory: 'glasses' },
    greet: '질서와 대칭을 기대합니다.',
    win: '연구실에 걸어 두겠습니다.',
  },
  {
    id: 'elena',
    name: '엘레나',
    title: '자연주의자',
    budget: 120000,
    fame: 2,
    weight: 1,
    rules: [
      { kind: 'hue', hue: ['green', 'cyan'], w: 2, label: '숲과 하늘 색', good: '숲 냄새가 나요.', bad: '자연의 색이 없네요.' },
      { kind: 'hue', hue: 'dark', w: 0.8, label: '흙빛', good: '흙빛이 따뜻해요.', bad: '대지가 느껴지지 않아요.' },
      { kind: 'target', feature: 'symmetry', target: 0.45, tol: 0.4, w: 1.2, label: '자연스러운 비대칭', good: '자연스러워서 좋아요.', bad: '너무 인공적이에요.' },
      { kind: 'target', feature: 'coverage', target: 0.6, tol: 0.35, w: 1, label: '적당히 칠한 그림', good: '풍성해요.', bad: '조금 허전해요.' },
    ],
    frames: ['wood'],
    look: { body: '#6f9a4a', skin: '#e9c3a0', hair: '#a8622f', accessory: 'flower' },
    greet: '자연을 담은 그림을 찾고 있어요.',
    win: '정원 온실에 걸 거예요.',
  },
  {
    id: 'jihoon',
    name: '지훈 회장',
    title: '맥시멀리스트',
    budget: 190000,
    fame: 3,
    weight: 0.9,
    rules: [
      { kind: 'target', feature: 'colorCount', target: 9, tol: 6, w: 2, label: '색이 아주 많은 그림', good: '화려해! 더 화려하게!', bad: '심심하군. 색을 더 쓰게.' },
      { kind: 'target', feature: 'coverage', target: 0.95, tol: 0.4, w: 1.5, label: '꽉 채운 그림', good: '꽉 찼군! 마음에 들어.', bad: '빈 곳이 아깝군.' },
      { kind: 'target', feature: 'complexity', target: 0.75, tol: 0.5, w: 1.3, label: '복잡한 그림', good: '볼거리가 넘쳐!', bad: '단조로워.' },
    ],
    sizes: ['L'],
    look: { body: '#1f1f24', skin: '#ecc39d', hair: '#151515', accessory: 'shades' },
    greet: '돈은 얼마든지 있네. 크고 화려하게!',
    win: '로비에 걸어 두지! 하하!',
  },
  {
    id: 'mrx',
    name: '미스터 X',
    title: '전설의 컬렉터',
    budget: 380000,
    fame: 4,
    weight: 0.6,
    rules: [
      { kind: 'target', feature: 'novelty', target: 1, tol: 0.6, w: 2.4, label: '새로운 스타일', good: '처음 보는 그림이군…', bad: '어디서 본 듯한 그림이야.' },
      { kind: 'target', feature: 'glitterShare', target: 0.25, tol: 0.3, w: 1, label: '반짝이', good: '반짝임 속의 비밀…', bad: '빛이 부족해.' },
      { kind: 'target', feature: 'preciousShare', target: 0.25, tol: 0.3, w: 1, label: '귀한 안료', good: '금빛… 좋군.', bad: '귀함이 없어.' },
      { kind: 'target', feature: 'coverage', target: 0.55, tol: 0.4, w: 0.8, label: '알맞은 면적', good: '균형 있는 면적이야.', bad: '면적이 아쉬워.' },
    ],
    sizes: ['L'],
    look: { body: '#101014', skin: '#d9b896', hair: '#0b0b0b', accessory: 'mask' },
    greet: '……',
    win: '…거래 완료.',
  },
];

export function collectorById(id: string): CollectorDef {
  return COLLECTORS.find((c) => c.id === id)!;
}

/** 규칙 하나의 만족도 0~1 */
export function ruleScore(rule: TasteRule, f: Features): number {
  if (rule.kind === 'hue') {
    const hues = Array.isArray(rule.hue) ? rule.hue : [rule.hue];
    const share = hues.reduce((s, h) => s + f.hues[h], 0) * Math.min(1, f.coverage / 0.15);
    const s = Math.min(1, share / 0.35);
    return rule.dislike ? 1 - s : s;
  }
  const value = f[rule.feature];
  return Math.max(0, 1 - Math.abs(value - rule.target) / rule.tol);
}
