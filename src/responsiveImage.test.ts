import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync } from "node:fs";
import sharp from "sharp";
import { gallerySource, galleryViewName, previewGalleryCount } from "./productDetailLayout";
import { imageDimensions, responsiveImage } from "./responsiveImage";

test("기존 작품의 상세 순서와 레퍼런스 원본 주소를 보존한다", () => {
  const src = "/images/work_%201.png";
  assert.equal(gallerySource(1, src, "Discover_in_elf", 1), "/images/Discover_in_elf01.png");
  assert.equal(gallerySource(101, src, "", 1), src);
  assert.equal(responsiveImage(src).src, src);
  assert.deepEqual(imageDimensions("/images/work_ 1.png"), imageDimensions(src));
  assert.match(responsiveImage(src).srcSet!, /work_1-480\.webp 480w/);
  assert.equal(responsiveImage(src, "72px").srcSet, "/webp/work_1-160.webp 160w");
  for (const value of ["https://example.org/image.png", "data:image/png;base64,abc", "blob:local", "/images/custom.png", undefined]) {
    assert.deepEqual(responsiveImage(value), { src: value });
  }
});

test("와이드 대표 이미지와 등록된 상세 이미지만 갤러리에 포함한다", async () => {
  const urls = new Set<string>();
  const sizes = new Set<number>();
  for (let id = 9; id <= 60; id++) {
    const count = previewGalleryCount(id);
    const detailCount = count - 1;
    assert.ok(detailCount >= 2 && detailCount <= 6, `상품 ${id} 상세 ${detailCount}장`);
    sizes.add(detailCount);
    if (galleryViewName(id, 3).includes("턴어라운드")) {
      assert.match(galleryViewName(id, 4), /와이어프레임/);
      assert.ok(count >= 4);
      const ratio = (order: number) => {
        const { width, height } = imageDimensions(gallerySource(id, "", "", order));
        return width! / height!;
      };
      assert.ok(Math.abs(ratio(3) - ratio(4)) < 0.02, `상품 ${id} 턴어라운드와 와이어프레임 비율`);
    }
    for (let order = 1; order <= count; order++) {
      const url = gallerySource(id, "missing", "", order);
      assert.equal(url, `/images/details/${id}-${order}.webp`);
      const { width, height, format } = await sharp("public" + url).metadata();
      assert.equal(format, "webp");
      assert.deepEqual(imageDimensions(url), { width, height });
      if (order === 1) assert.equal(width, height * 3);
      assert.ok(responsiveImage(url, "100vw").srcSet?.endsWith(url + " " + width + "w"));
      assert.ok(!responsiveImage(url, "48px").srcSet?.includes("480w"));
      urls.add(url);
    }
  }
  assert.ok(sizes.has(2) && sizes.has(6));
  const files = readdirSync("public/images/details").filter(file => file.endsWith(".webp"));
  assert.deepEqual(urls, new Set(files.map(file => `/images/details/${file}`)));
});
