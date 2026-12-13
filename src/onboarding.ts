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
  /** Clip length in seconds (keep in sync with the mp4; used for the "약 N분" label). */
  seconds: number;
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
    seconds: 11.6,
    actions: [at("마켓 선택", 0), at("작품 열기", 1.93), at("스크롤해서 가격 확인", 4.23), at("장바구니에 추가", 8.35)],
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
    seconds: 25.6,
    // Recorded by verification/onboarding/recording/ch2-references.mjs; start times come from its timeline.
    actions: [
      at("이미지를 하단 독으로 끌기", 0),
      at("레퍼런스 칸에 놓기", 2.57),
      at("담을 보드 고르기", 4.41),
      at("스크롤해서 다른 이미지 찾기", 6.16),
      at("다른 이미지도 독으로 끌기", 10.08),
      at("같은 보드에 한 장 더 담기", 12.85),
      at("상단 Board 열기", 14.9),
      at("담은 보드 열기", 17),
      at("이름으로 이미지 검색", 19.06),
      at("담은 이미지 크게 보기", 21.56),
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
    seconds: 11.77,
    actions: [at("노트 열기", 0), at("노트 편집 누르기", 2.05), at("참고할 내용 입력", 4.17), at("노트 저장", 7.79)],
  },
  {
    id: "studio",
    label: "AI Studio",
    eyebrow: "AI Studio",
    title: "컨셉 이미지부터 3D 모델까지",
    description: "보드에서 레퍼런스를 불러와 컨셉 이미지를 만들고, 턴어라운드 일관성을 맞춰 모듈 세트를 추가한 뒤 3D 모델을 세트별로 살펴보고 렌더 이미지와 함께 저장해요.",
    note: "영상 속 답변·이미지·3D 결과는 미리 준비한 시연용 샘플이에요.",
    video: "/onboarding/04-studio.mp4",
    poster: "/onboarding/04-studio.jpg",
    seconds: 165.2,
    actions: [
      at("상단 AI Studio 메뉴 열기", 0),
      at("Full Workflow 시작", 1.94),
      at("워크플로우 안내 확인", 3.89),
      at("보드에서 가져오기", 6.23),
      at("레퍼런스 탭 열기", 8.09),
      at("보드 목록 펼치기", 9.79),
      at("가져올 보드 선택", 11.49),
      at("레퍼런스 고르기", 13.24),
      at("한 장 더 고르기", 14.94),
      at("고른 이미지 가져오기", 16.64),
      at("채팅에 아이디어 입력", 18.65),
      at("아이디어 보내기", 21.93),
      at("프롬프트 초안 작성", 24.44),
      at("프롬프트 확인 후 작업 시작", 28.08),
      at("컨셉 샘플 선택", 30.19),
      at("턴어라운드 선택", 31.89),
      at("이미지 모듈화 선택", 33.59),
      at("선택한 설정으로 정교화", 35.29),
      at("일관성 문제 바로 적용", 37.35),
      at("남은 문제도 바로 적용", 40.95),
      at("일관성 통과 후 모듈화 진행", 51.7),
      at("AI가 찾은 부위 확인", 58.39),
      at("모듈 리스트 확정", 60.63),
      at("모듈 세트 추가 (1/3)", 63.76),
      at("모듈 세트 추가 (2/3)", 72.48),
      at("모듈 세트 추가 (3/3)", 81.18),
      at("추가한 세트 확인 후 완료", 89.96),
      at("모델 한 바퀴 돌려 보기", 99.3),
      at("3D 모듈 세트 열기", 106),
      at("첫 번째 세트 4방향 보기", 108.3),
      at("두 번째 세트 4방향 보기", 116.84),
      at("세 번째 세트 4방향 보기", 125.39),
      at("네 번째 세트 4방향 보기", 136.75),
      at("리메시 단계로 넘어가기", 148.15),
      at("텍스처 최적화 단계로 넘어가기", 150.06),
      at("저장하기", 151.99),
      at("렌더 이미지 생성", 155.25),
      at("프로젝트 저장", 160.49),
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
    seconds: 11.03,
    actions: [
      at("콘텐츠 관리 열기", 0),
      at("새 콘텐츠 업로드", 1),
      at("등록할 프로젝트 선택", 2.27),
      at("마켓에서 판매 선택", 3.3),
      at("작품 정보 확인", 4.13),
      at("카테고리 확인 후 다음", 5.2),
      at("가격 · 라이선스 입력", 6.27),
      at("등록 정보 최종 확인", 7.57),
    ],
  },
];

/** Header label such as "5단계 · 약 2분", from the real clip lengths. */
export function guideLengthLabel(chapters: OnboardingChapter[] = ONBOARDING_CHAPTERS): string {
  const total = chapters.reduce((sum, chapter) => sum + chapter.seconds, 0);
  const minutes = Math.max(1, Math.round(total / 60));
  return `${chapters.length}단계 · 약 ${minutes}분`;
}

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
