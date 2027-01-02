import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { conceptDuration, IMAGE_GENERATION_LOADING_MS, startImageGenerationLoading } from "./imageGenerationLoading";
import { CONCEPT_BATCH_SIZE } from "./studioCharacters";

const slots = Array.from({ length: CONCEPT_BATCH_SIZE }, (_, i) => i);
const image = (ready = Promise.resolve()) => ({ decode: () => ready }) as HTMLImageElement;

test("시안 4장은 모듈과 같은 간격으로 한 장씩 열리고 기존 5.6초 안에 완료된다", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  assert.deepEqual(slots.map(conceptDuration), [4850, 5100, 5350, IMAGE_GENERATION_LOADING_MS]);
  const shown: number[] = [];
  const stop = startImageGenerationLoading(slots.map(() => image()), n => shown.push(n));
  for (const slot of slots) {
    const previous = slot ? conceptDuration(slot - 1) : 0;
    t.mock.timers.tick(conceptDuration(slot) - previous - 1);
    await setImmediate();
    assert.equal(shown.length, slot);
    t.mock.timers.tick(1);
    await setImmediate();
    assert.equal(shown.at(-1), slot + 1);
  }
  assert.deepEqual(shown, [1, 2, 3, 4]);
  stop();
});

test("앞 시안이 늦으면 뒤 시안이 기다리고 이전 단계로 이동하면 남은 공개를 취소한다", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let finish!: () => void;
  const delayed = new Promise<void>(resolve => { finish = resolve; });
  const shown: number[] = [];
  const stop = startImageGenerationLoading([image(), image(delayed), image(), image()], n => shown.push(n));
  t.mock.timers.tick(conceptDuration(0));
  await setImmediate();
  t.mock.timers.tick(1000);
  await setImmediate();
  assert.deepEqual(shown, [1]);
  finish();
  await setImmediate();
  assert.deepEqual(shown, [1, 2]);
  stop();
  t.mock.timers.tick(10000);
  await setImmediate();
  assert.deepEqual(shown, [1, 2]);
});
