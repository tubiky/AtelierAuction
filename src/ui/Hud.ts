import { FAME_LEVELS, FAME_TITLES, GOAL, fameLevel, rentFor, won } from '../game/catalog';
import type { GameState } from '../game/state';
import { h } from './dom';

export interface HudHandlers {
  onGallery(): void;
  onHelp(): void;
  onMenu(): void;
}

export class Hud {
  readonly root: HTMLElement;
  readonly toasts: HTMLElement;
  private readonly day: HTMLElement;
  private readonly money: HTMLElement;
  private readonly fame: HTMLElement;
  private readonly goal: HTMLElement;
  private readonly goalBar: HTMLElement;
  private lastMoney = -1;

  constructor(handlers: HudHandlers) {
    this.day = h('div', { class: 'hud-day' });
    this.money = h('div', { class: 'hud-money', 'aria-live': 'polite' });
    this.fame = h('div', { class: 'hud-fame' });
    this.goalBar = h('span', { class: 'goal-fill' });
    this.goal = h('div', { class: 'hud-goal' });
    this.root = h(
      'header',
      { class: 'hud' },
      h('div', { class: 'hud-brand' }, h('strong', {}, '아틀리에 옥션'), this.day),
      h('div', { class: 'hud-stats' }, this.money, this.fame, h('div', { class: 'goal-wrap' }, this.goal, h('span', { class: 'goal-track' }, this.goalBar))),
      h(
        'div',
        { class: 'hud-actions' },
        h('button', { class: 'hud-btn', type: 'button', onClick: handlers.onGallery }, '갤러리'),
        h('button', { class: 'hud-btn', type: 'button', onClick: handlers.onHelp }, '도움말'),
        h('button', { class: 'hud-btn', type: 'button', onClick: handlers.onMenu }, '메뉴'),
      ),
    );
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
  }

  update(state: GameState): void {
    const lvl = fameLevel(state.fameXp);
    const next = FAME_LEVELS[lvl] ?? null;
    const prev = FAME_LEVELS[lvl - 1];
    const progress = next ? (state.fameXp - prev) / (next - prev) : 1;
    this.day.textContent = state.day <= GOAL.day ? `${state.day}일차 / ${GOAL.day}일` : `${state.day}일차 · 무한 모드`;
    this.money.textContent = won(state.money);
    if (this.lastMoney >= 0 && state.money !== this.lastMoney) {
      this.money.classList.remove('up', 'down');
      void this.money.offsetWidth;
      this.money.classList.add(state.money > this.lastMoney ? 'up' : 'down');
    }
    this.lastMoney = state.money;
    this.fame.replaceChildren(
      h('span', { class: 'stars', 'aria-label': `명성 ${lvl}단계` }, '★'.repeat(lvl) + '☆'.repeat(5 - lvl)),
      h('span', { class: 'fame-title' }, FAME_TITLES[lvl - 1]),
      h('span', { class: 'fame-track', title: next ? `다음 단계까지 ${next - state.fameXp}` : '최고 단계' }, h('span', { class: 'fame-fill', style: { width: `${Math.round(progress * 100)}%` } })),
    );
    const pct = Math.min(1, state.money / GOAL.money);
    this.goal.textContent = state.wonGame ? '목표 달성!' : `목표 ${won(GOAL.money)} · 오늘 월세 ${won(rentFor(state.day))}`;
    this.goalBar.style.width = `${Math.round(pct * 100)}%`;
  }

  toast(text: string, kind: 'info' | 'good' | 'bad' = 'info', ms = 3000): void {
    const el = h('div', { class: `toast ${kind}` }, text);
    this.toasts.append(el);
    window.setTimeout(() => {
      el.classList.add('leaving');
      window.setTimeout(() => el.remove(), 300);
    }, ms);
  }
}
