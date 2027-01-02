import assert from "node:assert/strict";
import test from "node:test";
import {
  DRAFT_KEY, PUBLIC_ASSET_ID, PUBLICATION_KEY, REVIEW_MS, SAMPLE_FILE,
  projectPublication, publicationAt, publicationChange, publicationError, readPublication,
  resetPublication, savePublication, type Publication, type PublicationDraft,
} from "./publication";
import { priceError } from "./contentManagement";
import { PROJECT_STORAGE_KEY } from "./workflowState";

const draft: PublicationDraft = {
  projectId: 2, channel: "market", title: "오크 전사", description: "방어구를 장착한 오크",
  image: "/orc2.jpg", images: ["/orc1.jpg", "/orc2.jpg"], category: "캐릭터",
  tags: "#오크, #오크,전사", price: "1004000", license: "개인 작업용",
  fileName: SAMPLE_FILE, inquiryTypes: ["other"],
};
const art = { ...draft, channel: "art" } as const;
const registered = (draft: PublicationDraft, at: number) => {
  const result = publicationChange(draft, null, null, at);
  assert.ok(typeof result !== "string");
  return result;
};

test("starter projects use their Discover channels, including image-only Art projects", () => {
  for (const [channel, ids] of [["market", [1, 4, 5, 6]], ["art", [3, 7, 8]]] as const) {
    for (const id of ids) {
      assert.deepEqual(projectPublication(id, null), { state: "registered", channel, assetId: id });
    }
  }
  assert.equal(projectPublication(2, null), null);
  assert.equal(projectPublication(1700000000000, null), null);
});

test("only the submitted Orc save links to the user's published work, after review if needed", () => {
  const copyId = 1700000000000;
  const copy = registered({ ...art, projectId: copyId }, 100);
  const listed = { state: "registered", assetId: PUBLIC_ASSET_ID };
  assert.deepEqual(projectPublication(copyId, copy), { ...listed, channel: "art" });
  assert.equal(projectPublication(2, copy), null);
  assert.deepEqual(projectPublication(1, copy), { state: "registered", channel: "market", assetId: 1 });
  const market = registered(draft, 100);
  assert.deepEqual(projectPublication(2, market), { state: "review", channel: "market" });
  assert.equal(projectPublication(copyId, market), null);
  assert.deepEqual(projectPublication(2, publicationAt(market, market.reviewEndsAt)), { ...listed, channel: "market" });
  assert.equal(projectPublication(2, null), null);
});

test("prices never coerce blank, negative, decimal or invalid discounts into a sale", () => {
  for (const wrong of ["", " ", "-1", "0", "999", "1.5", "1500.5", "1e5", "100000001", "Infinity", "NaN"]) {
    assert.ok(priceError(wrong));
    assert.ok(publicationError({ ...draft, price: wrong }, "settings"));
  }
  assert.ok(priceError("75000", "75000"));
  assert.ok(priceError("75000", "85000"));
  assert.ok(priceError("75000", ""));
  assert.equal(priceError("75000", "74000"), "");
  assert.equal(priceError("100000000", "1000"), "");
});

test("art is public immediately and has no market file, price or license", () => {
  const work = registered(art, 100);
  assert.equal(work.status, "public");
  assert.equal(work.price, 0);
  assert.equal(work.fileName, "");
  assert.equal(work.license, "");
  assert.deepEqual(work.inquiryTypes, ["other"]);
  assert.deepEqual(work.images, ["/orc2.jpg", "/orc1.jpg"]);
  assert.deepEqual(work.tags, ["오크", "전사"]);
  assert.equal(publicationAt(work, 100 + REVIEW_MS), work);
  assert.equal(typeof publicationChange(draft, work, null, 105), "string");
});

test("market requires license, price and demo attachment, and blocks both routes from submission", () => {
  for (const key of ["price", "license", "fileName", "title", "description", "image", "category"]) {
    assert.equal(typeof publicationChange({ ...draft, [key]: "" }, null, null, 2), "string");
  }
  const work = registered(draft, 1000);
  assert.equal(work.price, 1004000);
  assert.deepEqual(work.inquiryTypes, []);
  assert.equal(work.status, "review");
  assert.equal(publicationAt(work, 1000 + REVIEW_MS - 1)?.status, "review");
  const selling = publicationAt(work, 1000 + REVIEW_MS)!;
  assert.equal(selling.status, "selling");
  for (const existing of [work, selling]) {
    for (const channel of ["market", "art"] as const) {
      const renamedCopy = { ...draft, projectId: 12345, title: "새 제목", channel };
      assert.equal(typeof publicationChange(renamedCopy, existing, null, 34000), "string");
    }
  }
  assert.equal(typeof publicationChange(art, selling, selling, 34000), "string");
  assert.equal(typeof publicationChange(draft, work, work, 1001), "string");
  const edited = publicationChange({ ...draft, price: "45000", title: "새 제목" }, selling, selling, 34500);
  assert.ok(typeof edited !== "string");
  assert.equal(edited.price, 45000);
  assert.equal(edited.status, "selling");
  assert.equal(edited.id, work.id);
  assert.equal(edited.createdAt, work.createdAt);
  assert.equal(typeof publicationChange(draft, edited, selling, 35000), "string");
  assert.equal(typeof publicationChange(draft, null, selling, 35000), "string");
});

test("isolated reset during review preserves previous data, subsequent art and mobile editing", async (t) => {
  const preserved = new Map<string,string>([
    [PROJECT_STORAGE_KEY, JSON.stringify([{id: 17, name:"오크"}, {id: 99, sourceWorkId:"orc-demo"}])],
    ["neopoly_content_items_v1", '[{"id":"7","price":15000}]'],
    ["neopoly_reference_boards_v1", '[{"id":"orc"}]'],
    [DRAFT_KEY, '{"title":"작성 중"}'],
  ]);
  const storage = new Map(preserved);
  let phone = false;
  let full = false;
  const mock = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (full) throw new Error("storage full");
        storage.set(key, value);
      },
      removeItem: (key: string) => storage.delete(key),
    },
    matchMedia: () => ({matches: phone}),
    dispatchEvent: () => true,
  };
  const previousWindow = globalThis.window;
  Object.defineProperty(globalThis, "window", { configurable: true, value: mock });
  t.after(() => {
    if (previousWindow) Object.defineProperty(globalThis, "window", { configurable: true, value: previousWindow });
    else Reflect.deleteProperty(globalThis, "window");
  });
  assert.ok(await savePublication({ ...draft, projectId: 17 }, null), "a title match is not the demo work");
  full = true;
  assert.ok(await savePublication(draft, null));
  assert.equal(readPublication(), null);
  full = false;
  assert.equal(await savePublication(draft, null), "");
  const oldReview = readPublication()!;
  assert.equal(oldReview.status, "review");
  assert.ok(await savePublication(art, null));
  assert.ok(resetPublication());
  assert.deepEqual(storage, preserved);
  assert.equal(await savePublication({ ...art, projectId: 99 }, null), "");
  const savedArt = JSON.parse(storage.get(PUBLICATION_KEY)!) as Publication;
  assert.equal(publicationAt(savedArt, oldReview.reviewEndsAt + 20)?.status, "public");
  phone = true;
  assert.equal(await savePublication({ ...art, projectId: 99, title: "폰에서 수정" }, savedArt), "");
  assert.equal(readPublication()?.title, "폰에서 수정");
  assert.ok(resetPublication());
  assert.ok(await savePublication(art, null));
  assert.deepEqual(storage, preserved);
  phone = false;
  assert.equal(await savePublication(draft, null), "");
  assert.notEqual(readPublication()?.id, oldReview.id);
  assert.ok(resetPublication());
  assert.deepEqual(storage, preserved);
});
