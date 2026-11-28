import { COLORS, TOOLS, type ToolId } from '../game/catalog';
import { collectorById } from '../game/collectors';
import type { GameState } from '../game/state';
import type { Trend } from '../game/valuation';
import type { PaintSurface } from '../paint/PaintSurface';
import { h } from './dom';

const TOOL_ICONS: Record<ToolId, string> = {
  round: '<svg viewBox="0 0 24 24"><path d="M4 20c2-1 3-3 5-5l8-8 2 2-8 8c-2 2-4 3-7 3z" fill="currentColor"/></svg>',
  flat: '<svg viewBox="0 0 24 24"><path d="M3 21l6-2 11-11-4-4L5 15z" fill="currentColor"/></svg>',
  spray: '<svg viewBox="0 0 24 24"><rect x="8" y="9" width="8" height="12" rx="2" fill="currentColor"/><rect x="10" y="5" width="4" height="4" fill="currentColor"/><circle cx="18" cy="4" r="1"/><circle cx="20" cy="7" r="1"/><circle cx="17" cy="7" r="1"/></svg>',
  glitter: '<svg viewBox="0 0 24 24"><path d="M12 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="currentColor"/><path d="M19 15l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="currentColor"/></svg>',
  eraser: '<svg viewBox="0 0 24 24"><path d="M3 16l9-9 7 7-6 6H7z" fill="currentColor"/><path d="M13 20h8" stroke="currentColor" stroke-width="2"/></svg>',
  line: '<svg viewBox="0 0 24 24"><path d="M4 20L20 4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  fill: '<svg viewBox="0 0 24 24"><path d="M5 11l7-7 7 7-7 7z" fill="currentColor"/><path d="M20 15c0 2-1 3-2 3s-2-1-2-3l2-3z" fill="currentColor"/></svg>',
};

export interface StudioHandlers {
  onFinish(): void;
  onChange(): void;
}

/** 작업실 화면의 도구 막대(왼쪽)와 물감·오늘 정보(오른쪽) */
export class StudioPanel {
  readonly left: HTMLElement;
  readonly right: HTMLElement;
  readonly cursor: HTMLElement;
  private readonly toolsEl: HTMLElement;
  private readonly palette: HTMLElement;
  private readonly sizeInput: HTMLInputElement;
  private readonly sizeDot: HTMLElement;
  private readonly mirrorBtn: HTMLButtonElement;
  private readonly undoBtn: HTMLButtonElement;
  private readonly today: HTMLElement;
  private readonly strokeInfo: HTMLElement;
  private readonly finishBtn: HTMLButtonElement;

  constructor(private readonly paint: PaintSurface, handlers: StudioHandlers) {
    this.toolsEl = h('div', { class: 'tool-grid', role: 'radiogroup', 'aria-label': '붓과 도구' });
    this.sizeInput = h('input', { type: 'range', min: '3', max: '90', value: String(paint.size), 'aria-label': '붓 크기', class: 'size-range' });
    this.sizeDot = h('span', { class: 'size-dot' });
    this.mirrorBtn = h('button', { class: 'side-btn', type: 'button', 'aria-pressed': 'false', title: '거울 대칭 (M)' }, '대칭');
    this.undoBtn = h('button', { class: 'side-btn', type: 'button', title: '되돌리기 (Ctrl+Z)' }, '되돌리기');
    const clearBtn = h('button', { class: 'side-btn danger', type: 'button' }, '전부 지우기');

    this.left = h(
      'aside',
      { class: 'studio-left', 'aria-label': '도구' },
      this.toolsEl,
      h('div', { class: 'size-box' }, h('span', { class: 'mini-label' }, '굵기'), h('div', { class: 'size-preview' }, this.sizeDot), this.sizeInput),
      this.mirrorBtn,
      this.undoBtn,
      clearBtn,
    );

    this.palette = h('div', { class: 'palette', role: 'radiogroup', 'aria-label': '물감' });
    this.today = h('div', { class: 'today' });
    this.strokeInfo = h('span', { class: 'stroke-info' });
    this.finishBtn = h('button', { class: 'btn btn-primary finish', type: 'button' }, '완성! 경매에 내기');
    this.right = h(
      'aside',
      { class: 'studio-right', 'aria-label': '물감과 오늘의 정보' },
      h('div', { class: 'panel-title' }, '물감'),
      this.palette,
      this.today,
      h('div', { class: 'finish-row' }, this.strokeInfo, this.finishBtn),
    );
    this.cursor = h('div', { class: 'brush-cursor', 'aria-hidden': 'true', hidden: true });

    this.sizeInput.addEventListener('input', () => {
      paint.size = Number(this.sizeInput.value);
      this.updateSizeDot();
    });
    this.mirrorBtn.addEventListener('click', () => {
      paint.mirror = !paint.mirror;
      this.refreshControls();
    });
    this.undoBtn.addEventListener('click', () => {
      paint.undo();
      handlers.onChange();
    });
    clearBtn.addEventListener('click', () => {
      if (paint.isEmpty || window.confirm('캔버스를 모두 지울까요? (되돌릴 수 없어요)')) {
        paint.reset();
        handlers.onChange();
      }
    });
    this.finishBtn.addEventListener('click', () => handlers.onFinish());
    this.updateSizeDot();
  }

  render(state: GameState, collectors: string[], trend: Trend): void {
    const ownedTools = TOOLS.filter((t) => state.tools.includes(t.id));
    if (!state.tools.includes(this.paint.tool)) this.paint.tool = 'round';
    this.toolsEl.replaceChildren(
      ...ownedTools.map((tool) =>
        h(
          'button',
          {
            class: `tool-btn${this.paint.tool === tool.id ? ' active' : ''}`,
            type: 'button',
            role: 'radio',
            'aria-checked': String(this.paint.tool === tool.id),
            title: `${tool.name} — ${tool.description}`,
            onClick: () => {
              this.paint.tool = tool.id;
              this.render(state, collectors, trend);
            },
          },
          h('span', { class: 'tool-icon', html: TOOL_ICONS[tool.id] }),
          h('span', { class: 'tool-name' }, tool.name),
        ),
      ),
    );

    const colors = COLORS.filter((c) => state.packs.includes(c.pack));
    if (!colors.some((c) => c.id === this.paint.colorId)) this.paint.colorId = colors[0].id;
    this.palette.replaceChildren(
      ...colors.map((color) =>
        h('button', {
          class: `swatch${this.paint.colorId === color.id ? ' active' : ''}${color.precious ? ' precious' : ''}`,
          type: 'button',
          role: 'radio',
          'aria-checked': String(this.paint.colorId === color.id),
          'aria-label': color.name,
          title: color.name,
          style: { '--c': color.hex },
          onClick: () => {
            this.paint.colorId = color.id;
            if (this.paint.tool === 'eraser') this.paint.tool = 'round';
            this.render(state, collectors, trend);
          },
        }),
      ),
    );

    this.today.replaceChildren(
      h('div', { class: 'panel-title' }, '오늘의 경매'),
      h('div', { class: 'trend' }, h('span', {}, '유행'), trend.label),
      h(
        'ul',
        { class: 'mini-collectors' },
        collectors.map((id) => {
          const c = collectorById(id);
          const note = state.notes[id];
          const likes = note?.likes ?? [];
          const dislikes = note?.dislikes ?? [];
          return h(
            'li',
            {},
            h('span', { class: 'avatar', style: { '--c': c.look.body } }, c.name.slice(0, 1)),
            h(
              'div',
              {},
              h('strong', {}, c.name, h('small', {}, ` ${c.title}`)),
              h(
                'p',
                {},
                likes.length || dislikes.length
                  ? [likes.length ? `좋아함: ${likes.join(', ')}` : '', dislikes.length ? ` · 싫어함: ${dislikes.join(', ')}` : ''].join('')
                  : '취향을 아직 몰라요',
              ),
            ),
          );
        }),
      ),
    );
    this.mirrorBtn.hidden = !state.upgrades.includes('mirror');
    this.refreshControls();
  }

  refreshControls(): void {
    this.mirrorBtn.setAttribute('aria-pressed', String(this.paint.mirror));
    this.mirrorBtn.classList.toggle('on', this.paint.mirror);
    this.undoBtn.disabled = !this.paint.canUndo;
    const n = this.paint.strokes.length;
    this.strokeInfo.textContent = n ? `붓질 ${n}회` : '아직 빈 캔버스';
  }

  setSize(size: number): void {
    this.paint.size = Math.max(3, Math.min(90, size));
    this.sizeInput.value = String(this.paint.size);
    this.updateSizeDot();
  }

  private updateSizeDot(): void {
    const px = Math.max(3, Math.min(44, this.paint.size / 2));
    this.sizeDot.style.width = `${px}px`;
    this.sizeDot.style.height = `${px}px`;
  }
}
