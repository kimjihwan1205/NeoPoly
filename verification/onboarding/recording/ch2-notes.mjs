// Chapter 2 · 메모: write a note without leaving the screen, then drag an image into it.
import { record, cliArgs } from './recorder.mjs';

const { base, publicDir, workDir } = cliArgs(import.meta.url);

const result = await record({
  id: '02-notes',
  base,
  publicDir,
  workDir,
  startCursor: { x: 900, y: 420 },
  setup: async (page) => {
    await page.evaluate(() => {
      const h = [...document.querySelectorAll('h2')].find((e) => e.textContent.trim() === 'Discover');
      window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 130);
    });
    await page.waitForTimeout(800);
  },
  run: async (rec, page) => {
    const button = (name) => page.getByRole('button', { name, exact: true }).locator('visible=true');
    await rec.step(1, '하단 패널을 엽니다', async () => {
      await rec.clickOn(button('패널 열기'), { side: 'right', after: 800 });
    });
    await rec.step(2, '노트 추가를 누릅니다', async () => {
      await rec.clickOn(button('노트 추가'), { side: 'above', after: 600 });
    });
    await rec.step(3, '보던 화면에서 바로 메모합니다', async () => {
      await rec.callout(page.locator('.np-quick-note'), { side: 'right', shape: 'rect', read: true });
      const title = await rec.box(page.getByLabel('노트 제목'));
      await rec.glide(title.x + 120, title.y + 24, 550);
      await page.mouse.down(); await page.mouse.up();
      await rec.type('활 디자인 아이디어', 85);
      const memo = await rec.box(page.getByLabel('메모', { exact: true }));
      await rec.glide(memo.x + 140, memo.y + 40, 450);
      await page.mouse.down(); await page.mouse.up();
      await rec.type('활 실루엣과 손목 보호대 형태 참고하기', 65);
      await rec.pause(300);
    });
    await rec.step(4, '저장하면 패널에 바로 보여요', async () => {
      await rec.clickOn(button('저장'), { side: 'right', after: 1500 });
      const close = await rec.box(page.getByTitle('패널 닫기'));
      await rec.clickOn(close, { quiet: true, ms: 600, hold: 120, after: 600 });
    });
    await rec.step(5, '원하는 이미지를 드래그 앤 드롭으로 추가합니다', async () => {
      const card = page.getByText('엘프궁수', { exact: true }).locator('visible=true').first().locator('xpath=ancestor::*[@draggable="true"][1]');
      const img = card.locator('img').first();
      const src = await img.getAttribute('src');
      const c = await rec.callout(card, { side: 'right', shape: 'rect', read: true });
      await rec.glide(c.x + c.width / 2, c.y + c.height * 0.45, 650);
      await rec.pause(250);
      await page.mouse.down();
      await rec.glide(rec.cur.x, rec.cur.y + 24, 140);
      await rec.ov('ghost', src);
      await rec.hideCallout();
      const trigger = await rec.box(button('패널 열기'));
      await rec.glide(trigger.x + trigger.width / 2, trigger.y + trigger.height / 2 - 4, 1200);
      await rec.settle();
      await rec.pause(750);
    });
    await rec.step(6, '최근 노트 칸에 놓습니다', async () => {
      const slot = page.locator('.np-main-panel').getByText('최근 노트', { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]');
      const s = await rec.callout(slot, { side: 'above', shape: 'rect', read: true });
      await rec.glide(s.x + s.width / 2, s.y + s.height * 0.62, 800);
      await rec.settle();
      await rec.pause(300);
      await page.mouse.up();
      await rec.ov('ghost', null);
      await rec.hideCallout();
      await rec.pause(600);
    });
    await rec.step(7, '방금 쓴 노트를 고릅니다', async () => {
      await rec.clickOn(page.getByRole('button', { name: /활 디자인 아이디어/ }).last(), { side: 'right', at: [0.88, 0.5], after: 600 });
      await rec.caption('이미지가 노트에 담겼어요', 'top');
      await rec.pause(1900);
    });
  },
});
console.log(JSON.stringify(result));
