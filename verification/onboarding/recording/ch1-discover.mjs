// Chapter 1 · 작품 탐색: open a work from the market and add it to the cart.
import { record, cliArgs } from './recorder.mjs';

const { base, publicDir, workDir } = cliArgs(import.meta.url);

const result = await record({
  id: '01-discover',
  base,
  publicDir,
  workDir,
  startCursor: { x: 640, y: 470 },
  run: async (rec, page) => {
    await rec.step(1, '마켓 선택', async () => {
      await rec.clickOn(page.getByRole('button', { name: '마켓', exact: true }), { ms: 800, after: 700 });
    });
    await rec.step(2, '작품 열기', async () => {
      await rec.clickOn(page.locator('img[alt="엘프궁수"]'), { badge: 'inside', at: [0.45, 0.5], ms: 800, after: 1100 });
    });
    await rec.step(3, '스크롤해서 가격 확인', async () => {
      await rec.glide(760, 430, 500);
      const target = await page.getByRole('button', { name: '장바구니에 추가' }).first().boundingBox();
      await rec.wheel(Math.round(target.y - 560), 55, 20);
      await rec.pause(300);
      const price = page.getByText('₩70,000').first();
      await rec.showBadge(price, 'left');
      await rec.moveTo(price, { ms: 650 });
      await rec.pause(700);
    });
    await rec.step(4, '장바구니에 추가', async () => {
      await rec.clickOn(page.getByRole('button', { name: '장바구니에 추가' }), { badge: 'left', ms: 650, after: 1800 });
    });
  },
});
console.log(JSON.stringify(result));
