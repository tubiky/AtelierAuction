import { roundPrice } from './valuation';

export interface Bidder {
  id: string;
  max: number;
  /** 0~1, 높을수록 빨리 입찰 */
  eagerness: number;
}

export type AuctionEvent =
  | { type: 'bid'; who: string; price: number; delay: number }
  | { type: 'drop'; who: string; delay: number }
  | { type: 'sold'; who: string; price: number; delay: number }
  | { type: 'unsold'; delay: number };

export function increment(price: number): number {
  if (price < 30000) return 1000;
  if (price < 100000) return 2000;
  if (price < 300000) return 5000;
  if (price < 1000000) return 10000;
  return 25000;
}

/**
 * 영국식(오름차순) 경매 시뮬레이션.
 * 시작가 이상을 낼 수 있는 수집가만 참여하고, 가장 높은 한도를 가진 사람이
 * 두 번째 한도 + 호가 단위 근처에서 낙찰받습니다.
 */
export function simulateAuction(bidders: Bidder[], start: number, rng: () => number): AuctionEvent[] {
  const events: AuctionEvent[] = [];
  const active = bidders.filter((b) => b.max >= start).sort((a, b) => b.eagerness - a.eagerness);
  for (const b of bidders) if (b.max < start) events.push({ type: 'drop', who: b.id, delay: 0 });
  if (!active.length) {
    events.push({ type: 'unsold', delay: 1600 });
    return events;
  }
  let price = start;
  let leader = active[0];
  events.push({ type: 'bid', who: leader.id, price, delay: 1200 });
  const dropped = new Set<string>();
  for (let guard = 0; guard < 200; guard += 1) {
    const minNext = roundPrice(price + increment(price));
    const candidates = active.filter((b) => b !== leader && !dropped.has(b.id));
    for (const b of candidates) {
      if (b.max < minNext) {
        dropped.add(b.id);
        events.push({ type: 'drop', who: b.id, delay: 300 });
      }
    }
    const willing = candidates.filter((b) => b.max >= minNext);
    if (!willing.length) break;
    // 열성도와 약간의 무작위로 다음 입찰자 결정
    willing.sort((a, b) => b.eagerness + rng() * 0.6 - (a.eagerness + rng() * 0.6));
    const bidder = willing[0];
    // 여유가 많으면 크게 올려 부르기(점프 입찰)
    const jump = (bidder.max - price) * (0.08 + rng() * 0.22);
    const next = Math.min(bidder.max, Math.max(minNext, roundPrice(price + jump)));
    leader = bidder;
    price = Math.max(minNext, roundPrice(next));
    const room = (leader.max - price) / Math.max(1, leader.max);
    const delay = 500 + (1 - leader.eagerness) * 500 + (room < 0.08 ? 700 : 0) + rng() * 300;
    events.push({ type: 'bid', who: leader.id, price, delay });
  }
  events.push({ type: 'sold', who: leader.id, price, delay: 2600 });
  return events;
}
