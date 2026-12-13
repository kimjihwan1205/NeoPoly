import { readJSON, writeJSON } from "./localStore";

/**
 * First-visit onboarding guide.
 *
 * Each chapter plays one short clip recorded from the real NeoPoly screens.
 * The cursor and numbered target badges are burned into the clip; the
 * `actions` below mirror those numbers so the text list can follow along.
 * `start` is the second in the clip at which that numbered action begins.
 */
export interface OnboardingAction {
  label: string;
  start: number;
}

export interface OnboardingChapter {
  id: string;
  label: string;
  eyebrow: string;
  title: string;
  description: string;
  /** Plain statement of what is a demo, so nothing reads as a live result. */
  note: string;
  video: string;
  poster: string;
  actions: OnboardingAction[];
}

const at = (label: string, start: number): OnboardingAction => ({ label, start });

export const ONBOARDING_CHAPTERS: OnboardingChapter[] = [
  {
    id: "discover",
    label: "작품 탐색",
    eyebrow: "Discover",
    title: "작품 둘러보고 구매 정보 보기",
    description: "마켓에서 작품을 열고 가격을 확인한 뒤 장바구니에 담아요.",
    note: "시연 화면이에요. 실제 결제는 일어나지 않아요.",
    video: "/onboarding/01-discover.mp4",
    poster: "/onboarding/01-discover.jpg",
    actions: [at("마켓 선택", 0), at("엘프궁수 작품 열기", 1), at("장바구니에 추가", 2.17)],
  },
  {
    id: "references",
    label: "레퍼런스",
    eyebrow: "Board",
    title: "마음에 드는 이미지 모아두기",
    description: "작품 이미지를 하단 독으로 끌면 클릭 없이 독이 펼쳐져요. 보드에 담고, 스크롤해서 아래 이미지도 한 장 더 담아요.",
    note: "담은 이미지는 Board의 레퍼런스에서 다시 볼 수 있어요.",
    video: "/onboarding/02-references.mp4",
    poster: "/onboarding/02-references.jpg",
    // Re-recorded from the real app in one take; start times come from the recording log
    // (verification/onboarding/references-rerecord/after-timeline.json).
    actions: [
      at("첫 이미지를 하단 독으로 끌기", 0),
      at("레퍼런스 칸에 놓기", 1.3),
      at("캐릭터 컨셉에 담기", 2.28),
      at("스크롤해서 아래 이미지로 이동", 4.5),
      at("두 번째 이미지를 독으로 끌기", 7.84),
      at("같은 보드에 한 장 더 담기", 9.36),
      at("상단 Board 열기", 11.42),
      at("캐릭터 컨셉 열기", 13.37),
      at("엘프궁수 검색", 15.3),
      at("두 번째 이미지 크게 보기", 17.89),
    ],
  },
  {
    id: "notes",
    label: "메모",
    eyebrow: "Board · 메모",
    title: "작업 아이디어를 메모로 남기기",
    description: "보드에서 노트를 열고, 작업할 때 참고할 점을 적어 저장해요.",
    note: "메모는 지금 사용 중인 브라우저에 저장돼요.",
    video: "/onboarding/03-notes.mp4",
    poster: "/onboarding/03-notes.jpg",
    actions: [at("엘프 궁수 노트 열기", 0), at("노트 편집 누르기", 0.77), at("참고할 내용 입력", 1.67), at("노트 저장", 2.6)],
  },
  {
    id: "studio",
    label: "AI Studio",
    eyebrow: "AI Studio",
    title: "컨셉 이미지부터 3D 모델까지",
    description: "보드에서 레퍼런스를 불러오고 프롬프트를 정리한 뒤, 이미지와 3D 단계를 차례로 살펴봐요.",
    note: "영상 속 답변·이미지·3D 결과는 미리 준비한 시연용 샘플이에요.",
    video: "/onboarding/04-studio.mp4",
    poster: "/onboarding/04-studio.jpg",
    actions: [
      at("상단 AI Studio 메뉴 열기", 0),
      at("Full Workflow 시작", 1),
      at("워크플로우 안내 확인", 2.23),
      at("보드에서 가져오기", 4.5),
      at("레퍼런스 탭 열기", 5.67),
      at("보드 목록 펼치기", 6.77),
      at("오크 전사 무드 선택", 7.5),
      at("첫 레퍼런스 선택", 8.33),
      at("두 번째 레퍼런스 선택", 9.2),
      at("선택한 두 장 가져오기", 9.9),
      at("채팅에 아이디어 입력", 10.87),
      at("아이디어 보내기", 13.2),
      at("샘플 답변 확인 후 초안 편집", 14.83),
      at("프롬프트 확인 후 작업 시작", 17.17),
      at("오크 컨셉 샘플 선택", 19.5),
      at("턴어라운드 선택", 21.17),
      at("이미지 모듈화 선택", 22.53),
      at("선택한 설정으로 정교화", 23.4),
      at("여러 각도 확인 후 모듈화", 25.07),
      at("파츠 리스트 확정", 27.27),
      at("장비 세트 확인 후 완료", 29.3),
      at("와이어프레임으로 전환", 31.4),
    ],
  },
  {
    id: "upload",
    label: "제품 등록",
    eyebrow: "콘텐츠 관리",
    title: "마켓 등록 정보 준비하기",
    description: "등록할 프로젝트를 고르고 작품 정보, 가격과 라이선스를 확인해요.",
    note: "등록 직전 미리보기까지만 보여줘요. 실제 공개·판매는 되지 않아요.",
    video: "/onboarding/05-upload.mp4",
    poster: "/onboarding/05-upload.jpg",
    actions: [
      at("콘텐츠 관리 열기", 0),
      at("새 콘텐츠 업로드", 1),
      at("오크 프로젝트 선택", 2.27),
      at("마켓에서 판매 선택", 3.3),
      at("작품 정보 확인", 4.13),
      at("카테고리 확인 후 다음", 5.2),
      at("가격 · 라이선스 입력", 6.27),
      at("등록 정보 최종 확인", 7.57),
    ],
  },
];

/** Index of the numbered action that is current at `time` seconds into the clip. */
export function activeActionIndex(actions: OnboardingAction[], time: number): number {
  let index = 0;
  for (let i = 0; i < actions.length; i += 1) {
    if (time + 0.001 >= actions[i].start) index = i;
    else break;
  }
  return index;
}

export const ONBOARDING_STORAGE_KEY = "neopoly_onboarding_v1";

interface OnboardingRecord {
  dismissedAt?: string;
}

/** Reuse the original dismissal record so returning visitors never receive a new prompt. */
export function shouldShowOnboardingHint(storage?: Pick<Storage, "getItem">): boolean {
  const record = readJSON<OnboardingRecord>(ONBOARDING_STORAGE_KEY, {}, storage);
  return typeof record?.dismissedAt !== "string";
}

/** Remember a dismissed or used hint. The guide itself is always opt-in. */
export function markOnboardingHintDismissed(
  storage?: Pick<Storage, "setItem">,
  now: Date = new Date(),
): boolean {
  return writeJSON(ONBOARDING_STORAGE_KEY, { dismissedAt: now.toISOString() }, storage);
}
