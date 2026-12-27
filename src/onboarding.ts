import { readJSON, writeJSON } from "./localStore";

/**
 * First-visit onboarding guide.
 *
 * Each chapter plays one short clip recorded from the real NeoPoly screens.
 * The cursor, target outlines and speech bubbles are burned into the clip
 * (verification/onboarding/recording); `actions` mirror its timeline.json.
 * `start` is the second in the clip at which that action's bubble appears.
 */
export interface OnboardingAction {
  label: string;
  start: number;
}

export interface OnboardingChapter {
  id: string;
  label: string;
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
    id: "references",
    label: "레퍼런스",
    note: "담은 이미지는 Board의 레퍼런스에서 다시 볼 수 있어요.",
    video: "/onboarding/01-references.mp4",
    poster: "/onboarding/01-references.jpg",
    seconds: 32.16,
    actions: [
      at("마음에 드는 작품을 클릭합니다", 0),
      at("원하는 이미지를 드래그 앤 드롭으로 추가합니다", 7.34),
      at("레퍼런스 칸에 놓습니다", 12.41),
      at("담을 보드를 고릅니다", 15.72),
      at("상단 Board를 엽니다", 20.66),
      at("담은 보드를 열어 확인합니다", 23.63),
    ],
  },
  {
    id: "notes",
    label: "메모",
    note: "메모는 지금 사용 중인 브라우저에 저장돼요.",
    video: "/onboarding/02-notes.mp4",
    poster: "/onboarding/02-notes.jpg",
    seconds: 29.31,
    actions: [
      at("하단 패널을 엽니다", 0),
      at("노트 추가를 누릅니다", 2.85),
      at("보던 화면에서 바로 메모합니다", 5.45),
      at("저장하면 패널에 바로 보여요", 10.72),
      at("원하는 이미지를 드래그 앤 드롭으로 추가합니다", 15.75),
      at("최근 노트 칸에 놓습니다", 21.09),
      at("방금 쓴 노트를 고릅니다", 24.51),
    ],
  },
  {
    id: "studio",
    label: "AI Studio",
    note: "영상 속 답변·이미지·3D 결과는 미리 준비한 시연용 샘플이에요.",
    video: "/onboarding/03-studio.mp4",
    poster: "/onboarding/03-studio.jpg",
    seconds: 247.23,
    actions: [
      at("상단 AI Studio 메뉴 열기", 0),
      at("원하는 방식 선택", 2.73),
      at("워크플로우 안내 확인", 11.16),
      at("시작 방법 선택", 14.28),
      at("가져올 자료 선택", 21.95),
      at("보드 목록 펼치기", 27.55),
      at("원하는 보드 선택", 29.81),
      at("원하는 레퍼런스 선택", 34.55),
      at("고른 이미지 가져오기", 40.39),
      at("채팅창에 만들고 싶은 이미지 입력", 43.16),
      at("대화한 내용이 프롬프트로 자동 작성", 49),
      at("추천 답변 중 원하는 내용 선택", 51.48),
      at("대화를 이어 가며 프롬프트 완성", 57.63),
      at("프롬프트 확인 후 작업 시작", 67.32),
      at("원하는 컨셉 선택", 70.18),
      at("필요한 작업 선택", 75.62),
      at("선택한 설정으로 정교화", 83.52),
      at("일관성 문제 바로 적용", 86.37),
      at("남은 문제도 바로 적용", 90.85),
      at("일관성 통과 후 모듈화 진행", 104.25),
      at("AI가 찾은 부위 확인", 112.23),
      at("모듈 리스트 확정", 115.24),
      at("모듈 세트 추가 (1/3)", 119.14),
      at("모듈 세트 추가 (2/3)", 130.28),
      at("모듈 세트 추가 (3/3)", 141.43),
      at("추가한 세트 확인 후 완료", 152.64),
      at("모델 한 바퀴 돌려 보기", 162.75),
      at("3D 모듈 세트 열기", 169.67),
      at("첫 번째 세트 4방향 보기", 172.74),
      at("두 번째 세트 4방향 보기", 183.02),
      at("세 번째 세트 4방향 보기", 193.28),
      at("네 번째 세트 4방향 보기", 206.36),
      at("리메시 단계로 넘어가기", 219.46),
      at("최적화 목적 선택", 222.36),
      at("텍스처 최적화 단계로 넘어가기", 227.81),
      at("저장하기", 230.24),
      at("렌더 이미지 생성", 234.96),
      at("프로젝트 저장", 241.73),
    ],
  },
  {
    id: "upload",
    label: "제품 등록",
    note: "등록 직전 미리보기까지만 보여줘요. 실제 공개·판매는 되지 않아요.",
    video: "/onboarding/04-upload.mp4",
    poster: "/onboarding/04-upload.jpg",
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

/** Header label such as "4단계 · 약 2분", from the real clip lengths. */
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
