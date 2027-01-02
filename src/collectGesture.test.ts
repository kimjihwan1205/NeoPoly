import assert from "node:assert/strict";
import { test } from "node:test";
import { collectDestination, collectMotion, HOLD_MS } from "./collectGesture";

const start = { x: 100, y: 200, timeStamp: 1000, moved: false, active: false };
const sample = (dx: number, dy: number, elapsed: number, pointerType = "touch") => ({
  clientX: start.x + dx, clientY: start.y + dy, timeStamp: start.timeStamp + elapsed, pointerType,
});

test("a tap, a page scroll and a turnaround swipe do not collect", () => {
  assert.equal(collectMotion(start, sample(2, 3, 100)), "tap");
  assert.equal(collectDestination(start, sample(2, 3, 100), "notes"), undefined);
  assert.equal(collectMotion(start, sample(0, 15, 50)), "swipe");
  assert.equal(collectMotion(start, sample(15, 0, 50)), "swipe");
});

test("a stationary long press opens references even if the timer was delayed", () => {
  assert.equal(collectDestination(start, sample(2, 2, HOLD_MS - 1)), undefined);
  assert.equal(collectDestination(start, sample(2, 2, HOLD_MS), "notes"), "references");
});

test("a held image goes only to the release target, or cancels outside", () => {
  const moving = { ...start, active: true, moved: true };
  const release = sample(0, 400, 650);
  assert.equal(collectDestination(moving, release, "references"), "references");
  assert.equal(collectDestination(moving, release, "notes"), "notes");
  assert.equal(collectDestination(moving, release), undefined);
  assert.equal(collectDestination(moving, sample(0, 0, 900)), undefined);
});

test("a phone preview mouse can drag down immediately and swipe across a sheet", () => {
  assert.equal(collectMotion(start, sample(4, 15, 50, "mouse")), "drag");
  assert.equal(collectMotion(start, sample(15, 4, 50, "mouse")), "swipe");
});
