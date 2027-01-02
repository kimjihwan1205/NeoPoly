import { useEffect, useMemo, useState } from "react";
import { priceError } from "./contentManagement";
import { readJSON, removeStoredValue, useStoredState, writeJSON } from "./localStore";
import { isMobileMode, isOrcProject } from "./demoMode";
import { PROJECT_STORAGE_KEY } from "./workflowState";
import type { CoverFrames } from "./galleryFraming";
import type { SheetViews } from "./useGalleryAnalysis";

// The single demo work can have several project saves. This key is deliberately
// independent of project IDs, the sample catalogue and the user's older drafts.
export const PUBLICATION_KEY = "neopoly_publication_v1:orc-demo";
export const DRAFT_KEY = "neopoly_publication_draft_v1:orc-demo";
export const PUBLICATION_EVENT = "neopoly:open-publication";
export const PUBLIC_ASSET_ID = 10002;
export const REVIEW_MS = 15_000;
export const CATEGORIES = ["캐릭터", "크리처", "환경·건축", "소품·장비", "탈것", "기타"];
export const LICENSES = ["개인 작업용", "상업 프로젝트용"];
export const INQUIRIES = { commission: "제품 의뢰", headhunting: "헤드헌팅", other: "기타" };
export const STATUS = { public: "공개 중", review: "심사 중", selling: "판매 중" };
export const SAMPLE_FILE = "Orc_Warrior.zip";

type InquiryType = keyof typeof INQUIRIES;
export type PublicationDraft = {
  projectId: number;
  title: string;
  description: string;
  image: string;
  images: string[];
  coverFrames?: CoverFrames;
  sheetViews?: SheetViews;
  category: string;
  tags: string;
  channel: "art" | "market" | null;
  inquiryTypes: InquiryType[];
  price: string;
  license: string;
  fileName: string;
};
export type Publication = Omit<PublicationDraft, "channel" | "price" | "tags"> & {
  sourceWorkId: "orc-demo";
  id: string;
  channel: "art" | "market";
  price: number;
  tags: string[];
  status: keyof typeof STATUS;
  createdAt: number;
  updatedAt: number;
  reviewEndsAt: number;
};

// These starter projects already have matching Discover listings, including
// the two image-only POSCO works. The sample Orc is separate from a user's post.
const listedProjectChannels = new Map<number, Publication["channel"]>([
  [1, "market"],
  [3, "art"],
  [4, "market"],
  [5, "market"],
  [6, "market"],
  [7, "art"],
  [8, "art"],
]);

export function projectPublication(projectId: number, publication: Publication | null) {
  if (publication?.projectId === projectId) {
    return publication.status === "review"
      ? { state: "review", channel: publication.channel } as const
      : { state: "registered", channel: publication.channel, assetId: PUBLIC_ASSET_ID } as const;
  }
  const channel = listedProjectChannels.get(projectId);
  return channel
    ? { state: "registered", channel, assetId: projectId } as const
    : null;
}

export function openPublication(projectId?: number) {
  window.dispatchEvent(new CustomEvent(PUBLICATION_EVENT, { detail: projectId }));
}

export function editPublication() {
  window.dispatchEvent(new CustomEvent(PUBLICATION_EVENT, { detail: "edit" }));
}

export function resetPublication() {
  return removeStoredValue(PUBLICATION_KEY);
}

export function splitTags(text: string) {
  return [...new Set(text.split(/[,#\n]/).map((tag) => tag.trim()).filter(Boolean))];
}

export function publicationError(draft: PublicationDraft, page: "info" | "settings") {
  if (page === "info") {
    if (draft.title.trim().length < 2 || draft.title.trim().length > 80) return "제목은 2~80자로 입력해 주세요.";
    if (!draft.description.trim() || draft.description.trim().length > 3000) return "작품 설명을 3,000자 이내로 작성해 주세요.";
    if (!CATEGORIES.includes(draft.category)) return "카테고리를 선택해 주세요.";
    const tags = splitTags(draft.tags);
    if (tags.length > 10 || tags.some((tag) => tag.length > 20)) return "태그는 최대 10개, 각 20자까지 입력할 수 있어요.";
    if (!draft.image || !draft.images.includes(draft.image)) return "대표 이미지를 선택해 주세요.";
  } else if (draft.channel === "market") {
    const error = priceError(draft.price);
    if (error) return error;
    if (!LICENSES.includes(draft.license)) return "마켓에 표시할 라이선스를 선택해 주세요.";
    if (draft.fileName !== SAMPLE_FILE) return "판매 파일을 추가해 주세요.";
  } else if (draft.channel !== "art") {
    return "등록할 곳을 선택해 주세요.";
  }
  return "";
}

// Derive approval from the current request's deadline. No timer ever writes
// storage, so a reset or a later registration cannot be undone by an old review.
export function publicationAt(item: Publication | null, now: number): Publication | null {
  if (!item || item.sourceWorkId !== "orc-demo") return null;
  if (item.status === "review" && now >= item.reviewEndsAt) {
    return { ...item, status: "selling", updatedAt: item.reviewEndsAt };
  }
  return item;
}

export const readPublication = () => publicationAt(readJSON<Publication | null>(PUBLICATION_KEY, null), Date.now());

export function usePublication() {
  const [stored] = useStoredState<Publication | null>(PUBLICATION_KEY, null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (stored?.status !== "review") return;
    const refresh = () => setTick((value) => value + 1);
    const timer = window.setTimeout(refresh, Math.max(0, stored.reviewEndsAt - Date.now()) + 20);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [stored]);
  return useMemo(() => publicationAt(stored, Date.now()), [stored, tick]);
}

export function publicationChange(
  draft: PublicationDraft,
  existing: Publication | null,
  editing: Publication | null,
  now: number,
): Publication | string {
  if (editing) {
    if (!existing || existing.id !== editing.id || existing.updatedAt !== editing.updatedAt) {
      return "등록 정보가 변경되었어요. 닫고 최신 정보에서 다시 수정해 주세요.";
    }
    if (existing.status === "review") return "심사가 끝난 뒤에 수정할 수 있어요.";
    if (existing.channel !== draft.channel || existing.projectId !== draft.projectId) return "등록한 곳과 원본은 변경할 수 없어요.";
  } else if (existing) {
    return "이미 등록된 작품입니다. 내 작품에서 확인해 주세요.";
  }
  const error = publicationError(draft, "info") || publicationError(draft, "settings");
  if (error || !draft.channel) return error || "등록할 곳을 선택해 주세요.";
  const market = draft.channel === "market";
  return {
    projectId: draft.projectId,
    sourceWorkId: "orc-demo",
    id: existing?.id ?? crypto.randomUUID(),
    channel: draft.channel,
    title: draft.title.trim(),
    description: draft.description.trim(),
    category: draft.category,
    image: draft.image,
    images: [draft.image, ...draft.images.filter((image) => image !== draft.image)],
    coverFrames: draft.coverFrames,
    sheetViews: Object.fromEntries(Object.entries(draft.sheetViews ?? {}).filter(([src]) => draft.images.includes(src))),
    tags: splitTags(draft.tags),
    price: market ? Number(draft.price) : 0,
    license: market ? draft.license : "",
    fileName: market ? draft.fileName : "",
    inquiryTypes: market ? [] : draft.inquiryTypes,
    status: existing?.status ?? (market ? "review" : "public"),
    reviewEndsAt: existing?.reviewEndsAt ?? (market ? now + REVIEW_MS : 0),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

export async function savePublication(draft: PublicationDraft, editing: Publication | null): Promise<string> {
  const save = () => {
    if (!editing && isMobileMode()) return "신규 등록은 PC에서 이용할 수 있어요.";
    if (!editing) {
      const projects = readJSON<Parameters<typeof isOrcProject>[0][]>(PROJECT_STORAGE_KEY, []);
      const deleted = readJSON<number[]>("neopoly_deleted_project_ids", []);
      const project = projects.find((item) => item.id === draft.projectId) ?? { id: draft.projectId };
      if (deleted.includes(project.id) || !isOrcProject(project)) {
        return "등록할 프로젝트를 다시 선택해 주세요.";
      }
    }
    const next = publicationChange(draft, readPublication(), editing, Date.now());
    if (typeof next === "string") return next;
    return writeJSON(PUBLICATION_KEY, next) ? "" : "저장하지 못했습니다. 브라우저 저장 공간을 확인한 후 다시 시도해 주세요.";
  };
  try {
    // Serialize two open tabs racing to register the same work, when supported.
    return navigator.locks ? await navigator.locks.request(PUBLICATION_KEY, save) : save();
  } catch {
    return "등록 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  }
}
