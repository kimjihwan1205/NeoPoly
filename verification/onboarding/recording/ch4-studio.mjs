// Chapter 4 · AI Studio: Full Workflow from board references to the sample 3D model.
import { record, cliArgs } from './recorder.mjs';

const { base, publicDir, workDir } = cliArgs(import.meta.url);

const result = await record({
  id: '04-studio',
  base,
  publicDir,
  workDir,
  startCursor: { x: 520, y: 260 },
  run: async (rec, page) => {
    const btn = (name, exact = true) => page.getByRole('button', { name, exact });
    const visible = (loc) => loc.locator('visible=true');

    await rec.step(1, '상단 AI Studio 메뉴 열기', async () => {
      await rec.clickOn(btn('AI Studio'), { badge: 'below', ms: 700, after: 400 });
      await btn(/^Full Workflow/, false).first().waitFor();
      await rec.pause(400);
    });
    await rec.step(2, 'Full Workflow 시작', async () => {
      await rec.clickOn(btn(/^Full Workflow/, false), { badge: 'tr', at: [0.3, 0.3], ms: 750, after: 300 });
      await btn('풀 워크플로우 소개 닫기').waitFor();
      await rec.pause(500);
    });
    await rec.step(3, '워크플로우 안내 확인', async () => {
      await rec.pause(500);
      await rec.clickOn(visible(btn('닫기')), { badge: 'right', ms: 750, after: 700 });
    });
    await rec.step(4, '보드에서 가져오기', async () => {
      await rec.clickOn(page.getByText('보드에서 가져오기'), { badge: 'above', ms: 750, after: 300 });
      await visible(btn('레퍼런스')).last().waitFor();
      await rec.pause(400);
    });
    await rec.step(5, '레퍼런스 탭 열기', async () => {
      await rec.clickOn(visible(btn('레퍼런스')).last(), { badge: 'right', ms: 650, after: 600 });
    });
    await rec.step(6, '보드 목록 펼치기', async () => {
      await rec.clickOn(btn('전체 보드'), { badge: 'right', ms: 600, after: 500 });
    });
    await rec.step(7, '가져올 보드 선택', async () => {
      await rec.clickOn(visible(page.getByText('오크 전사 무드')).last(), { badge: 'right', ms: 650, after: 700 });
    });
    const picks = await page.evaluate(() => [...document.querySelectorAll('img')]
      .filter((i) => i.getBoundingClientRect().width > 300)
      .map((i) => { const r = i.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: 200 }; }));
    await rec.step(8, '레퍼런스 고르기', async () => {
      await rec.clickOn(picks[0], { badge: 'inside', at: [0.5, 0.5], ms: 650, after: 500 });
    });
    await rec.step(9, '한 장 더 고르기', async () => {
      await rec.clickOn(picks[1], { badge: 'inside', at: [0.5, 0.5], ms: 600, after: 500 });
    });
    await rec.step(10, '고른 이미지 가져오기', async () => {
      await rec.clickOn(btn('가져오기'), { badge: 'above', ms: 700, after: 300 });
      await page.getByPlaceholder(/더 추가하고 싶은 내용/).waitFor();
      await rec.pause(600);
    });
    const chat = page.getByPlaceholder(/더 추가하고 싶은 내용/);
    await rec.step(11, '채팅에 아이디어 입력', async () => {
      await rec.clickOn(chat, { badge: 'above', at: [0.2, 0.5], ms: 700, after: 150, keepBadge: true });
      await rec.type('낡은 가죽 갑옷과 큰 몽둥이를 든 오크 전사', 75);
      await rec.hideBadge();
      await rec.pause(300);
    });
    await rec.step(12, '아이디어 보내기', async () => {
      const send = await chat.evaluate((input) => {
        let el = input.parentElement;
        while (el && el.querySelectorAll('button').length < 2) el = el.parentElement;
        const b = [...el.querySelectorAll('button')].at(-1).getBoundingClientRect();
        return { x: b.x, y: b.y, width: b.width, height: b.height };
      });
      await rec.clickOn(send, { badge: 'above', ms: 650, after: 1500 });
    });
    await rec.step(13, '프롬프트 초안 작성', async () => {
      const editor = page.locator('[contenteditable="true"]').locator('visible=true');
      await rec.clickOn(editor, { badge: 'tl', at: [0.25, 0.2], ms: 750, after: 150, keepBadge: true });
      await rec.type('오크 전사, 가죽 갑옷, 금속 장식, 큰 몽둥이, 정면 전신', 60);
      await rec.hideBadge();
      await rec.pause(400);
    });
    await rec.step(14, '프롬프트 확인 후 작업 시작', async () => {
      await rec.clickOn(btn(/작업 시작/, false), { badge: 'above', ms: 700, after: 300 });
      await btn('턴어라운드 제작').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(700);
    });
    await rec.step(15, '컨셉 샘플 선택', async () => {
      await rec.clickOn({ x: 26, y: 166, width: 444, height: 303 }, { badge: 'inside', at: [0.45, 0.6], ms: 700, after: 600 });
    });
    await rec.step(16, '턴어라운드 선택', async () => {
      await rec.clickOn(btn('턴어라운드 제작'), { badge: 'above', ms: 750, after: 500 });
    });
    await rec.step(17, '이미지 모듈화 선택', async () => {
      await rec.clickOn(btn('이미지 모듈화'), { badge: 'above', ms: 600, after: 500 });
    });
    await rec.step(18, '선택한 설정으로 정교화', async () => {
      await rec.clickOn(btn(/정교화/, false), { badge: 'above', ms: 650, after: 300 });
      await btn('모듈화 진행').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(700);
    });
    await rec.step(19, '여러 각도 확인 후 모듈화', async () => {
      await rec.clickOn(btn('측면'), { badge: 'above', ms: 700, after: 800 });
      await rec.clickOn(btn('모듈화 진행'), { badge: 'above', ms: 650, after: 300 });
      await btn('리스트 확정').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(700);
    });
    await rec.step(20, '파츠 리스트 확정', async () => {
      await rec.clickOn(btn('리스트 확정'), { badge: 'above', ms: 750, after: 300 });
      await btn('완료').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(700);
    });
    await rec.step(21, '모듈 세트 확인 후 완료', async () => {
      await rec.clickOn(btn('완료'), { badge: 'above', ms: 750, after: 300 });
      await btn('Wireframe').waitFor({ timeout: 20000 });
      await rec.pause(1800); // the 3D viewer loads the sample model
    });
    await rec.step(22, '와이어프레임으로 전환', async () => {
      await rec.clickOn(btn('Wireframe'), { badge: 'below', ms: 800, after: 900 });
      await rec.caption('시연용 샘플 3D 모델이에요', 'bottom');
      await rec.pause(1600);
    });
  },
});
console.log(JSON.stringify(result));
