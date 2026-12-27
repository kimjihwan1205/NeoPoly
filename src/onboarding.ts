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
    seconds: 25.87,
    actions: [
      at("마음에 드는 작품을 클릭합니다", 0),
      at("원하는 이미지를 드래그 앤 드롭으로 추가합니다", 3.2),
      at("레퍼런스 칸에 놓습니다", 8.21),
      at("담을 보드를 고릅니다", 11.52),
      at("상단 Board를 엽니다", 14.48),
      at("담은 보드를 열어 확인합니다", 17.44),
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
    seconds: 210.1,
    actions: [
      at("상단 AI Studio 메뉴 열기", 0),
      at("원하는 방식 선택", 2.77),
      at("워크플로우 안내 확인", 8.38),
      at("보드에서 가져오기", 11.51),
      at("레퍼런스 탭 열기", 14.15),
      at("보드 목록 펼치기", 16.62),
      at("가져올 보드 선택", 18.92),
      at("레퍼런스 고르기", 21.45),
      at("한 장 더 고르기", 23.74),
      at("고른 이미지 가져오기", 25.97),
      at("채팅에 아이디어 입력", 28.77),
      at("아이디어 보내기", 32.9),
      at("프롬프트 초안 작성", 36.24),
      at("프롬프트 확인 후 작업 시작", 40.82),
      at("컨셉 샘플 선택", 43.71),
      at("턴어라운드 선택", 46.18),
      at("이미지 모듈화 선택", 48.64),
      at("선택한 설정으로 정교화", 50.93),
      at("일관성 문제 바로 적용", 53.78),
      at("남은 문제도 바로 적용", 58.24),
      at("일관성 통과 후 모듈화 진행", 71.97),
      at("AI가 찾은 부위 확인", 79.99),
      at("모듈 리스트 확정", 83.1),
      at("모듈 세트 추가 (1/3)", 87.04),
      at("모듈 세트 추가 (2/3)", 98.24),
      at("모듈 세트 추가 (3/3)", 109.37),
      at("추가한 세트 확인 후 완료", 120.57),
      at("모델 한 바퀴 돌려 보기", 130.69),
      at("3D 모듈 세트 열기", 137.64),
      at("첫 번째 세트 4방향 보기", 140.72),
      at("두 번째 세트 4방향 보기", 150.98),
      at("세 번째 세트 4방향 보기", 161.24),
      at("네 번째 세트 4방향 보기", 174.36),
      at("리메시 단계로 넘어가기", 187.48),
      at("텍스처 최적화 단계로 넘어가기", 190.2),
      at("저장하기", 193.11),
      at("렌더 이미지 생성", 197.86),
      at("프로젝트 저장", 204.61),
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
