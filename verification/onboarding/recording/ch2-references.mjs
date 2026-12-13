// Chapter 2 · 레퍼런스: drag work images into the dock, save them to a board, find them again.
// Ported from the 2026-12-08 one-take recording (references-rerecord/rec-references.mjs).
import { record, cliArgs } from './recorder.mjs';

const { base, publicDir, workDir } = cliArgs(import.meta.url);

const result = await record({
  id: '02-references',
  base,
  publicDir,
  workDir,
  startCursor: { x: 600, y: 330 },
  setup: async (page) => {
    await page.getByText('엘프궁수', { exact: true }).locator('visible=true').first().click();
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.scrollTo(0, 0));
  },
  run: async (rec, page) => {
    const heroImg = await page.locator('.np-product-media img').locator('visible=true').first().getAttribute('src');
    const refCard = page.locator('.np-main-panel').getByText('레퍼런스', { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]');
    const boardRow = () => page.getByRole('button', { name: /캐릭터 컨셉/ }).first();

    await rec.step(1, '이미지를 하단 독으로 끌기', async () => {
      await rec.ov('badge', 1, rec.cur.x + 36, rec.cur.y - 30);
      await rec.pause(500);
      await page.mouse.down();
      await rec.glide(rec.cur.x, rec.cur.y + 24, 120);
      await rec.ov('ghost', heroImg);
      const trig = await rec.box(page.getByRole('button', { name: '패널 열기' }));
      await rec.glide(trig.x + trig.width / 2, trig.y + trig.height / 2 - 4, 1100);
      await rec.settle();
      await rec.pause(650); // the dock springs open while hovering
    });

    let secondImg;
    await rec.step(2, '레퍼런스 칸에 놓기', async () => {
      const rc = await rec.box(refCard);
      const dropAt = { x: rc.x + rc.width / 2, y: rc.y + rc.height * 0.62 };
      await rec.ov('badge', 2, dropAt.x + 40, dropAt.y - 34);
      await rec.glide(dropAt.x, dropAt.y, 750);
      await rec.settle();
      await rec.pause(250);
      await page.mouse.up();
      await rec.ov('ghost', null);
      await rec.hideBadge();
      await rec.pause(650);
    });

    await rec.step(3, '담을 보드 고르기', async () => {
      const r1 = await rec.box(boardRow());
      await rec.clickOn({ x: r1.x + r1.width - 46, y: r1.y + r1.height / 2 }, { badge: { x: r1.x + r1.width - 12, y: r1.y - 18 }, ms: 650, after: 700 });
    });

    await rec.step(4, '스크롤해서 다른 이미지 찾기', async () => {
      await rec.glide(760, 300, 550);
      const detail = page.locator('section .np-product-media').locator('visible=true').first();
      const d0 = await detail.boundingBox();
      await rec.ov('badge', 4, rec.cur.x + 36, rec.cur.y - 30);
      await rec.pause(300);
      await rec.wheel(Math.round(d0.y - 92), 60, 22);
      await rec.pause(500);
      const d1 = await detail.boundingBox();
      secondImg = await detail.locator('img').getAttribute('src');
      await rec.glide(Math.min(d1.x + d1.width * 0.5, 620), d1.y + 150, 500);
      await rec.hideBadge();
    });

    await rec.step(5, '다른 이미지도 독으로 끌기', async () => {
      await rec.ov('badge', 5, rec.cur.x + 36, rec.cur.y - 30);
      await rec.pause(450);
      await page.mouse.down();
      await rec.glide(rec.cur.x, rec.cur.y + 24, 120);
      await rec.ov('ghost', secondImg);
      const rc2 = await rec.box(refCard);
      await rec.glide(rc2.x + rc2.width * 0.62, rc2.y + rc2.height * 0.6, 1100);
      await rec.settle();
      await rec.pause(250);
      await page.mouse.up();
      await rec.ov('ghost', null);
      await rec.hideBadge();
      await rec.pause(650);
    });

    await rec.step(6, '같은 보드에 한 장 더 담기', async () => {
      const r2 = await rec.box(boardRow());
      await rec.clickOn({ x: r2.x + r2.width - 46, y: r2.y + r2.height / 2 }, { badge: { x: r2.x + r2.width - 12, y: r2.y - 18 }, ms: 650, after: 1000 });
    });

    await rec.step(7, '상단 Board 열기', async () => {
      await rec.clickOn(page.getByRole('button', { name: 'Board', exact: true }), { badge: 'below', ms: 800, after: 900 });
    });

    await rec.step(8, '담은 보드 열기', async () => {
      await rec.clickOn(page.getByText('캐릭터 컨셉').locator('visible=true'), { badge: 'right', ms: 750, after: 900 });
    });

    await rec.step(9, '이름으로 이미지 검색', async () => {
      const search = await rec.box(page.getByPlaceholder('레퍼런스 검색'));
      await rec.clickOn({ x: search.x + 60, y: search.y + search.height / 2 }, { badge: { x: search.x + search.width - 14, y: search.y - 4 }, ms: 700, after: 150, keepBadge: true });
      await rec.type('엘프궁수', 170);
      await rec.hideBadge();
      await rec.pause(700);
    });

    await rec.step(10, '담은 이미지 크게 보기', async () => {
      const second = await page.evaluate((src) => {
        const img = [...document.querySelectorAll('main img')].find((i) => i.getAttribute('src') === src && i.getBoundingClientRect().width > 0);
        if (!img) return null;
        const r = img.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }, secondImg);
      if (!second) throw new Error('second image not found in board results');
      await rec.moveTo(second, { ms: 700 });
      await rec.pause(350);
      const zb = await page.evaluate((src) => {
        const img = [...document.querySelectorAll('main img')].find((i) => i.getAttribute('src') === src && i.getBoundingClientRect().width > 0);
        const btn = [...img.closest('.group').querySelectorAll('button')]
          .filter((b) => b.getAttribute('title') === '크게보기' && b.getBoundingClientRect().width > 0 && getComputedStyle(b).display !== 'none').at(-1);
        const r = btn.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }, secondImg);
      await rec.clickOn(zb, { badge: { x: zb.x + zb.width / 2 + 30, y: zb.y - 14 }, ms: 400, after: 1800 });
    });
  },
});
console.log(JSON.stringify(result));
