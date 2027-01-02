import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { test, type TestContext } from "node:test";
import { startSequentialReveal } from "./sequentialReveal";

function setup(t: TestContext, images: Promise<unknown>[]) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const shown: number[] = [];
  const stop = startSequentialReveal(images, count => shown.push(count));
  const tick = async (ms: number) => {
    t.mock.timers.tick(ms);
    await setImmediate();
  };
  return { tick, shown, stop };
}

test("모든 부품이 캐시에 있어도 800ms 후부터 250ms마다 한 칸씩 공개한다", async t => {
  const { tick, shown } = setup(t, Array.from({ length: 5 }, () => Promise.resolve()));
  await tick(799);
  assert.deepEqual(shown, []);
  await tick(1);
  assert.deepEqual(shown, [1]);
  for (let count = 2; count <= 5; count++) {
    await tick(249);
    assert.equal(shown.length, count - 1);
    await tick(1);
    assert.equal(shown.at(-1), count);
  }
  await tick(10_000);
  assert.deepEqual(shown, [1, 2, 3, 4, 5]);
});

test("첫 이미지가 늦어도 뒷칸이 먼저 보이거나 함께 공개되지 않는다", async t => {
  let load: () => void;
  const slow = new Promise<void>(resolve => { load = resolve; });
  const { tick, shown } = setup(t, [slow, Promise.resolve()]);
  await tick(1200);
  assert.deepEqual(shown, []);
  load();
  await tick(0);
  assert.deepEqual(shown, [1]);
  await tick(249);
  assert.deepEqual(shown, [1]);
  await tick(1);
  assert.deepEqual(shown, [1, 2]);
});

test("화면 이탈 시 대기 중인 부품은 이후 세트에 추가하지 않는다", async t => {
  let load: () => void;
  const slow = new Promise<void>(resolve => { load = resolve; });
  const { tick, shown, stop } = setup(t, [Promise.resolve(), slow]);
  await tick(800);
  await tick(250);
  stop();
  load();
  await tick(10_000);
  assert.deepEqual(shown, [1]);
});

test("디코딩 실패 또는 응답이 멈춘 이미지가 있어도 완료할 수 있다", async t => {
  const { tick, shown } = setup(t, [Promise.reject(new Error("decode failed")), new Promise(() => {})]);
  await tick(800);
  assert.deepEqual(shown, [1]);
  await tick(7200);
  assert.deepEqual(shown, [1, 2]);
});
