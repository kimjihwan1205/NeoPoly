import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IMAGE_GENERATION_LOADING_MS } from "../imageGenerationLoading";
import { MODEL_GENERATION_DURATION_MS } from "../workflowState";
import { BURST_MS, DISSOLVE_MS, playFirstLight } from "./firstLight";
import { MediaLoading } from "./MediaLoading";

test("downloads start with a polygon skeleton and no animation canvas", () => {
  const html = renderToStaticMarkup(createElement(MediaLoading));
  assert.ok(html.includes('data-phase="skeleton"'));
  assert.ok(html.includes("np-polygon-skeleton"));
  assert.ok(!html.includes("<canvas"));
});

// Keep the canvas offscreen to exercise real timers without a drawing loop.
function setup(t: TestContext, reduced = false) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  class Observer {
    observe() {}
    disconnect() {}
  }
  const stubs = {
    window: { matchMedia: () => motion, setTimeout, clearTimeout },
    document: new EventTarget(),
    ResizeObserver: Observer, IntersectionObserver: Observer,
    Path2D: class {}, cancelAnimationFrame: () => {},
  };
  for (const [key, value] of Object.entries(stubs)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  const canvas = { getContext: () => ({}) } as unknown as HTMLCanvasElement;
  const phases: string[] = [];
  const play = (duration: number, isReady: () => boolean) =>
    playFirstLight(canvas, phase => phases.push(phase), { duration, isReady });
  return { phases, play, motion };
}

for (const duration of [IMAGE_GENERATION_LOADING_MS, MODEL_GENERATION_DURATION_MS]) {
  test(`generation (${duration}ms) reveals ready results inside the final 550ms`, t => {
    const { play, phases } = setup(t);
    let ready = false;
    const isReady = () => ready;
    const isImage = duration === IMAGE_GENERATION_LOADING_MS;
    const generation = { duration, isReady, stages: isImage ? undefined : ["first", "second", "third", "last"] };
    const html = renderToStaticMarkup(createElement(MediaLoading, { generation }));
    assert.ok(html.includes('data-phase="burst"'));
    assert.ok(html.includes('width="54.6" height="31.2"'));
    if (isImage) {
      assert.doesNotMatch(html, /<p[ >]/);
      assert.match(html, /aria-label="이미지 생성 중"/);
      const sibling = renderToStaticMarkup(createElement(MediaLoading, { generation, silent: true }));
      assert.doesNotMatch(sibling, /<p[ >]|role="status"|aria-label=/);
    } else {
      assert.ok(html.includes("<p>first</p>"));
    }
    assert.equal(DISSOLVE_MS, 550);
    assert.ok(html.includes(`animation-duration:${duration - DISSOLVE_MS}ms`));

    const stop = play(duration, isReady);
    t.mock.timers.tick(BURST_MS - 1);
    assert.deepEqual(phases, []);
    t.mock.timers.tick(duration - DISSOLVE_MS - BURST_MS);
    assert.deepEqual(phases, ["waiting"]);
    ready = true;
    t.mock.timers.tick(1);
    assert.deepEqual(phases, ["waiting", "dissolve"]);
    stop?.();
  });
}

test("late results skip the reveal instead of extending the generation", t => {
  const { play, phases } = setup(t);
  let ready = false;
  const stop = play(MODEL_GENERATION_DURATION_MS, () => ready);
  t.mock.timers.tick(MODEL_GENERATION_DURATION_MS - DISSOLVE_MS);
  ready = true;
  t.mock.timers.tick(MODEL_GENERATION_DURATION_MS);
  assert.deepEqual(phases, ["waiting"]);
  stop?.();
});

test("reduced motion keeps ready results static", t => {
  const { play, phases } = setup(t, true);
  play(IMAGE_GENERATION_LOADING_MS, () => true);
  t.mock.timers.tick(IMAGE_GENERATION_LOADING_MS);
  assert.deepEqual(phases, ["static"]);
});

test("unmount cancels the pending reveal and detaches motion listeners", t => {
  const { play, phases, motion } = setup(t);
  const stop = play(IMAGE_GENERATION_LOADING_MS, () => true);
  stop?.();
  motion.dispatchEvent(new Event("change"));
  t.mock.timers.tick(IMAGE_GENERATION_LOADING_MS);
  assert.deepEqual(phases, []);
});
