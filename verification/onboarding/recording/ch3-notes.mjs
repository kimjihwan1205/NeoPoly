// Chapter 3 · 메모: open a note on the board, edit it and save.
import { record, cliArgs } from './recorder.mjs';

const { base, publicDir, workDir } = cliArgs(import.meta.url);

const result = await record({
  id: '03-notes',
  base,
  publicDir,
  workDir,
  startCursor: { x: 760, y: 120 },
  setup: async (page) => {
    await page.getByRole('button', { name: 'Board', exact: true }).first().click();
    await page.waitForTimeout(1200);
  },
  run: async (rec, page) => {
    await rec.step(1, '노트 열기', async () => {
      await rec.clickOn(page.getByRole('button', { name: /엘프 궁수 콘셉트 정리/ }), { badge: 'tr', at: [0.45, 0.2], ms: 750, after: 900 });
    });
    await rec.step(2, '노트 편집 누르기', async () => {
      await rec.clickOn(page.getByRole('button', { name: '노트 편집' }), { badge: 'below', ms: 700, after: 1000 });
    });
    await rec.step(3, '참고할 내용 입력', async () => {
      const area = page.getByPlaceholder('아이디어와 작업 메모를 적어 보세요.');
      const b = await rec.showBadge(area, 'tl');
      await rec.glide(b.x + 260, b.y + 70, 700);
      await rec.pause(200);
      await rec.ov('click', rec.cur.x, rec.cur.y);
      await area.focus();
      await area.evaluate((el) => { el.setSelectionRange(el.value.length, el.value.length); });
      await rec.pause(250);
      await rec.type('\n활 실루엣과 손목 보호대 형태 참고하기', 85);
      await rec.hideBadge();
      await rec.pause(500);
    });
    await rec.step(4, '노트 저장', async () => {
      await rec.clickOn(page.getByRole('button', { name: '노트 저장' }), { badge: 'below', ms: 750, after: 900 });
      await rec.caption('노트가 보드에 저장됐어요', 'bottom');
      await rec.pause(1500);
    });
  },
});
console.log(JSON.stringify(result));
