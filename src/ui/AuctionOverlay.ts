import { won } from '../game/catalog';
import { collectorById } from '../game/collectors';
import { h } from './dom';

interface Bubble {
  el: HTMLElement;
  id: string;
  until: number;
}

/** 경매장 위 HTML: 현재가 전광판, 말풍선, 결과 배너 */
export class AuctionOverlay {
  readonly root: HTMLElement;
  private readonly board: HTMLElement;
  private readonly lot: HTMLElement;
  private readonly price: HTMLElement;
  private readonly leader: HTMLElement;
  private readonly caller: HTMLElement;
  private readonly bubbles: Bubble[] = [];
  private readonly bubbleLayer: HTMLElement;
  private readonly banner: HTMLElement;
  readonly skipButton: HTMLButtonElement;
  private readonly nameTags = new Map<string, HTMLElement>();

  constructor(onSkip: () => void) {
    this.lot = h('div', { class: 'lot' });
    this.price = h('div', { class: 'board-price', 'aria-live': 'polite' });
    this.leader = h('div', { class: 'board-leader' });
    this.board = h('div', { class: 'board' }, this.lot, this.price, this.leader);
    this.caller = h('div', { class: 'caller', 'aria-live': 'polite' });
    this.bubbleLayer = h('div', { class: 'bubble-layer', 'aria-hidden': 'true' });
    this.banner = h('div', { class: 'banner', hidden: true, role: 'status' });
    this.skipButton = h('button', { class: 'btn btn-ghost skip', type: 'button', onClick: onSkip }, '빨리 보기 ▶▶');
    this.root = h('div', { class: 'auction-overlay', hidden: true }, this.board, this.caller, this.bubbleLayer, this.banner, this.skipButton);
  }

  show(title: string, start: number, bidderIds: string[]): void {
    this.root.hidden = false;
    this.banner.hidden = true;
    this.lot.textContent = `출품작 「${title}」`;
    this.price.textContent = won(start);
    this.leader.textContent = '시작가';
    this.caller.textContent = '';
    this.skipButton.hidden = false;
    for (const b of this.bubbles) b.el.remove();
    this.bubbles.length = 0;
    for (const tag of this.nameTags.values()) tag.remove();
    this.nameTags.clear();
    bidderIds.forEach((id, i) => {
      const c = collectorById(id);
      const tag = h('div', { class: 'name-tag', style: { '--c': c.look.body } }, h('span', { class: 'paddle-no' }, String(i + 1)), c.name);
      this.bubbleLayer.append(tag);
      this.nameTags.set(id, tag);
    });
  }

  hide(): void {
    this.root.hidden = true;
  }

  setPrice(price: number, leaderId: string | null): void {
    this.price.textContent = won(price);
    this.price.classList.remove('pop');
    void this.price.offsetWidth;
    this.price.classList.add('pop');
    this.leader.textContent = leaderId ? `최고 입찰: ${collectorById(leaderId).name}` : '';
    for (const [id, tag] of this.nameTags) tag.classList.toggle('leading', id === leaderId);
  }

  say(text: string): void {
    this.caller.textContent = text;
    this.caller.classList.remove('pop');
    void this.caller.offsetWidth;
    this.caller.classList.add('pop');
  }

  bubble(id: string, text: string, kind: 'love' | 'like' | 'meh' | 'dislike' | 'bid' | 'pass' | 'win', ms = 2200): void {
    const existing = this.bubbles.find((b) => b.id === id);
    if (existing) {
      existing.el.remove();
      this.bubbles.splice(this.bubbles.indexOf(existing), 1);
    }
    const el = h('div', { class: `bubble ${kind}` }, text);
    this.bubbleLayer.append(el);
    this.bubbles.push({ el, id, until: performance.now() + ms });
  }

  markOut(id: string): void {
    this.nameTags.get(id)?.classList.add('out');
  }

  showBanner(title: string, sub: string, kind: 'sold' | 'unsold'): void {
    this.banner.className = `banner ${kind}`;
    this.banner.replaceChildren(h('strong', {}, title), h('span', {}, sub));
    this.banner.hidden = false;
    this.skipButton.hidden = true;
  }

  /** 매 프레임 말풍선과 이름표를 머리 위로 이동 */
  layout(getPos: (id: string) => { x: number; y: number } | null): void {
    const now = performance.now();
    for (let i = this.bubbles.length - 1; i >= 0; i -= 1) {
      const b = this.bubbles[i];
      if (now > b.until) {
        b.el.remove();
        this.bubbles.splice(i, 1);
        continue;
      }
      const p = getPos(b.id);
      if (p) b.el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y - 34)}px) translate(-50%, -100%)`;
    }
    for (const [id, tag] of this.nameTags) {
      const p = getPos(id);
      if (p) tag.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
    }
  }
}
