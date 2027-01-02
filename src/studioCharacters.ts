import { studioKits } from "./studioKits";

export const STUDIO_IDS = [2, 1, 3, 4, 5, 6] as const;
export type StudioId = (typeof STUDIO_IDS)[number];
type Slug = "elf" | "orc" | "wyvern" | "dinosaur" | "street" | "rhino";

export const isStudioId = (id: unknown): id is StudioId =>
  typeof id === "number" && STUDIO_IDS.some(value => value === id);

type StudioCharacter = {
  id: StudioId;
  slug: Slug;
  name: string;
  tag: string;
  sourceWorkId: `${Slug}-demo`;
  references: string[];
  views: string[];
  concepts: string[];
  cover: string;
  render: string;
  poster: string;
  prompt: string;
  environment: string;
  sets: string[];
  suggestions: string[];
  stages: string[];
};

export const CONCEPT_BATCH_SIZE = 4;
const validIndex = (index: number) => Number.isSafeInteger(index) && index >= 0 ? index : 0;
// Each batch follows the same four equipment and turnaround presets.
const variant = (index: number) => validIndex(index) % CONCEPT_BATCH_SIZE;

export function restoredConceptCount(selected: number, savedCount?: number) {
  const minimum = Math.max(validIndex(selected) + 1, validIndex(savedCount ?? 0));
  return Math.ceil(minimum / CONCEPT_BATCH_SIZE) * CONCEPT_BATCH_SIZE;
}

function plates(slug: Slug, kind: "turn" | "outfit", index: number) {
  return ["front", "angle", "side", "back"].map(view =>
    `/studio/${slug}/${kind}-${variant(index) + 1}-${view}.webp`);
}

function character(data: Omit<StudioCharacter, "sourceWorkId" | "views" | "concepts" | "cover" | "poster" | "sets">): StudioCharacter {
  const { id, slug } = data;
  return {
    ...data,
    sets: slug === "orc" ? ["해골 전사 세트", "중갑 전투 세트", "습격 전투 세트", "부족 정찰 세트"]
      : studioKits[slug].sets.map(set => set.title),
    sourceWorkId: `${slug}-demo`,
    cover: `/images/work_%20${id}.png`,
    poster: `/models/${slug}/poster.webp`,
    views: id === 2
      ? ["front", "45", "side", "back"].map(view => `/images/orc/orc_2D_${view}.png`)
      : plates(slug, "turn", 0),
    concepts: Array.from({ length: CONCEPT_BATCH_SIZE * 3 }, (_, i) => id === 2 && i < CONCEPT_BATCH_SIZE
      ? `/images/orc/orc_create0${i + 1}.png`
      : `/studio/${slug}/illustration-${i + 1}.webp`),
  };
}

const cast: Record<StudioId, StudioCharacter> = {
  1: character({
    id: 1, slug: "elf", name: "엘프 궁수", tag: "#엘프",
    references: ["01.jpg", "02.jpeg", "03.jpeg", "04.jpg", "05.jpg"].map(s => "/images/elf_re/elf_re" + s),
    render: "/images/Discover_in_elf01.png",
    prompt: "긴 금발의 엘프 궁수. 곡선형 활과 화살통, 은빛 어깨 장식, 몸에 맞는 가죽 갑옷.",
    environment: "오래된 숲에서 활시위를 당기는 엘프 궁수, 나뭇잎 사이로 들어오는 따뜻한 햇살",
    suggestions: ["활의 곡선 강조", "금속 장식 정리", "가죽 결 살리기", "화살 깃 다듬기"],
    stages: ["엘프 궁수의 로우폴리곤 메시 생성 중…", "어깨 장식의 각도를 맞추는 중…", "활시위를 팽팽하게 당기는 중…", "머리카락과 가죽에 질감을 입히는 중…"],
  }),
  2: character({
    id: 2, slug: "orc", name: "오크 전사", tag: "#오크",
    references: ["01.png", "02.jpg", "03.jpg", "04.jpg"].map(s => "/images/orc_re/orc_re" + s),
    render: "/images/Discover_in_orc01.png",
    prompt: "강인한 오크 전사. 초록 피부, 무거운 가죽과 금속 장비, 쇠가시가 박힌 나무 몽둥이.",
    environment: "거친 협곡 전장에 선 오크 전사, 완성된 3D 모델을 영화적인 조명과 먼지 낀 배경으로 렌더링",
    suggestions: ["어깨 갑옷 더 날카롭게", "무기 스파이크 크게", "허리 벨트 정리", "피부 주름 강조"],
    stages: ["오크 전사의 로우폴리곤 메시 생성 중…", "넓은 어깨에 갑옷을 맞추는 중…", "몽둥이에 쇠가시를 박는 중…", "가죽과 금속에 질감을 입히는 중…"],
  }),
  3: character({
    id: 3, slug: "wyvern", name: "와이번", tag: "#와이번",
    references: ["01.jpg", "02.jpg", "023.png"].map(s => "/images/wyvern_re/wyvern_re" + s),
    render: "/images/Discover_in_Wyvern01.png",
    prompt: "거대한 날개를 펼친 와이번. 긴 꼬리와 날카로운 발톱, 비늘과 날개막의 질감, 안장과 고삐.",
    environment: "안개 낀 협곡의 바위 위에서 날개를 펼친 와이번, 역광에 비치는 얇은 날개막",
    suggestions: ["날개막 얇게", "뿔의 곡선 강조", "꼬리 가시 정리", "비늘 결 살리기"],
    stages: ["와이번의 로우폴리곤 메시 생성 중…", "양쪽 날개의 뼈대를 펴는 중…", "날개막을 팽팽하게 펼치는 중…", "꼬리 끝까지 비늘을 입히는 중…"],
  }),
  4: character({
    id: 4, slug: "dinosaur", name: "공룡", tag: "#공룡",
    references: ["01", "02", "03", "04"].map(s => `/images/Dino_re/Dino_re${s}.jpg`),
    render: "/images/Discover_in_Dinosaur01.png",
    prompt: "여행 짐을 실은 초식 공룡. 긴 꼬리와 튼튼한 다리, 가죽 안장과 짐가방, 밧줄로 고정한 담요.",
    environment: "울창한 열대우림의 오솔길을 걷는 짐꾼 공룡, 이끼와 고사리 사이로 비치는 햇빛",
    suggestions: ["안장 높이 조절", "짐가방 크게", "밧줄 매듭 정리", "피부 주름 강조"],
    stages: ["공룡의 로우폴리곤 메시 생성 중…", "긴 꼬리의 균형을 잡는 중…", "안장에 여행 짐을 묶는 중…", "피부와 가죽에 질감을 입히는 중…"],
  }),
  5: character({
    id: 5, slug: "street", name: "스트릿 패션", tag: "#스트릿패션",
    references: ["01", "02", "03"].map(s => `/images/street_re/Street_re${s}.jpg`),
    render: "/images/Discover_in_Street01.png",
    prompt: "농구 코트의 스트릿 패션 캐릭터. 짧은 재킷과 이너, 여유 있는 바지, 하이톱 운동화.",
    environment: "도심 야외 농구 코트에서 점프하는 농구 선수, 오후 햇살과 콘크리트의 반사광",
    suggestions: ["재킷 볼륨 조절", "소매 주름 강조", "운동화 비율 정리", "원단 결 살리기"],
    stages: ["스트릿 패션 캐릭터의 로우폴리곤 메시 생성 중…", "재킷의 주름을 잡는 중…", "운동화 끈을 단단히 묶는 중…", "원단과 고무에 질감을 입히는 중…"],
  }),
  6: character({
    id: 6, slug: "rhino", name: "코뿔소 전사", tag: "#코뿔소",
    references: ["01", "02", "03", "04"].map(s => `/images/Rhino_re/Rhino_re${s}.jpg`),
    render: "/images/Discover_in_Rhino05.png",
    prompt: "육중한 코뿔소 전사. 커다란 뿔과 두꺼운 피부, 나무 갑옷과 금속 완갑, 넓은 어깨와 묵직한 주먹.",
    environment: "수풀에 둘러싸인 고대 유적에서 도끼를 치켜든 코뿔소 전사, 나무 갑옷을 비추는 햇살",
    suggestions: ["뿔의 곡선 강조", "나무 갑옷 다듬기", "완갑 두께 조절", "어깨 주름 강조"],
    stages: ["코뿔소의 로우폴리곤 메시 생성 중…", "묵직한 뿔을 다듬는 중…", "나무 갑옷을 몸에 맞추는 중…", "완갑에 금속 질감을 입히는 중…"],
  }),
};

export const studioCharacter = (id: StudioId) => cast[id];
export const studioViewLabels = (id: StudioId) => ["정면", id === 2 ? "45도" : "사선", "측면", "후면"];
export function studioSource(id: StudioId, index: number) {
  const { concepts } = cast[id];
  return concepts[validIndex(index) % concepts.length];
}

export function studioViews(id: StudioId, index: number) {
  return id === 2 || variant(index) === 0 ? cast[id].views : plates(cast[id].slug, "turn", index);
}

export function studioOutfitViews(id: Exclude<StudioId, 2>, index: number) {
  return plates(cast[id].slug, "outfit", index);
}

// Only the post-generation module browser and the saved model use this
// parallel set of stills. In particular, the source and turnaround stay 2D.
export function studioRenderImage(src: string) {
  return src.replace(/^(\/studio\/(?:elf|street|rhino|wyvern|dinosaur)\/)((?:kit|gear|outfit)-[^/]+|illustration-(\d+))\.webp$/,
    (_, directory, name, concept) => {
      const file = concept ? `illustration-${variant(Number(concept) - 1) + 1}` : name;
      return `${directory}render/${file}.webp`;
    });
}

// Infer from the local asset, never the board record ID (custom boards can reuse IDs).
export function studioImageId(image?: string): StudioId | undefined {
  if (!image || typeof image !== "string") return;
  if (typeof location !== "undefined" && image.startsWith(location.origin + "/")) image = image.slice(location.origin.length);
  const src = image.split(/[?#]/)[0].replaceAll("%20", " ").toLowerCase();
  const work = /^\/images\/work_ ([1-6])\.png$/.exec(src);
  if (work) return Number(work[1]) as StudioId;
  return STUDIO_IDS.find(id => {
    const { slug } = cast[id];
    return (src.startsWith(`/images/discover_in_${slug}`) && /^\d+\.png$/.test(src.slice(`/images/discover_in_${slug}`.length))) ||
      src.startsWith(`/images/${slug === "dinosaur" ? "dino" : slug}_re/`) ||
      src.startsWith(`/studio/${slug}/`) || src.startsWith(`/models/${slug}/`) ||
      (id === 2 && /^\/images\/orc(?:_3df?)?\//.test(src));
  });
}

export function studioProjectId(project: { id: number; sourceWorkId?: string; workflowAssets?: unknown }): StudioId | undefined {
  const source = STUDIO_IDS.find(id => cast[id].sourceWorkId === project.sourceWorkId);
  if (source) return source;
  if (isStudioId(project.id)) return project.id;
  const assets = project.workflowAssets as { sourceImages?: string[] } | undefined;
  if (Array.isArray(assets?.sourceImages)) {
    for (const image of assets.sourceImages) {
      const id = studioImageId(image);
      if (id) return id;
    }
  }
}

// Only use prompt keywords when there is no imported work or saved project.
const subjects: [StudioId, RegExp][] = [
  [1, /엘프|\b(?:elf|elven)\b/i],
  [2, /오크|\borc\b/i],
  [3, /와이번|비룡|드래곤|\b(?:wyvern|dragon)\b/i],
  [4, /공룡|파라사우롤로푸스|\b(?:dinosaur|parasaurolophus)\b/i],
  [5, /스트리트\s*패션|스트릿|농구|\b(?:streetwear|street fashion|basketball)\b/i],
  [6, /코뿔소|\brhino(?:ceros)?\b/i],
];
export function studioPromptId(text: string): StudioId | undefined {
  let first = Infinity;
  let id: StudioId | undefined;
  for (const [candidate, pattern] of subjects) {
    const pos = text.search(pattern);
    if (pos !== -1 && pos < first) {
      first = pos;
      id = candidate;
    }
  }
  return id;
}

export function studioNoteId(note: { images?: string[] }) {
  return Array.isArray(note.images) ? note.images.map(studioImageId).find(isStudioId) : undefined;
}
