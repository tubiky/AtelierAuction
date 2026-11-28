import { expect, test, type Page } from '@playwright/test';

async function newGame(page: Page) {
  page.on('dialog', (d) => void d.accept());
  await page.goto('./?test');
  await page.getByRole('button', { name: '새 게임' }).click();
  await expect(page.getByRole('dialog', { name: /일차 아침/ })).toBeVisible();
}

async function pickCanvas(page: Page, name = '소품 캔버스') {
  await page.locator('.choice', { hasText: name }).click();
  await expect(page.locator('.studio-right')).toBeVisible();
  await page.waitForTimeout(300);
}

/** 캔버스 좌표(0~1)를 따라 실제 마우스로 드래그 */
async function drag(page: Page, points: [number, number][]) {
  const pt = (u: number, v: number) => page.evaluate(([a, b]) => window.__AA__!.canvasPoint(a, b), [u, v] as const);
  const first = await pt(...points[0]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const p of points.slice(1)) {
    const q = await pt(...p);
    await page.mouse.move(q.x, q.y, { steps: 6 });
  }
  await page.mouse.up();
}

async function paintSomething(page: Page, color: string) {
  await page.locator(`.swatch[aria-label="${color}"]`).click();
  for (let v = 0.2; v <= 0.8; v += 0.15) await drag(page, [[0.1, v], [0.9, v + 0.05]]);
}

async function auctionToResult(page: Page) {
  await expect(page.getByRole('dialog', { name: '경매 준비' })).toBeVisible();
  await page.getByRole('button', { name: '경매장으로' }).click();
  await expect(page.locator('.auction-overlay')).toBeVisible();
  await page.getByRole('button', { name: /빨리 보기/ }).click();
  await expect(page.locator('.banner')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('dialog', { name: '오늘의 결산' })).toBeVisible({ timeout: 20_000 });
}

test('하루를 보내고 다음 날로: 그리기 → 경매 → 결산 → 상점 → 저장', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await newGame(page);
  await pickCanvas(page);
  expect(await page.evaluate(() => window.__AA__!.state().money)).toBe(45000);

  await paintSomething(page, '파랑');
  const strokes = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__!.strokes);
  await expect.poll(strokes).toBe(5);
  const f = await page.evaluate(() => window.__AA__!.analyze());
  expect(f.coverage).toBeGreaterThan(0.1);
  expect(f.hues.blue).toBeGreaterThan(0.5);

  // 되돌리기는 붓질 하나를 지운다
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect.poll(strokes).toBe(4);

  await page.getByRole('button', { name: '완성! 경매에 내기' }).click();
  // 시작가를 가장 낮게: 누군가는 산다
  await page.locator('#start-price').fill('1000');
  await auctionToResult(page);
  const result = await page.evaluate(() => window.__AA__!.lastResult());
  expect(result?.sold).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('result.png') });

  const before = await page.evaluate(() => window.__AA__!.state());
  expect(before.sold.length).toBe(1);
  expect(before.money).toBe(50000 - 5000 + result!.price - 8000);
  expect(Object.keys(before.notes).length).toBeGreaterThan(0);

  await page.getByRole('button', { name: '화방(상점)으로' }).click();
  await page.evaluate(() => window.__AA__!.give(100000));
  await page.getByRole('button', { name: '잠자고 다음 날로' }).click();
  await expect(page.getByRole('dialog', { name: '2일차 아침' })).toBeVisible();

  // 상점 구매는 다음 결산 때 확인: 새로고침 후 이어하기
  await page.reload();
  await page.getByRole('button', { name: '이어하기' }).click();
  await expect(page.getByRole('dialog', { name: '2일차 아침' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('유찰된 그림은 창고로 가고 다음 날 다시 경매할 수 있다', async ({ page }) => {
  await newGame(page);
  await pickCanvas(page);
  await paintSomething(page, '먹색');
  await page.getByRole('button', { name: '완성! 경매에 내기' }).click();
  const max = await page.locator('#start-price').getAttribute('max');
  await page.locator('#start-price').fill(max!);
  await auctionToResult(page);
  expect((await page.evaluate(() => window.__AA__!.lastResult()))?.sold).toBe(false);
  expect((await page.evaluate(() => window.__AA__!.state())).storage.length).toBe(1);

  await page.getByRole('button', { name: '화방(상점)으로' }).click();
  // 상점에서 물감 사기
  await page.locator('.shop-item', { hasText: '바다 물감' }).getByRole('button').click();
  expect((await page.evaluate(() => window.__AA__!.state())).packs).toContain('ocean');
  await page.getByRole('button', { name: '잠자고 다음 날로' }).click();

  await page.locator('.storage-item').first().click();
  await page.locator('#start-price').fill('1000');
  await auctionToResult(page);
  const state = await page.evaluate(() => window.__AA__!.state());
  const res = await page.evaluate(() => window.__AA__!.lastResult());
  if (res?.sold) expect(state.storage.length).toBe(0);
});

test('월세를 못 내면 파산 엔딩', async ({ page }) => {
  await newGame(page);
  await page.evaluate(() => window.__AA__!.give(-49000));
  await pickCanvas(page);
  await paintSomething(page, '먹색');
  await page.getByRole('button', { name: '완성! 경매에 내기' }).click();
  const max = await page.locator('#start-price').getAttribute('max');
  await page.locator('#start-price').fill(max!);
  await auctionToResult(page);
  await page.getByRole('button', { name: '화방(상점)으로' }).click();
  await expect(page.getByRole('dialog', { name: '파산' })).toBeVisible();
});
