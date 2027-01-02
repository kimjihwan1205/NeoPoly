import catalog from "./imageVariants.json";

export const PRODUCT_DETAIL_CONTAINER_CLASS =
  "mx-auto w-full max-w-[2560px] px-4 pb-8 pt-1 sm:px-6 sm:pt-4 lg:pt-0 2xl:px-8 min-[2200px]:px-10";

// Count the cover first. A single-image publication keeps the model after its cover.
export function productGallery(orders: readonly number[], hasModel: boolean) {
  const gallery: (number | "model")[] = [...orders];
  if (hasModel) gallery.splice(2, 0, "model");
  return gallery;
}

// Each catalog entry can launch with just a cover and gain more stills later.
export function previewGalleryCount(id: number) {
  let count = 1;
  while (Object.hasOwn(catalog, `/images/details/${id}-${count + 1}.webp`)) count++;
  return count;
}

// The neutral turnaround and its wireframe illustration are adjacent in these galleries.
const turnaroundIds = new Set([
  11, 16, 17, 19, 20, 22, 25, 26, 27, 34, 37, 38, 39,
  40, 41, 42, 44, 46, 47, 48, 49, 50, 53, 54, 55, 60,
]);

const environmentViews: Record<number, Record<number, string>> = {
  9: { 5: "주택과 조경 모형", 6: "주택 와이어프레임", 7: "목조 주택 단독 모델링" },
  10: { 4: "주방 단면 모델링", 5: "주방 와이어프레임" },
  12: { 6: "콘크리트 주택 와이어프레임" },
  13: { 6: "사일로와 이송 설비 와이어프레임" },
  15: { 4: "골목 상점과 아치 모델링", 5: "골목 상점과 아치 와이어프레임" },
  25: { 5: "숲과 개울 와이어프레임" },
  28: { 4: "항구 도시 모델링", 5: "항구 도시 와이어프레임" },
  29: { 4: "테라스 오피스 단독 모델링", 5: "테라스 오피스 와이어프레임" },
  46: { 6: "요새 성문 와이어프레임" },
  51: { 4: "성채와 아치교 모델링", 5: "성채와 아치교 와이어프레임" },
  52: { 4: "유리 외벽 빌딩 단독 모델링", 5: "유리 외벽 빌딩 와이어프레임" },
  53: { 7: "전장 지형 와이어프레임" },
  54: { 6: "네온 도시 건축물 모델링", 7: "네온 도시 건축물 와이어프레임" },
};

export function galleryViewName(id: number, order: number) {
  if (order === 1) return "대표 이미지";
  const environment = environmentViews[id]?.[order];
  if (environment) return environment;
  if (turnaroundIds.has(id)) {
    if (order === 3) return "정면·측면·후면 턴어라운드";
    if (order === 4) return "턴어라운드 와이어프레임 시안";
  }
  return `상세 이미지 ${order - 1}`;
}

// The first eight collections have separately art-directed hero images.
export function gallerySource(id: number, cover: string, prefix: string, order: number) {
  if (prefix) return `/images/${prefix}${String(order).padStart(2, "0")}.png`;
  const image = `/images/details/${id}-${order}.webp`;
  return Object.hasOwn(catalog, image) ? image : cover;
}
