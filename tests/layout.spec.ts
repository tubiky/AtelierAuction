import { expect, test } from '@playwright/test';

test('좁은 화면: 작업실 패널과 캔버스가 겹치지 않고 그릴 수 있다', async ({ page }, testInfo) => {
  page.on('dialog', (d) => void d.accept());
  await page.goto('./?test');
  await page.getByRole('button', { name: '새 게임' }).click();
  await page.locator('.choice', { hasText: '소품 캔버스' }).click();
  await page.waitForTimeout(400);
  const center = await page.evaluate(() => window.__AA__!.canvasPoint(0.5, 0.5));
  const right = await page.locator('.studio-right').boundingBox();
  const left = await page.locator('.studio-left').boundingBox();
  // 캔버스 가운데가 도구 패널 위에 있지 않아야 한다
  for (const box of [right!, left!]) {
    const inside = center.x > box.x && center.x < box.x + box.width && center.y > box.y && center.y < box.y + box.height;
    expect(inside).toBe(false);
  }
  const a = await page.evaluate(() => window.__AA__!.canvasPoint(0.2, 0.5));
  const b = await page.evaluate(() => window.__AA__!.canvasPoint(0.8, 0.5));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__!.strokes)).toBe(1);
  await page.screenshot({ path: testInfo.outputPath('mobile-studio.png') });
});
