import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  ONBOARDING_CHAPTERS,
  ONBOARDING_STORAGE_KEY,
  activeActionIndex,
  markOnboardingHintDismissed,
  shouldShowOnboardingHint,
} from "./onboarding";

test("guide covers the five chapters in the agreed order", () => {
  assert.deepEqual(
    ONBOARDING_CHAPTERS.map((chapter) => chapter.label),
    ["작품 탐색", "레퍼런스", "메모", "AI Studio", "제품 등록"],
  );
});

test("action numbers match the badges burned into each review clip", () => {
  assert.deepEqual(ONBOARDING_CHAPTERS.map((chapter) => chapter.actions.length), [3, 10, 4, 22, 8]);
  for (const chapter of ONBOARDING_CHAPTERS) {
    assert.equal(chapter.actions[0].start, 0, `${chapter.id} starts at action 1`);
    for (let i = 1; i < chapter.actions.length; i += 1) {
      assert.ok(chapter.actions[i].start > chapter.actions[i - 1].start, `${chapter.id} action ${i + 1} is later`);
    }
  }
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
  assert.match(studio.note, /시연용 샘플/);
  assert.match(ONBOARDING_CHAPTERS[0].note, /실제 결제는 일어나지 않아요/);
  assert.match(ONBOARDING_CHAPTERS[4].note, /실제 공개·판매는 되지 않아요/);
  for (const chapter of ONBOARDING_CHAPTERS) {
    const copy = [chapter.title, chapter.description, ...chapter.actions.map((action) => action.label)].join(" ");
    assert.doesNotMatch(copy, /AI가 (생성|만들)|자동 생성|실시간 생성|직접 해보기/, chapter.id);
  }
});

test("the current action follows the clip time", () => {
  const actions = ONBOARDING_CHAPTERS[0].actions;
  assert.equal(activeActionIndex(actions, 0), 0);
  assert.equal(activeActionIndex(actions, 0.99), 0);
  assert.equal(activeActionIndex(actions, 1), 1);
  assert.equal(activeActionIndex(actions, 2.5), 2);
  assert.equal(activeActionIndex(actions, 99), 2);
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
