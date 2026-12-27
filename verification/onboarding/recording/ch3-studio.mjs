// Chapter 3 · AI Studio: choose a way to start, then go from board references to the sample 3D model.
import { record, cliArgs } from './recorder.mjs';

const { base, publicDir, workDir } = cliArgs(import.meta.url);

const result = await record({
  id: '03-studio',
  base,
  publicDir,
  workDir,
  startCursor: { x: 520, y: 260 },
  run: async (rec, page) => {
    let count = 0;
    const step = (label, fn) => rec.step(++count, label, fn);
    const btn = (name, exact = true) => page.getByRole('button', { name, exact });
    const visible = (loc) => loc.locator('visible=true');

    await step('상단 AI Studio 메뉴 열기', async () => {
      await rec.clickOn(btn('AI Studio'), { side: 'below', ms: 700, after: 400 });
      await btn(/^Full Workflow/, false).first().waitFor();
      await rec.pause(400);
    });
    await step('원하는 방식 선택', async () => {
      const cards = await rec.boxes(page.locator('.np-studio-workflow-card'));
      await rec.choose(cards, { names: ['처음부터 3D까지 한 번에', '이미지만 만들기', '3D 모델만 작업하기'] });
      await rec.clickOn(cards[0], { quiet: true, at: [0.45, 0.55], ms: 700, hold: 200, after: 300 });
      await btn('풀 워크플로우 소개 닫기').waitFor();
      await rec.pause(500);
    });
    await step('워크플로우 안내 확인', async () => {
      await rec.pause(500);
      await rec.clickOn(visible(btn('닫기')), { side: 'right', ms: 750, after: 700 });
    });
    await step('시작 방법 선택', async () => {
      const starts = await rec.boxes(page.getByRole('button', { name: /^(빈 프로젝트로 시작|프로젝트 이어서 시작|보드에서 가져오기)/ }));
      await rec.choose(starts, { names: ['빈 상태로 시작하기', '기존 프로젝트에서 이어하기', '보드에서 가져오기'] });
      await rec.clickOn(starts[2], { quiet: true, at: [0.45, 0.55], ms: 60, hold: 200, after: 300 });
      await visible(btn('레퍼런스')).last().waitFor();
      await rec.pause(400);
    });
    await step('가져올 자료 선택', async () => {
      const tabs = await rec.boxes(visible(page.getByRole('button', { name: /^(노트|레퍼런스)$/ })));
      await rec.choose(tabs, { side: 'right', names: ['저장한 노트', '저장한 레퍼런스'] });
      await rec.clickOn(tabs[1], { quiet: true, at: [0.45, 0.55], ms: 60, hold: 200, after: 600 });
    });
    await step('보드 목록 펼치기', async () => {
      await rec.clickOn(btn('전체 보드'), { side: 'right', ms: 600, after: 500 });
    });
    await step('원하는 보드 선택', async () => {
      const item = visible(page.getByText('오크 전사 무드')).last().locator('xpath=ancestor::button[1]');
      const rows = (await rec.boxes(item.locator('xpath=../button'))).slice(1); // the first row is "전체 보드"
      await rec.choose(rows, { side: 'right', sweep: 260 });
      await rec.clickOn(item, { quiet: true, ms: 300, hold: 200, after: 700 });
    });
    await step('원하는 레퍼런스 선택', async () => {
      const picks = await rec.boxes(page.locator('.np-reference-card').locator('visible=true'));
      await rec.choose(picks, { side: 'right' });
      await rec.clickOn(picks[0], { quiet: true, at: [0.5, 0.4], ms: 600, after: 450 });
      await rec.clickOn(picks[1], { quiet: true, at: [0.5, 0.4], ms: 600, after: 500 });
    });
    await step('고른 이미지 가져오기', async () => {
      await rec.clickOn(btn('가져오기'), { side: 'above', ms: 700, after: 300 });
      await page.locator('.np-prompt-composer').waitFor();
      await rec.pause(600);
    });

    // Prompt helper: every answer in the chat is written into the prompt on the right.
    const composer = page.locator('.np-prompt-composer');
    const promptCard = page.locator('.np-prompt-card');
    const promptText = page.getByRole('textbox', { name: '이미지 프롬프트 내용' });
    const promptLength = () => promptText.evaluate((el) => el.innerText.trim().length);
    /** Wait until the prompt has grown past `before` and stopped typing. */
    const written = async (before) => {
      let last = -1;
      for (let i = 0; i < 60; i += 1) {
        const now = await promptLength();
        if (now > before && now === last) return;
        last = now;
        await rec.pause(150);
      }
      throw new Error('프롬프트가 써지지 않았습니다.');
    };
    let before = 0;
    await step('채팅창에 만들고 싶은 이미지 입력', async () => {
      await rec.callout(composer, { side: 'above', shape: 'rect', read: true });
      await rec.clickOn(composer.getByRole('textbox'), { quiet: true, at: [0.3, 0.5], ms: 650, after: 150, keep: true });
      await rec.type('낡은 가죽 갑옷을 입은 오크 전사', 85);
      await rec.pause(350);
      before = await promptLength();
      await rec.clickOn(composer.getByRole('button', { name: '보내기' }), { quiet: true, ms: 550, hold: 200, after: 100 });
    });
    await step('대화한 내용이 프롬프트로 자동 작성', async () => {
      await rec.callout(promptCard, { side: 'left', shape: 'rect' });
      await written(before);
      await rec.pause(1000);
      await rec.hideCallout();
    });
    // Suggested answers: outline all of them, then pick the first.
    const answer = async ({ quiet = false } = {}) => {
      const options = await rec.boxes(page.locator('.np-prompt-options button'));
      if (!quiet) await rec.choose(options, { side: 'below', sweep: 240 });
      const from = await promptLength();
      await rec.clickOn(options[0], { quiet: true, ms: 450, hold: 200, after: 200 });
      await written(from);
      await rec.pause(450);
    };
    await step('추천 답변 중 원하는 내용 선택', () => answer());
    await step('대화를 이어 가며 프롬프트 완성', async () => {
      while (await page.locator('.np-prompt-options button').count()) await answer({ quiet: true });
      await rec.callout(promptCard, { side: 'left', shape: 'rect', say: '이미지 프롬프트가 완성됐어요', read: true });
      await rec.pause(500);
      await rec.hideCallout();
    });
    await step('프롬프트 확인 후 작업 시작', async () => {
      await rec.clickOn(btn(/작업 시작/, false), { side: 'above', ms: 700, after: 300 });
      await btn('턴어라운드 제작').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(700);
    });
    await step('원하는 컨셉 선택', async () => {
      const samples = [[24, 164], [488, 164], [24, 487], [488, 487]].map(([x, y]) => ({ x, y, width: 448, height: 307 }));
      await rec.choose(samples, { side: 'right', at: [0.45, 0.6] });
      await rec.clickOn(samples[0], { quiet: true, at: [0.45, 0.6], ms: 700, after: 600 });
    });
    await step('필요한 작업 선택', async () => {
      const next = await rec.boxes(page.getByRole('button', { name: /^(턴어라운드 제작|이미지 모듈화)$/ }));
      await rec.choose(next, { side: 'above', names: ['네 방향 이미지 만들기', '부위별로 나누기'] });
      await rec.clickOn(next[0], { quiet: true, ms: 500, after: 450 });
      await rec.clickOn(next[1], { quiet: true, ms: 500, after: 500 });
    });
    await step('선택한 설정으로 정교화', async () => {
      await rec.clickOn(btn(/정교화/, false), { side: 'above', ms: 650, after: 300 });
      await btn('모듈화 진행').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(700);
    });
    // Scroll the element under the cursor's scroll container until `target` sits inside [top, bottom].
    const bringIntoView = async (target, { top = 110, bottom = 700, at = null } = {}) => {
      const b = await target.first().boundingBox();
      if (!b) return;
      const delta = b.y < top ? b.y - top : b.y + b.height > bottom ? b.y + b.height - bottom : 0;
      if (!delta) return;
      if (at) await rec.glide(at.x, at.y, 450);
      await rec.wheel(delta, 30, 18);
      await rec.pause(350);
    };

    // Turnaround: the consistency panel lists issues; hovering a row reveals its "바로 적용" button.
    const issueRow = () => page.locator('div[role=button]').filter({ has: page.getByRole('button', { name: /바로 적용/ }) }).first();
    const applyIssue = async () => {
      const row = issueRow();
      await rec.moveTo(row, { callout: { side: 'left' }, at: [0.4, 0.5], ms: 650 });
      await rec.pause(550); // the "바로 적용" button fades in on hover
      await rec.clickOn(row.getByRole('button', { name: /바로 적용/ }), { quiet: true, ms: 450, after: 300 });
      await page.waitForFunction(() => !/적용 중/.test(document.querySelector('main')?.innerText || ''), null, { timeout: 10000 });
      await rec.pause(500);
    };
    await step('일관성 문제 바로 적용', applyIssue);
    await step('남은 문제도 바로 적용', async () => {
      while (await issueRow().count()) await applyIssue();
    });
    await step('일관성 통과 후 모듈화 진행', async () => {
      await rec.moveTo(page.getByText('확인할 일관성 문제가 없습니다.'), { callout: { side: 'left', say: '모든 문제가 해결됐어요' }, at: [0.35, 0.5], ms: 700 });
      await rec.pause(1100);
      await rec.clickOn(btn('모듈화 진행'), { side: 'above', ms: 650, after: 300 });
      await btn('리스트 확정').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(700);
    });
    await step('AI가 찾은 부위 확인', async () => {
      // A detected point on the canvas; the matching row in the module list lights up.
      await rec.clickOn(btn('어깨 갑옷').first(), { side: 'left', ms: 750, after: 1100 });
    });
    await step('모듈 리스트 확정', async () => {
      await rec.clickOn(btn('리스트 확정'), { side: 'above', ms: 750, after: 300 });
      await btn('세트 추가').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(900);
    });

    // Module sets: Set 01 already exists; add three more with the suggested styles.
    const content = { x: 700, y: 430 };
    const setCount = () => page.evaluate(() => +((document.querySelector('main')?.innerText.match(/(\d+)개 세트/) || [])[1] || 0));
    const addSet = (label, tag) => step(label, async () => {
      const before = await setCount();
      await bringIntoView(btn('세트 추가'), { at: content });
      await rec.clickOn(btn('세트 추가'), { say: '세트 추가를 누릅니다', side: 'left', ms: 700, after: 300 });
      await btn('세트 생성').waitFor();
      await rec.pause(400);
      // The style chips open under the sticky footer; scroll until they sit above it.
      const footerTop = await page.evaluate(() => {
        const footer = [...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('완료'));
        return footer.closest('div').getBoundingClientRect().top;
      });
      await bringIntoView(btn(tag), { bottom: footerTop - 56, at: { x: rec.cur.x - 200, y: rec.cur.y + 40 } });
      const styles = await rec.boxes(btn(tag).locator('xpath=../button'));
      await rec.callout({ x: styles[0].x, y: styles[0].y, width: styles.at(-1).x + styles.at(-1).width - styles[0].x, height: styles[0].height },
        { say: '원하는 세트 스타일을 고릅니다', side: 'below', shape: 'rect' });
      await rec.clickOn(btn(tag), { quiet: true, ms: 650, after: 500 });
      await rec.clickOn(btn('세트 생성'), { say: '세트를 생성합니다', side: 'left', ms: 600, after: 300 });
      await page.waitForFunction((want) => new RegExp(`${want}개 세트`).test(document.querySelector('main')?.innerText || ''), before + 1, { timeout: 20000 });
      await rec.pause(1500); // the new set's parts appear and the page scrolls to it
      await rec.waitImages();
      await rec.pause(400);
    });
    await addSet('모듈 세트 추가 (1/3)', '중갑 전투 세트');
    await addSet('모듈 세트 추가 (2/3)', '습격 전투 세트');
    await addSet('모듈 세트 추가 (3/3)', '부족 정찰 세트');
    await step('추가한 세트 확인 후 완료', async () => {
      await rec.glide(content.x, content.y, 500);
      // Scroll up until Set 01 is near the top, then back down past Set 04.
      const up = await page.evaluate(() => {
        const label = [...document.querySelectorAll('main *')].find((e) => e.childElementCount === 0 && e.textContent.trim() === 'Set 01');
        return label ? Math.min(0, label.getBoundingClientRect().top - 150) : 0;
      });
      await rec.wheel(up, 50, 20);
      await rec.pause(900);
      await rec.wheel(-up + 200, 60, 20);
      await rec.pause(700);
      await rec.clickOn(btn('완료'), { side: 'above', ms: 750, after: 300 });
      await btn('Wireframe').waitFor({ timeout: 20000 });
      await rec.pause(1800); // the 3D viewer loads the sample model
    });

    // 3D modeling.
    await step('모델 한 바퀴 돌려 보기', async () => {
      await rec.clickOn(btn('회전'), { side: 'right', ms: 700, after: 300, keep: true });
      // OrbitControls turns 360° for a drag as wide as the canvas is tall.
      const c = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
      const from = { x: c.x + c.w / 2 - c.h / 2, y: c.y + c.h * 0.6 };
      await rec.glide(from.x, from.y, 650);
      await rec.pause(200);
      await page.mouse.down();
      await rec.glide(from.x + c.h, from.y, 3200);
      await rec.pause(150);
      await page.mouse.up();
      await rec.hideCallout();
      await rec.pause(700);
    });
    await step('3D 모듈 세트 열기', async () => {
      await rec.clickOn(btn(/모듈 세트/, false), { side: 'left', ms: 800, after: 300 });
      await btn('모듈 패널 닫기').waitFor();
      await rec.waitImages();
      await rec.pause(800);
    });
    // Buttons inside the 3D set panel (the right-hand edit panel and the save dialog reuse some labels).
    const panelButton = (text) => page.evaluate((text) => {
      const b = [...document.querySelectorAll('button')].find((el) => el.innerText.trim() === text && el.getBoundingClientRect().x < 960 && el.getBoundingClientRect().width > 0);
      const r = b.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }, text);
    const viewSet = (label, name, last = false) => step(label, async () => {
      const card = visible(page.getByRole('button', { name: new RegExp(name) }));
      await bringIntoView(card, { top: 340, bottom: 780, at: { x: 630, y: 560 } });
      await rec.clickOn(card, { at: [0.5, 0.4], ms: 700, after: 300 });
      await page.getByText('3D 장비 모듈').waitFor();
      await rec.waitImages();
      await rec.pause(500);
      for (const [i, view] of ['정면', '45도', '측면', '후면'].entries()) {
        await rec.clickOn(await panelButton(view), { say: '방향을 바꿔 가며 봅니다', side: 'above', quiet: i > 0, ms: 450, hold: 150, after: 550 });
      }
      if (last) await rec.clickOn(btn('모듈 패널 닫기'), { quiet: true, ms: 600, after: 500 });
      else await rec.clickOn(await panelButton('생성 모듈 세트'), { quiet: true, ms: 600, after: 500 });
    });
    await viewSet('첫 번째 세트 4방향 보기', '해골 전사 세트');
    await viewSet('두 번째 세트 4방향 보기', '중갑 전투 세트');
    await viewSet('세 번째 세트 4방향 보기', '습격 전투 세트');
    await viewSet('네 번째 세트 4방향 보기', '부족 정찰 세트', true);
    await step('리메시 단계로 넘어가기', async () => {
      await rec.clickOn(btn('다음 단계: 리메시'), { side: 'above', ms: 750, after: 700 });
    });
    await step('최적화 목적 선택', async () => {
      const purposes = await rec.boxes(page.getByRole('button', { name: /^(영상용|게임용|3D 프린트|애니메이션)/ }));
      await rec.choose(purposes, { side: 'left' });
      await rec.clickOn(purposes[0], { quiet: true, ms: 600, after: 600 });
    });
    await step('텍스처 최적화 단계로 넘어가기', async () => {
      await rec.clickOn(btn('다음 단계: 텍스처 최적화'), { side: 'above', ms: 500, after: 700 });
    });
    await step('저장하기', async () => {
      await rec.clickOn(btn('저장하기'), { side: 'above', ms: 500, after: 300 });
      await page.getByText('프로젝트로 저장').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(900);
    });
    await step('렌더 이미지 생성', async () => {
      await rec.clickOn(btn('렌더 이미지 생성'), { side: 'below', ms: 750, after: 700 });
      await rec.clickOn(btn('생성'), { say: '생성을 누릅니다', side: 'left', ms: 600, after: 300 });
      await page.getByAltText('환경 렌더 이미지').waitFor({ timeout: 20000 });
      await rec.waitImages();
      await rec.pause(1300);
    });
    await step('프로젝트 저장', async () => {
      await rec.clickOn(btn('프로젝트 저장'), { side: 'above', ms: 800, after: 1500 });
      await rec.waitImages();
      await rec.caption('내 프로젝트에 저장됐어요');
      await rec.pause(1700);
    });
  },
});
console.log(JSON.stringify(result));
