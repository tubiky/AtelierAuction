import {
  CANVAS_SIZES, COLORS, COLOR_PACKS, FAME_TITLES, FRAMES, GOAL, PROMOTION, TOOLS, UPGRADES,
  fameLevel, rentFor, won, type CanvasSizeId, type FrameId,
} from '../game/catalog';
import { collectorById } from '../game/collectors';
import type { GameState, StoredWork } from '../game/state';
import type { Trend } from '../game/valuation';
import { h } from './dom';

type Node_ = Node | null | false | undefined;

export interface ShopItem {
  key: string;
  name: string;
  description: string;
  price: number;
  fame: number;
  owned: boolean;
  swatches?: string[];
}

export class Dialogs {
  readonly root: HTMLElement;
  private readonly panel: HTMLElement;
  private dismissable = true;
  private onClose: (() => void) | null = null;

  constructor() {
    this.panel = h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
    this.root = h('div', { class: 'backdrop', hidden: true }, this.panel);
    this.root.addEventListener('pointerdown', (e) => {
      if (e.target === this.root && this.dismissable) this.close();
    });
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.dismissable) this.close();
      if (e.key === 'Tab') this.trap(e);
    });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    const cb = this.onClose;
    this.onClose = null;
    cb?.();
  }

  private open(variant: string, label: string, dismissable: boolean, children: Node_[], onClose?: () => void): void {
    this.dismissable = dismissable;
    this.onClose = onClose ?? null;
    this.panel.className = `dialog ${variant}`;
    this.panel.setAttribute('aria-label', label);
    const nodes = children.filter((c): c is Node => !!c);
    if (dismissable) nodes.unshift(h('button', { class: 'icon-btn dialog-close', type: 'button', 'aria-label': '닫기', onClick: () => this.close() }, '✕'));
    this.panel.replaceChildren(...nodes);
    this.panel.scrollTop = 0;
    this.root.hidden = false;
    requestAnimationFrame(() => {
      const first = this.panel.querySelector<HTMLElement>('.btn-primary:not([disabled]), input, .btn:not([disabled])');
      (first ?? this.panel).focus({ preventScroll: true });
    });
  }

  private trap(e: KeyboardEvent): void {
    const items = [...this.panel.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex="0"]')];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ───────── 타이틀 ───────── */

  title(hasSave: boolean, onNew: () => void, onContinue: () => void): void {
    this.open('title', '아틀리에 옥션', false, [
      h('p', { class: 'eyebrow' }, 'Three.js 그림 경매 게임'),
      h('h1', {}, '아틀리에 옥션'),
      h('p', { class: 'lead' }, '직접 그린 그림을 경매에 올려, 취향 까다로운 수집가들에게 비싸게 팔아 보세요.'),
      h(
        'ol',
        { class: 'steps' },
        h('li', {}, h('strong', {}, '아침'), ' 신문에서 오늘의 유행과 참석할 수집가를 확인'),
        h('li', {}, h('strong', {}, '작업실'), ' 이젤의 캔버스에 마우스로 그리기'),
        h('li', {}, h('strong', {}, '경매'), ' 액자와 시작가를 정하고 입찰 경쟁 지켜보기'),
        h('li', {}, h('strong', {}, '저녁'), ' 월세를 내고, 번 돈으로 물감·붓·액자 사기'),
      ),
      h('p', { class: 'goal-line' }, `${GOAL.day}일 안에 ${won(GOAL.money)}을 모으면 전설의 화가! 월세를 못 내면 파산이에요.`),
      h(
        'div',
        { class: 'actions' },
        hasSave ? h('button', { class: 'btn btn-primary', type: 'button', onClick: () => { this.close(); onContinue(); } }, '이어하기') : null,
        h('button', { class: `btn ${hasSave ? 'btn-ghost' : 'btn-primary'}`, type: 'button', onClick: () => {
          if (hasSave && !window.confirm('저장된 게임을 지우고 새로 시작할까요?')) return;
          this.close();
          onNew();
        } }, '새 게임'),
      ),
    ]);
  }

  /* ───────── 아침 신문 ───────── */

  morning(
    state: GameState,
    trend: Trend,
    collectors: string[],
    onPaint: (size: CanvasSizeId) => void,
    onResell: (work: StoredWork) => void,
  ): void {
    const lvl = fameLevel(state.fameXp);
    const sizeButtons = CANVAS_SIZES.map((size) => {
      const locked = lvl < size.fame;
      const free = size.id === 'S' && state.money < size.price;
      const affordable = free || state.money >= size.price;
      return h(
        'button',
        {
          class: 'choice',
          type: 'button',
          disabled: locked || !affordable,
          onClick: () => {
            this.close();
            onPaint(size.id);
          },
        },
        h('span', { class: `canvas-icon size-${size.id}` }),
        h('strong', {}, size.name),
        h('span', { class: 'price' }, locked ? `명성 ${size.fame}단계 필요` : free ? '외상(무료)' : won(size.price)),
        h('small', {}, `가격 ×${size.multiplier}`),
      );
    });

    this.open('morning', `${state.day}일차 아침`, false, [
      h('div', { class: 'paper-head' }, h('span', {}, `제${state.day}호`), h('strong', {}, '아트 데일리'), h('span', {}, `오늘 월세 ${won(rentFor(state.day))}`)),
      h('h2', { class: 'headline' }, `오늘의 유행: ${trend.label.replace(' 그림이 유행', '').replace('이 유행', '')}`),
      h('p', { class: 'sub' }, `${trend.label}입니다. 유행에 맞추면 모든 수집가가 조금 더 비싸게 삽니다.`),
      h('h3', {}, '오늘 경매장에 올 수집가'),
      h(
        'div',
        { class: 'collector-cards' },
        collectors.map((id) => {
          const c = collectorById(id);
          const note = state.notes[id];
          return h(
            'div',
            { class: 'collector-card', style: { '--c': c.look.body } },
            h('span', { class: 'avatar big' }, c.name.slice(0, 1)),
            h('strong', {}, c.name),
            h('span', { class: 'ctitle' }, c.title),
            h('q', {}, c.greet),
            h(
              'p',
              { class: 'notes' },
              note && (note.likes.length || note.dislikes.length)
                ? [note.likes.length ? `좋아함: ${note.likes.join(', ')}` : '', note.dislikes.length ? `싫어함: ${note.dislikes.join(', ')}` : '']
                    .filter(Boolean)
                    .join(' / ')
                : '취향 미확인 — 경매에서 반응을 보며 알아내세요',
            ),
          );
        }),
      ),
      h('h3', {}, '캔버스 고르기'),
      h('div', { class: 'choices' }, sizeButtons),
      state.storage.length
        ? h(
            'div',
            { class: 'storage' },
            h('h3', {}, '창고의 그림 다시 경매하기'),
            h(
              'div',
              { class: 'storage-list' },
              state.storage.map((work) =>
                h(
                  'button',
                  { class: 'storage-item', type: 'button', onClick: () => { this.close(); onResell(work); } },
                  h('img', { src: work.image, alt: work.title }),
                  h('span', {}, work.title),
                ),
              ),
            ),
          )
        : null,
    ]);
  }

  /* ───────── 경매 준비 ───────── */

  prep(
    state: GameState,
    defaultTitle: string,
    thumb: string,
    estimate: (frame: FrameId) => [number, number],
    onStart: (title: string, frame: FrameId, start: number) => void,
    onBack: (() => void) | null,
  ): void {
    const lvl = fameLevel(state.fameXp);
    let frame: FrameId = 'none';
    const titleInput = h('input', { type: 'text', id: 'work-title', maxlength: '24', value: defaultTitle, autocomplete: 'off' });
    const estimateEl = h('p', { class: 'estimate' });
    const startInput = h('input', { type: 'range', id: 'start-price', min: '1000', max: '100000', step: '1000', value: '5000' });
    const startLabel = h('output', { for: 'start-price', class: 'start-value' });
    const costLine = h('p', { class: 'cost-line' });
    const frameButtons = h('div', { class: 'choices frames', role: 'radiogroup', 'aria-label': '액자' });

    const refresh = () => {
      const [lo, hi] = estimate(frame);
      const max = Math.max(20000, Math.ceil((hi * 1.6) / 1000) * 1000);
      startInput.max = String(max);
      startInput.step = max > 200000 ? '5000' : '1000';
      if (Number(startInput.value) > max) startInput.value = String(max);
      estimateEl.innerHTML = `감정사 의견: <strong>${won(lo)} ~ ${won(hi)}</strong>`;
      startLabel.textContent = won(Number(startInput.value));
      const f = FRAMES.find((x) => x.id === frame)!;
      costLine.textContent = f.price ? `액자 비용 ${won(f.price)}이 바로 빠져요.` : '';
      frameButtons.replaceChildren(
        ...FRAMES.map((fr) => {
          const locked = lvl < fr.fame;
          const affordable = state.money >= fr.price;
          return h(
            'button',
            {
              class: `choice frame-choice${frame === fr.id ? ' active' : ''}`,
              type: 'button',
              role: 'radio',
              'aria-checked': String(frame === fr.id),
              disabled: locked || !affordable,
              onClick: () => {
                frame = fr.id;
                refresh();
              },
            },
            h('span', { class: `frame-swatch frame-${fr.id}` }),
            h('strong', {}, fr.name),
            h('span', { class: 'price' }, locked ? `명성 ${fr.fame}단계` : fr.price ? won(fr.price) : '무료'),
            h('small', {}, `×${fr.multiplier}`),
          );
        }),
      );
    };
    startInput.addEventListener('input', refresh);

    this.open('prep', '경매 준비', false, [
      h('h2', {}, '경매 준비'),
      h(
        'div',
        { class: 'prep-grid' },
        h('img', { class: 'prep-thumb', src: thumb, alt: '완성한 그림' }),
        h('div', {}, h('label', { class: 'field', for: 'work-title' }, '작품 제목', titleInput), estimateEl),
      ),
      h('h3', {}, '액자'),
      frameButtons,
      costLine,
      h('h3', {}, '시작가'),
      h('div', { class: 'start-row' }, startInput, startLabel),
      h('p', { class: 'hint' }, '시작가보다 높게 부를 수 있는 수집가만 입찰해요. 너무 높으면 유찰, 너무 낮으면 경쟁자가 한 명일 때 시작가에 팔려요.'),
      h(
        'div',
        { class: 'actions' },
        h('button', { class: 'btn btn-primary', type: 'button', onClick: () => {
          this.close();
          onStart(titleInput.value.trim() || defaultTitle, frame, Number(startInput.value));
        } }, '경매장으로'),
        onBack ? h('button', { class: 'btn btn-ghost', type: 'button', onClick: () => { this.close(); onBack(); } }, '더 그리기') : null,
      ),
    ]);
    const [lo] = estimate('none');
    startInput.value = String(Math.max(1000, Math.round((lo * 0.5) / 1000) * 1000));
    refresh();
  }

  /* ───────── 결산 ───────── */

  result(lines: { label: string; value: string; kind?: 'plus' | 'minus' | 'total' }[], notes: string[], fameUp: string | null, onNext: () => void): void {
    this.open('result', '오늘의 결산', false, [
      h('h2', {}, '오늘의 결산'),
      h('dl', { class: 'ledger' }, lines.map((l) => h('div', { class: l.kind ?? '' }, h('dt', {}, l.label), h('dd', {}, l.value)))),
      fameUp ? h('p', { class: 'fame-up' }, fameUp) : null,
      notes.length ? h('div', { class: 'learned' }, h('h3', {}, '새로 알게 된 취향'), h('ul', {}, notes.map((n) => h('li', {}, n)))) : null,
      h('div', { class: 'actions' }, h('button', { class: 'btn btn-primary', type: 'button', onClick: () => { this.close(); onNext(); } }, '화방(상점)으로')),
    ]);
  }

  /* ───────── 상점 ───────── */

  shop(state: GameState, onBuy: (key: string) => void, onNextDay: () => void): void {
    const lvl = fameLevel(state.fameXp);
    const items: { group: string; list: ShopItem[] }[] = [
      {
        group: '물감',
        list: COLOR_PACKS.filter((p) => p.price > 0).map((p) => ({
          key: `pack:${p.id}`, name: p.name, description: p.description, price: p.price, fame: p.fame,
          owned: state.packs.includes(p.id), swatches: COLORS.filter((c) => c.pack === p.id).map((c) => c.hex),
        })),
      },
      {
        group: '붓과 도구',
        list: [
          ...TOOLS.filter((t) => t.price > 0).map((t) => ({ key: `tool:${t.id}`, name: t.name, description: t.description, price: t.price, fame: t.fame, owned: state.tools.includes(t.id) })),
          ...UPGRADES.map((u) => ({ key: `upgrade:${u.id}`, name: u.name, description: u.description, price: u.price, fame: u.fame, owned: state.upgrades.includes(u.id) })),
        ],
      },
      {
        group: '홍보',
        list: [{ key: 'promo', name: PROMOTION.name, description: PROMOTION.description, price: PROMOTION.price, fame: 1, owned: false }],
      },
    ];
    this.open('shop', '화방', false, [
      h('div', { class: 'shop-head' }, h('h2', {}, '화방'), h('span', { class: 'wallet' }, `보유 ${won(state.money)}`)),
      h('p', { class: 'sub' }, `내일 월세는 ${won(rentFor(state.day + 1))}이에요. 재료비도 남겨 두세요.`),
      ...items.map(({ group, list }) =>
        h(
          'section',
          { class: 'shop-group' },
          h('h3', {}, group),
          h(
            'div',
            { class: 'shop-items' },
            list.map((item) => {
              const locked = lvl < item.fame;
              const poor = state.money < item.price;
              return h(
                'div',
                { class: `shop-item${item.owned ? ' owned' : ''}` },
                item.swatches ? h('div', { class: 'swatches' }, item.swatches.map((c) => h('span', { style: { background: c } }))) : null,
                h('strong', {}, item.name),
                h('p', {}, item.description),
                h(
                  'button',
                  {
                    class: 'btn btn-buy',
                    type: 'button',
                    disabled: item.owned || locked || poor,
                    onClick: () => onBuy(item.key),
                  },
                  item.owned ? '보유 중' : locked ? `명성 ${item.fame}단계 (${FAME_TITLES[item.fame - 1]})` : won(item.price),
                ),
              );
            }),
          ),
        ),
      ),
      h('div', { class: 'actions sticky' }, h('button', { class: 'btn btn-primary', type: 'button', onClick: () => { this.close(); onNextDay(); } }, '잠자고 다음 날로')),
    ]);
  }

  /* ───────── 갤러리 / 도움말 / 메뉴 / 엔딩 ───────── */

  gallery(state: GameState): void {
    const works = [...state.sold].reverse();
    this.open('gallery', '판매한 작품', true, [
      h('h2', {}, '판매한 작품'),
      h('p', { class: 'sub' }, `총 수입 ${won(state.totalEarned)} · 최고가 ${won(state.bestSale)}`),
      works.length
        ? h(
            'div',
            { class: 'gallery-grid' },
            works.map((w) =>
              h(
                'figure',
                {},
                h('img', { src: w.thumb, alt: w.title, class: `frame-${w.frame}` }),
                h('figcaption', {}, h('strong', {}, w.title), h('span', {}, `${w.day}일차 · ${w.buyer ? collectorById(w.buyer).name : ''}`), h('span', { class: 'price' }, won(w.price))),
              ),
            ),
          )
        : h('p', { class: 'empty' }, '아직 판 그림이 없어요.'),
    ]);
  }

  help(): void {
    this.open('help', '도움말', true, [
      h('h2', {}, '도움말'),
      h(
        'dl',
        { class: 'help-list' },
        h('dt', {}, '그리기'), h('dd', {}, '이젤의 캔버스 위에서 마우스(또는 손가락)로 드래그'),
        h('dt', {}, '단축키'), h('dd', {}, 'Ctrl+Z 되돌리기 · [ ] 굵기 · M 대칭'),
        h('dt', {}, '가격'), h('dd', {}, '수집가마다 좋아하는 색, 칠한 면적, 대칭, 복잡도, 반짝이, 귀한 안료 등이 달라요. 경매 때 말풍선 반응을 보면 취향이 수첩에 적혀요.'),
        h('dt', {}, '유행'), h('dd', {}, '그날의 유행에 맞으면 모든 수집가가 최대 30% 더 줘요.'),
        h('dt', {}, '식상함'), h('dd', {}, '전에 판 그림과 비슷하면 새로움을 좋아하는 수집가가 실망해요.'),
        h('dt', {}, '유찰'), h('dd', {}, '아무도 시작가를 부르지 않으면 그림은 창고로 가요(최대 3점). 다음 날 다시 경매할 수 있지만 본 사람은 덜 줘요.'),
        h('dt', {}, '명성'), h('dd', {}, '비싸게 팔수록 명성이 올라 큰 캔버스·금박 액자·부자 수집가가 열려요.'),
      ),
    ]);
  }

  menu(muted: boolean, onToggleSound: () => void, onNewGame: () => void): void {
    this.open('menu', '메뉴', true, [
      h('h2', {}, '메뉴'),
      h(
        'div',
        { class: 'actions column' },
        h('button', { class: 'btn btn-ghost', type: 'button', onClick: () => { onToggleSound(); this.close(); } }, muted ? '소리 켜기' : '소리 끄기'),
        h('button', { class: 'btn btn-danger', type: 'button', onClick: () => {
          if (window.confirm('지금 게임을 지우고 처음부터 시작할까요?')) {
            this.close();
            onNewGame();
          }
        } }, '새 게임'),
      ),
    ]);
  }

  ending(kind: 'win' | 'bankrupt', state: GameState, onContinue: (() => void) | null, onNew: () => void): void {
    const win = kind === 'win';
    this.open(`ending ${kind}`, win ? '전설의 화가' : '파산', false, [
      h('p', { class: 'eyebrow' }, win ? '축하합니다' : '작업실을 비워야 해요'),
      h('h1', {}, win ? '전설의 화가!' : '파산…'),
      h('p', { class: 'lead' }, win
        ? `${state.day}일 만에 ${won(state.money)}을 모았어요. 수집가들이 당신의 다음 작품을 기다립니다.`
        : `월세를 낼 돈이 부족했어요. ${state.day}일 동안 그림 ${state.sold.length}점을 팔았습니다.`),
      h(
        'dl',
        { class: 'ledger' },
        h('div', {}, h('dt', {}, '총 수입'), h('dd', {}, won(state.totalEarned))),
        h('div', {}, h('dt', {}, '최고 낙찰가'), h('dd', {}, won(state.bestSale))),
        h('div', {}, h('dt', {}, '판매 작품'), h('dd', {}, `${state.sold.length}점`)),
      ),
      h(
        'div',
        { class: 'actions' },
        onContinue ? h('button', { class: 'btn btn-primary', type: 'button', onClick: () => { this.close(); onContinue(); } }, '계속 그리기 (무한 모드)') : null,
        h('button', { class: `btn ${onContinue ? 'btn-ghost' : 'btn-primary'}`, type: 'button', onClick: () => { this.close(); onNew(); } }, '새 게임'),
      ),
    ]);
  }
}
