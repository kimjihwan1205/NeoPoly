import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { detectViews } from "./sheetAnalysis";

async function views(file: string) {
  const { data, info } = await sharp("public/images/" + file)
    .resize(480).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return detectViews(new Uint8ClampedArray(data), info.width, info.height);
}

test("대표 이미지, 단독 렌더와 장비 분해도는 자동 분할하지 않는다", async () => {
  for (const id of ["orc01", "orc02", "orc03", "elf02", "Street01", "Rhino01"]) {
    assert.deepEqual(await views(`Discover_in_${id}.png`), [], id);
  }
});

test("오크의 망치는 별도 시점으로 세지 않고 네 전신을 왼쪽부터 찾는다", async () => {
  for (const id of ["orc04", "orc05"]) {
    const boxes = await views(`Discover_in_${id}.png`);
    assert.equal(boxes.length, 4);
    boxes.forEach(({ x, y, width, height }, i) => {
      assert.ok(Math.abs(x + width / 2 - [0.20, 0.46, 0.66, 0.87][i]) < 0.04);
      assert.ok(y > 0.2 && y < 0.28 && y + height > 0.79);
      assert.ok(width > (i === 2 ? 0.09 : 0.21));
    });
  }
});

test("밝은 배경과 어두운 배경 모두에서 실제 렌더와 와이어프레임의 시점을 보존한다", async () => {
  const files = ["elf03", "elf04", "Street02", "Street03", "Rhino03", "Rhino04"]
    .map(id => `Discover_in_${id}.png`);
  for (const file of [...files, "details/11-3.webp", "details/11-4.webp"]) {
    const boxes = await views(file);
    assert.equal(boxes.length, file.startsWith("details/") ? 3 : 4, file);
    for (const { x, y, width, height } of boxes) {
      assert.ok(x >= 0 && y >= 0 && width > 0 && height > 0);
      assert.ok(x + width <= 1 && y + height <= 1);
    }
  }
});

test("동일한 높이의 두 개에서 여섯 개까지 감지하며 빈 캔버스는 제외한다", () => {
  for (const count of [0, 1, 2, 6, 7]) {
    const pixels = new Uint8ClampedArray(480 * 240 * 4);
    for (let i = 0; i < count; i++) {
      for (let y = 30; y < 210; y++) {
        const start = (y * 480 + i * 66 + 20) * 4;
        pixels.fill(255, start, start + 40 * 4);
      }
    }
    assert.equal(detectViews(pixels, 480, 240).length, count >= 2 && count <= 6 ? count : 0);
  }
});
