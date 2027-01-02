import assert from "node:assert/strict";
import { gallerySource, galleryViewName, previewGalleryCount, PRODUCT_DETAIL_CONTAINER_CLASS, productGallery } from "./productDetailLayout";

assert.match(PRODUCT_DETAIL_CONTAINER_CLASS, /pt-1/);
assert.match(PRODUCT_DETAIL_CONTAINER_CLASS, /sm:pt-4/);
assert.match(PRODUCT_DETAIL_CONTAINER_CLASS, /lg:pt-0/);
assert.match(PRODUCT_DETAIL_CONTAINER_CLASS, /pb-8/);
assert.doesNotMatch(PRODUCT_DETAIL_CONTAINER_CLASS, /\bpy-8\b/);

console.log("제품 상세 페이지 상단 여백 규칙이 올바릅니다.");

const rhino = [5, 1, 2, 3, 4];
assert.deepEqual(productGallery(rhino, true), [5, 1, "model", 2, 3, 4]);
assert.deepEqual(productGallery(rhino, false), [5, 1, 2, 3, 4]);
assert.deepEqual(productGallery([1, 2], true), [1, 2, "model"]);
assert.deepEqual(productGallery([1], true), [1, "model"]);

// Each scene keeps its cover and has a wireframe view in the still gallery.
for (const [id, wireframe] of [
  [9, 6], [10, 5], [12, 6], [13, 6], [15, 5], [25, 5], [28, 5],
  [29, 5], [46, 6], [51, 5], [52, 5], [53, 7], [54, 7],
]) {
  const count = previewGalleryCount(id);
  assert.ok(count >= wireframe && count <= 7);
  assert.equal(galleryViewName(id, 1), "대표 이미지");
  assert.match(galleryViewName(id, wireframe), /와이어프레임/);
  assert.equal(gallerySource(id, "cover", "", wireframe), `/images/details/${id}-${wireframe}.webp`);
}
assert.match(galleryViewName(9, 7), /단독 모델링/);
assert.match(galleryViewName(29, 4), /단독 모델링/);
