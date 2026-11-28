import * as THREE from 'three';
import { Loop } from '../core/Loop';
import { createRenderer } from '../core/Renderer';
import { PaintSurface, PAINT_H, PAINT_W } from '../paint/PaintSurface';
import { AuctionHall } from '../scene/AuctionHall';
import { Studio } from '../scene/Studio';
import { AudioSystem } from '../systems/AudioSystem';
import { AuctionOverlay } from '../ui/AuctionOverlay';
import { Dialogs } from '../ui/Dialogs';
import { Hud } from '../ui/Hud';
import { StudioPanel } from '../ui/StudioPanel';
import { analyzePainting, type Features, type Signature } from './analysis';
import { simulateAuction, type AuctionEvent } from './auction';
import {
  CANVAS_SIZES, COLORS, COLOR_PACKS, FAME_TITLES, FRAMES, GOAL, PROMOTION, TOOLS, UPGRADES,
  fameLevel, rentFor, won, type CanvasSizeId, type FrameId, type ToolId,
} from './catalog';
import { COLLECTORS, collectorById, type TasteRule } from './collectors';
import {
  addNote, clearState, dayRng, loadState, newState, saveState, type GameState, type StoredWork,
} from './state';
import { appraise, roundPrice, TRENDS, type Appraisal, type Trend } from './valuation';

type Phase = 'title' | 'morning' | 'studio' | 'prep' | 'auction' | 'evening';

interface Lot {
  title: string;
  size: CanvasSizeId;
  frame: FrameId;
  features: Features;
  signature: Signature;
  resell: StoredWork | null;
  spent: number;
  appraisals: Appraisal[];
}

const TITLE_WORDS = ['무제', '오후의', '푸른', '꿈꾸는', '고요한', '붉은', '잊힌', '춤추는', '어느 날의', '창가의'];
const TITLE_NOUNS = ['풍경', '기억', '정원', '바다', '초상', '리듬', '산책', '빛', '노래', '오후'];

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly paint = new PaintSurface();
  private readonly studio: Studio;
  private readonly hall = new AuctionHall();
  private readonly audio = new AudioSystem();
  private readonly hud: Hud;
  private readonly dialogs = new Dialogs();
  private readonly panel: StudioPanel;
  private readonly overlay: AuctionOverlay;
  private readonly fade: HTMLElement;
  private readonly loop: Loop;
  private readonly raycaster = new THREE.Raycaster();
  private state: GameState = newState();
  private phase: Phase = 'title';
  private scene: 'studio' | 'hall' = 'studio';
  private trend: Trend = TRENDS[0];
  private todayCollectors: string[] = [];
  private canvasSize: CanvasSizeId = 'S';
  private lot: Lot | null = null;
  private speed = 1;
  private painting = false;
  private lastBrushSound = 0;
  private frame = 0;
  private brushScale = 1;
  private auctionResult: { sold: boolean; price: number; buyer: string | null } | null = null;
  private spentToday = 0;

  constructor(private readonly app: HTMLElement, private readonly canvas: HTMLCanvasElement) {
    this.renderer = createRenderer(canvas);
    this.renderer.toneMappingExposure = 1.05;
    this.studio = new Studio(this.paint.texture);
    this.hud = new Hud({
      onGallery: () => this.dialogs.isOpen || this.dialogs.gallery(this.state),
      onHelp: () => this.dialogs.isOpen || this.dialogs.help(),
      onMenu: () => this.dialogs.isOpen || this.dialogs.menu(this.audio.muted, () => (this.audio.muted = !this.audio.muted), () => this.newGame()),
    });
    this.panel = new StudioPanel(this.paint, {
      onFinish: () => this.finishPainting(),
      onChange: () => this.panel.refreshControls(),
    });
    this.paint.onChange = () => this.panel?.refreshControls();
    this.overlay = new AuctionOverlay(() => {
      this.speed = 5;
      this.overlay.skipButton.hidden = true;
    });
    this.fade = document.createElement('div');
    this.fade.className = 'fade';
    app.append(this.hud.root, this.panel.left, this.panel.right, this.panel.cursor, this.overlay.root, this.hud.toasts, this.fade, this.dialogs.root);

    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('pointerleave', () => (this.panel.cursor.hidden = true));
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('resize', () => this.resize());

    this.loop = new Loop((dt) => this.update(dt), () => this.render());
    this.installHooks();
  }

  start(): void {
    this.setPhase('title');
    this.resize();
    this.loop.start();
    const saved = loadState();
    this.dialogs.title(!!saved && !saved.bankrupt, () => this.newGame(), () => {
      if (saved) this.resume(saved);
    });
  }

  /* ───────────── 진행 ───────────── */

  private newGame(): void {
    clearState();
    this.state = newState();
    this.paint.reset();
    this.studio.setCanvasSize('S');
    this.beginDay();
  }

  private resume(saved: GameState): void {
    this.state = saved;
    // 그리던 중이거나 경매 직전에 끊긴 날은 아침부터 다시
    this.beginDay();
  }

  private beginDay(): void {
    this.state.phase = 'morning';
    this.state.auctionedToday = false;
    this.spentToday = 0;
    this.lot = null;
    this.pickToday();
    this.save();
    this.hud.update(this.state);
    this.studio.setJars(COLORS.filter((c) => this.state.packs.includes(c.pack)).map((c) => c.id));
    this.paint.reset();
    this.switchScene('studio');
    this.setPhase('morning');
    this.dialogs.morning(this.state, this.trend, this.todayCollectors, (size) => this.startPainting(size), (work) => this.resell(work));
  }

  private pickToday(): void {
    const rng = dayRng(this.state, 1);
    this.trend = TRENDS[Math.floor(rng() * TRENDS.length)];
    const lvl = fameLevel(this.state.fameXp);
    const pool = COLLECTORS.filter((c) => c.fame <= lvl);
    const count = lvl >= 3 ? 4 : 3;
    const chosen: string[] = [];
    const candidates = [...pool];
    while (chosen.length < count && candidates.length) {
      const total = candidates.reduce((s, c) => s + c.weight * (c.fame === lvl && lvl > 1 ? 1.4 : 1), 0);
      let r = rng() * total;
      let idx = 0;
      for (; idx < candidates.length; idx += 1) {
        r -= candidates[idx].weight * (candidates[idx].fame === lvl && lvl > 1 ? 1.4 : 1);
        if (r <= 0) break;
      }
      const pick = candidates.splice(Math.min(idx, candidates.length - 1), 1)[0];
      chosen.push(pick.id);
    }
    this.todayCollectors = chosen;
  }

  private startPainting(size: CanvasSizeId): void {
    const def = CANVAS_SIZES.find((s) => s.id === size)!;
    if (this.state.money >= def.price) {
      this.spend(def.price);
    } else {
      this.hud.toast('화방 주인이 소품 캔버스를 외상 없이 그냥 줬어요!', 'info');
    }
    this.canvasSize = size;
    this.paint.reset();
    this.studio.setCanvasSize(size);
    this.state.phase = 'studio';
    this.save();
    this.setPhase('studio');
    this.panel.render(this.state, this.todayCollectors, this.trend);
    this.resize();
    this.hud.toast('캔버스 위에서 드래그해 그려 보세요.', 'info', 3500);
  }

  private resell(work: StoredWork): void {
    const image = new Image();
    image.onload = () => {
      this.paint.loadImage(image, work.strokes);
      this.canvasSize = work.size;
      this.studio.setCanvasSize(work.size);
      this.lot = null;
      this.openPrep(work);
    };
    image.src = work.image;
  }

  private finishPainting(): void {
    if (this.dialogs.isOpen) return;
    if (this.paint.isEmpty && !window.confirm('아무것도 그리지 않았어요. 빈 캔버스를 그대로 낼까요?')) return;
    this.openPrep(null);
  }

  private openPrep(resell: StoredWork | null): void {
    const history = this.state.signatures;
    const { features, signature } = resell
      ? { features: resell.features, signature: resell.signature }
      : analyzePainting(this.paint.canvas, this.paint.strokes, history);
    const thumb = this.paint.toDataURL(360);
    const lvl = fameLevel(this.state.fameXp);
    const estimate = (frame: FrameId): [number, number] => {
      const values = this.todayCollectors
        .map((id) => appraise(collectorById(id), features, { fameLevel: lvl, size: this.canvasSize, frame, trend: this.trend, seenBefore: !!resell?.seenBy.includes(id) }).value)
        .sort((a, b) => b - a);
      const top = values[0] ?? 0;
      const second = values[1] ?? top * 0.6;
      return [roundPrice(Math.max(1000, second * 0.75)), roundPrice(Math.max(2000, top * 1.1))];
    };
    this.setPhase('prep');
    const rng = dayRng(this.state, 7);
    const defaultTitle = resell?.title ?? `${TITLE_WORDS[Math.floor(rng() * TITLE_WORDS.length)]} ${TITLE_NOUNS[Math.floor(rng() * TITLE_NOUNS.length)]}`;
    this.dialogs.prep(
      this.state,
      defaultTitle,
      thumb,
      estimate,
      (title, frame, start) => this.runAuction({ title, frame, start, features, signature, resell }),
      resell ? null : () => this.setPhase('studio'),
    );
  }

  private async runAuction(opts: { title: string; frame: FrameId; start: number; features: Features; signature: Signature; resell: StoredWork | null }): Promise<void> {
    const frameDef = FRAMES.find((f) => f.id === opts.frame)!;
    this.spend(frameDef.price);
    const lvl = fameLevel(this.state.fameXp);
    const appraisals = this.todayCollectors.map((id) =>
      appraise(collectorById(id), opts.features, {
        fameLevel: lvl,
        size: this.canvasSize,
        frame: opts.frame,
        trend: this.trend,
        seenBefore: !!opts.resell?.seenBy.includes(id),
      }),
    );
    this.lot = { title: opts.title, size: this.canvasSize, frame: opts.frame, features: opts.features, signature: opts.signature, resell: opts.resell, spent: this.spentToday, appraisals };
    this.state.auctionedToday = true;
    this.save();

    const rng = dayRng(this.state, 3);
    const bidders = appraisals.map((a) => ({
      id: a.collectorId,
      max: roundPrice(a.value * (0.88 + rng() * 0.24)),
      eagerness: Math.min(1, a.score * 1.2),
    }));
    const events = simulateAuction(bidders, opts.start, rng);

    await this.transition(() => {
      this.switchScene('hall');
      this.hall.setPainting(this.paint.texture, this.canvasSize, opts.frame);
      this.hall.setBidders(this.todayCollectors.map(collectorById));
      this.hall.resetMoods();
      this.setPhase('auction');
      this.overlay.show(opts.title, opts.start, this.todayCollectors);
    });
    this.speed = 1;

    this.overlay.say(`신사 숙녀 여러분, 오늘의 출품작 「${opts.title}」입니다!`);
    await this.wait(1500);
    for (const [i, a] of appraisals.entries()) {
      window.setTimeout(() => this.overlay.bubble(a.collectorId, a.reaction, a.mood, 3200 / this.speed), (i * 380) / this.speed);
    }
    await this.wait(3000);
    this.overlay.say(`시작가 ${won(opts.start)}에서 시작합니다!`);
    await this.wait(1200);

    let result: { sold: boolean; price: number; buyer: string | null } = { sold: false, price: 0, buyer: null };
    const callouts = ['더 없습니까?', '좋습니다!', '자, 더 높이!', '훌륭한 작품입니다!', '아직 기회가 있어요!'];
    for (const ev of events) {
      await this.wait(ev.delay);
      this.handleEvent(ev, callouts);
      if (ev.type === 'sold') result = { sold: true, price: ev.price, buyer: ev.who };
    }
    if (result.sold && result.buyer) {
      const winner = collectorById(result.buyer);
      this.overlay.say(`${won(result.price)}… 하나… 둘…`);
      await this.wait(1300);
      this.overlay.say('낙찰!');
      this.hall.sold(result.buyer);
      this.audio.gavel();
      this.audio.cheer();
      this.overlay.bubble(result.buyer, winner.win, 'win', 3000);
      this.overlay.showBanner(`낙찰 ${won(result.price)}`, `${winner.name} (${winner.title})`, 'sold');
    } else {
      this.overlay.say('입찰자가 없습니다… 유찰입니다.');
      this.hall.sold(null);
      this.audio.sad();
      this.overlay.showBanner('유찰', opts.resell || this.state.storage.length < 3 ? '그림은 창고로 갑니다' : '창고가 가득 차 그림을 처분했어요', 'unsold');
    }
    this.auctionResult = result;
    await this.wait(2800, true);
    await this.transition(() => {
      this.overlay.hide();
      this.switchScene('studio');
    });
    this.evening(result);
  }

  private handleEvent(ev: AuctionEvent, callouts: string[]): void {
    if (ev.type === 'bid') {
      this.hall.bid(ev.who);
      this.overlay.setPrice(ev.price, ev.who);
      this.overlay.bubble(ev.who, won(ev.price), 'bid', 1100 / this.speed);
      this.overlay.say(`${won(ev.price)}! ${callouts[Math.floor(Math.random() * callouts.length)]}`);
      this.audio.bid();
    } else if (ev.type === 'drop') {
      this.hall.drop(ev.who);
      this.overlay.markOut(ev.who);
      if (ev.delay > 0) this.overlay.bubble(ev.who, '저는 여기까지…', 'pass', 1400 / this.speed);
    }
  }

  private evening(result: { sold: boolean; price: number; buyer: string | null }): void {
    const lot = this.lot!;
    const lines: { label: string; value: string; kind?: 'plus' | 'minus' | 'total' }[] = [];
    const before = this.state.money + this.spentToday;
    lines.push({ label: '아침 잔액', value: won(before) });
    if (this.spentToday) lines.push({ label: '재료비 (캔버스·액자)', value: `-${won(this.spentToday)}`, kind: 'minus' });
    const lvlBefore = fameLevel(this.state.fameXp);

    if (result.sold && result.buyer) {
      this.state.money += result.price;
      this.state.totalEarned += result.price;
      this.state.bestSale = Math.max(this.state.bestSale, result.price);
      lines.push({ label: `낙찰 (${collectorById(result.buyer).name})`, value: `+${won(result.price)}`, kind: 'plus' });
      const winner = lot.appraisals.find((a) => a.collectorId === result.buyer)!;
      this.state.fameXp += Math.round(8 + 30 * winner.score + result.price / 4000);
      this.state.sold.push({
        day: this.state.day,
        title: lot.title,
        price: result.price,
        buyer: result.buyer,
        thumb: this.paint.toDataURL(220, 0.75),
        size: lot.size,
        frame: lot.frame,
      });
      this.state.signatures = [...this.state.signatures, lot.signature].slice(-6);
      if (lot.resell) this.state.storage = this.state.storage.filter((w) => w.id !== lot.resell!.id);
      this.audio.coin();
    } else {
      lines.push({ label: '유찰', value: won(0) });
      this.state.fameXp += 2;
      if (lot.resell) {
        const stored = this.state.storage.find((w) => w.id === lot.resell!.id);
        if (stored) stored.seenBy = [...new Set([...stored.seenBy, ...this.todayCollectors])];
      } else if (this.state.storage.length < 3) {
        this.state.storage.push({
          id: `w${Date.now()}`,
          title: lot.title,
          image: this.paint.toDataURL(480, 0.85),
          size: lot.size,
          frame: lot.frame,
          features: lot.features,
          signature: lot.signature,
          strokes: this.paint.strokes.slice(),
          seenBy: [...this.todayCollectors],
          day: this.state.day,
        });
      }
    }

    const rent = rentFor(this.state.day);
    this.state.money -= rent;
    lines.push({ label: '월세', value: `-${won(rent)}`, kind: 'minus' });
    lines.push({ label: '남은 돈', value: won(this.state.money), kind: 'total' });

    // 반응에서 취향 배우기
    const learned: string[] = [];
    const learn = (collectorId: string, rule: TasteRule) => {
      const like = !(rule.kind === 'hue' && rule.dislike);
      if (addNote(this.state, collectorId, rule.label, like)) learned.push(`${collectorById(collectorId).name}: ${like ? '좋아함' : '싫어함'} — ${rule.label}`);
    };
    for (const a of lot.appraisals) {
      if (lot.features.coverage < 0.02) continue;
      if (a.bestScore >= 0.55) learn(a.collectorId, a.best);
      if (a.worstScore < 0.3) learn(a.collectorId, a.worst);
    }

    const lvlAfter = fameLevel(this.state.fameXp);
    const fameUp = lvlAfter > lvlBefore ? `명성이 올랐어요! ★${lvlAfter} ${FAME_TITLES[lvlAfter - 1]} — 새 수집가와 재료가 열렸어요.` : null;

    if (this.state.money < 0) {
      this.state.bankrupt = true;
      this.save();
      this.hud.update(this.state);
      this.setPhase('evening');
      this.dialogs.result(lines, learned, fameUp, () => this.dialogs.ending('bankrupt', this.state, null, () => this.newGame()));
      return;
    }
    this.state.phase = 'evening';
    this.save();
    this.hud.update(this.state);
    this.setPhase('evening');
    this.dialogs.result(lines, learned, fameUp, () => this.openShop());
  }

  private openShop(): void {
    this.dialogs.shop(this.state, (key) => this.buy(key), () => this.nextDay());
  }

  private buy(key: string): void {
    const [kind, id] = key.split(':');
    let price = 0;
    if (kind === 'pack') {
      const pack = COLOR_PACKS.find((p) => p.id === id)!;
      price = pack.price;
      if (this.state.money < price || this.state.packs.includes(id)) return;
      this.state.packs.push(id);
    } else if (kind === 'tool') {
      const tool = TOOLS.find((t) => t.id === id)!;
      price = tool.price;
      if (this.state.money < price || this.state.tools.includes(tool.id)) return;
      this.state.tools.push(id as ToolId);
    } else if (kind === 'upgrade') {
      const up = UPGRADES.find((u) => u.id === id)!;
      price = up.price;
      if (this.state.money < price || this.state.upgrades.includes(id)) return;
      this.state.upgrades.push(id);
    } else if (key === 'promo') {
      price = PROMOTION.price;
      if (this.state.money < price) return;
      this.state.fameXp += PROMOTION.fameXp;
    }
    this.state.money -= price;
    this.audio.buy();
    this.save();
    this.hud.update(this.state);
    this.studio.setJars(COLORS.filter((c) => this.state.packs.includes(c.pack)).map((c) => c.id));
    this.openShop();
  }

  private nextDay(): void {
    this.state.day += 1;
    if (!this.state.wonGame && this.state.money >= GOAL.money) {
      this.state.wonGame = true;
      this.save();
      this.dialogs.ending('win', this.state, () => this.beginDay(), () => this.newGame());
      return;
    }
    if (this.state.day === GOAL.day + 1 && !this.state.wonGame) {
      this.hud.toast(`${GOAL.day}일이 지났어요. 목표엔 못 미쳤지만 계속 그릴 수 있어요!`, 'info', 5000);
    }
    this.beginDay();
  }

  private spend(amount: number): void {
    if (!amount) return;
    this.state.money -= amount;
    this.spentToday += amount;
    this.hud.update(this.state);
  }

  private save(): void {
    saveState(this.state);
  }

  /* ───────────── 화면 ───────────── */

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.app.dataset.phase = phase;
    this.panel.cursor.hidden = true;
    this.resize();
  }

  private switchScene(scene: 'studio' | 'hall'): void {
    this.scene = scene;
    this.resize();
  }

  private async transition(mid: () => void): Promise<void> {
    this.fade.classList.add('on');
    await new Promise((r) => window.setTimeout(r, 380));
    mid();
    this.resize();
    await new Promise((r) => window.setTimeout(r, 60));
    this.fade.classList.remove('on');
  }

  private wait(ms: number, ignoreSpeed = false): Promise<void> {
    return new Promise((r) => window.setTimeout(r, ignoreSpeed ? ms : ms / this.speed));
  }

  private resize(): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
    }
    if (this.scene === 'studio') {
      const insets = { left: 0, right: 0, top: this.hud.root.getBoundingClientRect().bottom, bottom: 0 };
      if (this.phase === 'studio') {
        for (const el of [this.panel.left, this.panel.right]) {
          const r = el.getBoundingClientRect();
          if (!r.width) continue;
          if (r.height > h * 0.45) {
            if (r.left + r.width / 2 < w / 2) insets.left = Math.max(insets.left, r.right);
            else insets.right = Math.max(insets.right, w - r.left);
          } else {
            insets.bottom = Math.max(insets.bottom, h - r.top);
          }
        }
      }
      this.studio.viewInsets = insets;
      this.studio.fit(w, h);
      // 붓 커서 크기 계산: 캔버스 한 변의 화면 픽셀
      const size = CANVAS_SIZES.find((s) => s.id === this.canvasSize)!;
      const a = new THREE.Vector3(-size.width / 2, 0, 0).add(this.studio.canvasMesh.position).project(this.studio.camera);
      const b = new THREE.Vector3(size.width / 2, 0, 0).add(this.studio.canvasMesh.position).project(this.studio.camera);
      this.brushScale = (((b.x - a.x) / 2) * w) / PAINT_W;
    } else {
      this.hall.fit(w, h);
    }
  }

  private update(dt: number): void {
    this.frame += 1;
    if (this.scene === 'studio') this.studio.update(dt);
    else {
      this.hall.update(dt);
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      this.overlay.layout((id) => this.hall.headScreen(id, w, h));
    }
    this.publishDiagnostics();
  }

  private render(): void {
    if (this.scene === 'studio') this.renderer.render(this.studio.scene, this.studio.camera);
    else this.renderer.render(this.hall.scene, this.hall.camera);
  }

  /* ───────────── 그리기 입력 ───────────── */

  private paintPoint(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.studio.camera);
    const hit = this.raycaster.intersectObject(this.studio.canvasMesh, false)[0];
    if (!hit?.uv) return null;
    return { x: hit.uv.x * PAINT_W, y: (1 - hit.uv.y) * PAINT_H };
  }

  private canPaint(): boolean {
    return this.phase === 'studio' && this.scene === 'studio' && !this.dialogs.isOpen;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (!this.canPaint()) return;
    const p = this.paintPoint(e.clientX, e.clientY);
    if (!p) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.painting = true;
    this.paint.begin(p.x, p.y);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.canPaint()) {
      this.panel.cursor.hidden = true;
      return;
    }
    const p = this.paintPoint(e.clientX, e.clientY);
    const cursor = this.panel.cursor;
    if (p && e.pointerType === 'mouse') {
      const d = Math.max(4, this.paint.size * this.brushScale * (this.paint.tool === 'spray' || this.paint.tool === 'glitter' ? 2 : 1));
      cursor.hidden = this.paint.tool === 'fill';
      cursor.style.width = `${d}px`;
      cursor.style.height = `${d}px`;
      cursor.style.transform = `translate(${e.clientX - d / 2}px, ${e.clientY - d / 2}px)`;
    } else {
      cursor.hidden = true;
    }
    if (!this.painting) return;
    if (p) {
      if (!this.paint.drawing) this.paint.begin(p.x, p.y);
      else this.paint.move(p.x, p.y);
      const now = performance.now();
      if (now - this.lastBrushSound > 140) {
        this.lastBrushSound = now;
        this.audio.brush();
      }
    } else if (this.paint.drawing) {
      this.paint.lift();
    }
  };

  private onPointerUp = () => {
    if (!this.painting) return;
    this.painting = false;
    this.paint.end();
  };

  private onKey = (e: KeyboardEvent) => {
    if (this.phase !== 'studio' || this.dialogs.isOpen) return;
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this.paint.undo();
    } else if (e.key === '[') this.panel.setSize(this.paint.size - 4);
    else if (e.key === ']') this.panel.setSize(this.paint.size + 4);
    else if (e.key.toLowerCase() === 'm' && this.state.upgrades.includes('mirror')) {
      this.paint.mirror = !this.paint.mirror;
      this.panel.refreshControls();
    }
  };

  /* ───────────── 테스트 훅 ───────────── */

  private installHooks(): void {
    window.__THREE_GAME_TEST_HOOKS__ = {
      seed: () => undefined,
      setState: (name: string) => ({ state: name }),
      setPausedForScreenshot: () => undefined,
      setReducedMotion: () => undefined,
      hideDebugUi: () => undefined,
    };
    if (!(import.meta.env.DEV || new URLSearchParams(location.search).has('test'))) return;
    window.__AA__ = {
      state: () => JSON.parse(JSON.stringify(this.state)),
      phase: () => this.phase,
      give: (money: number, fameXp = 0) => {
        this.state.money += money;
        this.state.fameXp += fameXp;
        this.hud.update(this.state);
        this.save();
      },
      canvasPoint: (u: number, v: number) => {
        const size = CANVAS_SIZES.find((s) => s.id === this.canvasSize)!;
        const p = new THREE.Vector3((u - 0.5) * size.width, (0.5 - v) * size.height, 0).add(this.studio.canvasMesh.position).project(this.studio.camera);
        const rect = this.canvas.getBoundingClientRect();
        return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height };
      },
      analyze: () => analyzePainting(this.paint.canvas, this.paint.strokes, this.state.signatures).features,
      appraiseAll: () => {
        const f = analyzePainting(this.paint.canvas, this.paint.strokes, []).features;
        return COLLECTORS.map((c) => {
          const a = appraise(c, f, { fameLevel: 1, size: 'S', frame: 'none', trend: this.trend, seenBefore: false });
          return { id: c.id, score: Math.round(a.score * 100) / 100, value: Math.round(a.value), reaction: a.reaction };
        });
      },
      unlockAll: () => {
        this.state.packs = COLOR_PACKS.map((p) => p.id);
        this.state.tools = TOOLS.map((t) => t.id);
        this.state.upgrades = UPGRADES.map((u) => u.id);
        this.state.fameXp = Math.max(this.state.fameXp, 600);
        this.state.money += 500000;
        this.hud.update(this.state);
        if (this.phase === 'studio') this.panel.render(this.state, this.todayCollectors, this.trend);
        this.studio.setJars(COLORS.filter((c) => this.state.packs.includes(c.pack)).map((c) => c.id));
      },
      speed: (s: number) => (this.speed = s),
      lastResult: () => this.auctionResult,
    };
  }

  private publishDiagnostics(): void {
    const info = this.renderer.info;
    window.__THREE_GAME_DIAGNOSTICS__ = {
      frame: this.frame,
      phase: this.phase,
      scene: this.scene,
      day: this.state.day,
      money: this.state.money,
      strokes: this.paint.strokes.length,
      renderer: { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures },
      canvas: { clientWidth: this.canvas.clientWidth, clientHeight: this.canvas.clientHeight, width: this.canvas.width, height: this.canvas.height },
    };
  }
}
