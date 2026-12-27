// Chapter 1 · 레퍼런스: open a work, drag its image into the dock, save it to a board.
import { record, cliArgs } from './recorder.mjs';

const { base, publicDir, workDir } = cliArgs(import.meta.url);

const result = await record({
  id: '01-references',
  base,
  publicDir,
  workDir,
  startCursor: { x: 980, y: 330 },
  setup: async (page) => {
    // Start with the work grid in view.
    await page.evaluate(() => {
      const h = [...document.querySelectorAll('h2')].find((e) => e.textContent.trim() === 'Discover');
      window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 130);
    });
    await page.waitForTimeout(800);
  },
  run: async (rec, page) => {
    await rec.step(1, '마음에 드는 작품을 클릭합니다', async () => {
      const card = page.getByText('엘프궁수', { exact: true }).locator('visible=true').first().locator('xpath=ancestor::*[@draggable="true"][1]');
      // The visitor picks any work: outline the rows on screen, then open one.
      const works = (await rec.boxes(page.locator('main [draggable="true"]').locator('visible=true')))
        .filter((b) => b.y > 100 && b.y + b.height < 760).slice(0, 8);
      await rec.choose(works, { side: 'below', sweep: 240 });
      await rec.clickOn(card, { quiet: true, at: [0.5, 0.45], ms: 700, after: 500 });
      await page.locator('.np-product-media img').first().waitFor();
      await page.waitForFunction(() => scrollY < 2);
      await rec.waitImages();
      await rec.pause(600);
    });

    const hero = page.locator('.np-product-media img').locator('visible=true').first();
    const heroImg = await hero.getAttribute('src');
    const refCard = page.locator('.np-main-panel').getByText('레퍼런스', { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]');

    await rec.step(2, '원하는 이미지를 드래그 앤 드롭으로 추가합니다', async () => {
      const h = await rec.box(hero);
      const visible = { x: h.x, y: h.y, width: h.width, height: Math.min(h.height, 800 - h.y) };
      const grab = { x: h.x + h.width * 0.5, y: h.y + visible.height * 0.45 };
      await rec.callout(visible, { side: 'right', shape: 'rect', read: true });
      await rec.glide(grab.x, grab.y, 650);
      await rec.pause(250);
      await page.mouse.down();
      await rec.glide(grab.x, grab.y + 24, 140);
      await rec.ov('ghost', heroImg);
      await rec.hideCallout();
      const trigger = await rec.box(page.getByRole('button', { name: '패널 열기' }));
      await rec.glide(trigger.x + trigger.width / 2, trigger.y + trigger.height / 2 - 4, 1200);
      await rec.settle();
      await rec.pause(750); // the dock springs open while hovering
    });

    await rec.step(3, '레퍼런스 칸에 놓습니다', async () => {
      const rc = await rec.box(refCard);
      await rec.callout(rc, { side: 'above', shape: 'rect', read: true });
      await rec.glide(rc.x + rc.width / 2, rc.y + rc.height * 0.62, 850);
      await rec.settle();
      await rec.pause(300);
      await page.mouse.up();
      await rec.ov('ghost', null);
      await rec.hideCallout();
      await rec.pause(600);
    });

    await rec.step(4, '담을 보드를 고릅니다', async () => {
      const board = page.getByRole('dialog').getByRole('button', { name: /캐릭터 컨셉/ }).first();
      const rows = (await rec.boxes(board.locator('xpath=../button'))).slice(0, 4);
      await rec.choose(rows, { side: 'right', at: [0.88, 0.5], sweep: 240 });
      await rec.clickOn(board, { quiet: true, at: [0.88, 0.5], ms: 500, after: 900 });
    });

    await rec.step(5, '상단 Board를 엽니다', async () => {
      await rec.clickOn(page.getByRole('button', { name: 'Board', exact: true }), { side: 'right', ms: 850, after: 900 });
    });

    await rec.step(6, '담은 보드를 열어 확인합니다', async () => {
      const row = page.getByText('캐릭터 컨셉').locator('visible=true').first().locator('xpath=ancestor::button[1]');
      await rec.clickOn(row, { side: 'left', ms: 800, after: 900 });
      await rec.waitImages();
      // Bring the saved image into view and point at it.
      await rec.glide(820, 480, 500);
      const saved = page.locator(`main img[src="${heroImg}"]`).locator('visible=true').last();
      const b = await saved.boundingBox();
      if (b.y + b.height > 780) await rec.wheel(Math.round(b.y + b.height / 2 - 470), 45, 20);
      await rec.waitImages();
      await rec.pause(350);
      const s = await saved.boundingBox();
      await rec.callout(s, { say: '담은 이미지가 보드에 모였어요', shape: 'rect' });
      await rec.pause(2000);
    });
  },
});
console.log(JSON.stringify(result));
