import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  ONBOARDING_CHAPTERS,
  ONBOARDING_STORAGE_KEY,
  activeActionIndex,
  guideLengthLabel,
  markOnboardingHintDismissed,
  shouldShowOnboardingHint,
} from "./onboarding";

test("guide covers the four chapters in the agreed order", () => {
  assert.deepEqual(
    ONBOARDING_CHAPTERS.map((chapter) => chapter.label),
    ["레퍼런스", "메모", "AI Studio", "제품 등록"],
  );
});

test("actions match the callouts recorded in each clip", () => {
  assert.deepEqual(ONBOARDING_CHAPTERS.map((chapter) => chapter.actions.length), [6, 7, 38, 8]);
  for (const chapter of ONBOARDING_CHAPTERS) {
    assert.equal(chapter.actions[0].start, 0, `${chapter.id} starts at action 1`);
    for (let i = 1; i < chapter.actions.length; i += 1) {
      assert.ok(chapter.actions[i].start > chapter.actions[i - 1].start, `${chapter.id} action ${i + 1} is later`);
    }
    assert.ok(chapter.actions.at(-1)!.start < chapter.seconds, `${chapter.id} last action starts inside the clip`);
  }
});

test("action copy names the step, not a specific sample work", () => {
  for (const chapter of ONBOARDING_CHAPTERS) {
    for (const action of chapter.actions) {
      assert.doesNotMatch(action.label, /엘프|궁수|오크|와이번|공룡|코뿔소|캐릭터 컨셉|전사 무드/, `${chapter.id}: ${action.label}`);
    }
  }
});

test("the header states the real total length", () => {
  assert.equal(guideLengthLabel([{ seconds: 50 }, { seconds: 45 }] as never), "2단계 · 약 2분");
  assert.equal(guideLengthLabel([{ seconds: 20 }] as never), "1단계 · 약 1분");
  assert.match(guideLengthLabel(), /^4단계 · 약 \d+분$/);
});

test("every chapter clip and poster ships with the app", () => {
  for (const chapter of ONBOARDING_CHAPTERS) {
    for (const asset of [chapter.video, chapter.poster]) {
      assert.ok(existsSync(new URL(`../public${asset}`, import.meta.url)), asset);
    }
  }
});

test("copy does not present demo output as live AI generation or a real sale", () => {
  const studio = ONBOARDING_CHAPTERS.find((chapter) => chapter.id === "studio")!;
  assert.match(studio.note, /예시 이미지/);
  assert.match(ONBOARDING_CHAPTERS[3].note, /실제 공개·판매는 되지 않아요/);
  for (const chapter of ONBOARDING_CHAPTERS) {
    const copy = [chapter.note, ...chapter.actions.map((action) => action.label)].join(" ");
    assert.doesNotMatch(copy, /AI가 (생성|만들)|자동 생성|실시간 생성|직접 해보기|시연용|프로토타입/, chapter.id);
  }
});

test("the current action follows the clip time", () => {
  for (const chapter of ONBOARDING_CHAPTERS) {
    const { actions } = chapter;
    actions.forEach((action, index) => {
      assert.equal(activeActionIndex(actions, action.start), index, `${chapter.id} action ${index + 1} at its start`);
      if (index > 0) assert.equal(activeActionIndex(actions, action.start - 0.05), index - 1, `${chapter.id} before action ${index + 1}`);
    });
    assert.equal(activeActionIndex(actions, 999), actions.length - 1);
  }
});

test("every action stays current long enough to read", () => {
  for (const chapter of ONBOARDING_CHAPTERS.filter((item) => item.id !== "upload")) {
    const ends = [...chapter.actions.slice(1).map((action) => action.start), chapter.seconds];
    chapter.actions.forEach((action, index) => {
      assert.ok(ends[index] - action.start >= 1.6, `${chapter.id}: "${action.label}" is shown for ${(ends[index] - action.start).toFixed(2)}s`);
    });
  }
});

test("the optional hint is suppressed after dismissal, including legacy guide dismissals", () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
  };
  assert.equal(shouldShowOnboardingHint(storage), true);
  assert.equal(markOnboardingHintDismissed(storage, new Date("2026-12-08T00:00:00Z")), true);
  assert.equal(store.get(ONBOARDING_STORAGE_KEY), JSON.stringify({ dismissedAt: "2026-12-08T00:00:00.000Z" }));
  assert.equal(shouldShowOnboardingHint(storage), false);
});

test("corrupt or blocked storage only falls back to showing the hint", () => {
  assert.equal(shouldShowOnboardingHint({ getItem: () => "{" }), true);
  assert.equal(shouldShowOnboardingHint({ getItem: () => "null" }), true);
  assert.equal(shouldShowOnboardingHint({ getItem: () => { throw new Error("blocked"); } }), true);
  assert.equal(markOnboardingHintDismissed({ setItem: () => { throw new Error("quota"); } }), false);
});

test("the header keeps a guide button that reopens the onboarding", () => {
  const app = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /aria-label="시작 가이드 열기"/);
  assert.match(app, /onOpenGuide/);
});

test("notes open over the current screen instead of navigating to the editor page", () => {
  const app = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /onEditNote=\{openQuickNote\}/);
  // The full page is only reached from the dialog's "크게 쓰기".
  assert.equal(app.match(/openNoteEditor\(/g)?.length, 1);
  assert.match(app, /onOpenFull=\{\(\) => \{[^}]*openNoteEditor\(quickNote\.note\)/);
});
