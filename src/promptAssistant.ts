/**
 * Prompt helper: a short conversation that writes the image prompt.
 *
 * Rule based on purpose. The site has no AI service connected, so the helper asks a fixed set of
 * questions and turns each answer into prompt text.
 */
export type PromptTopic = "subject" | "detail" | "mood" | "view" | "background";

export const PROMPT_TOPICS: { id: PromptTopic; label: string }[] = [
  { id: "subject", label: "대상" },
  { id: "detail", label: "특징" },
  { id: "mood", label: "분위기" },
  { id: "view", label: "구도" },
  { id: "background", label: "배경" },
];

export const SKIP_LABEL = "건너뛰기";

const CHARACTER = /캐릭터|전사|궁수|기사|마법사|사람|인물|남자|여자|소년|소녀|몬스터|크리처|괴물|드래곤|와이번|공룡|오크|엘프|동물|로봇/;
const PLACE = /건물|집|오두막|마을|도시|신전|풍경|숲|거리|공장|방\b|주택|환경/;
const OBJECT = /소품|무기|검|칼|방패|가구|의자|책상|자동차|전차|기계|장비|도구/;

const detailOptions = (subject: string) => {
  if (CHARACTER.test(subject)) return ["가죽 갑옷과 금속 장식", "큰 무기를 든 모습", "가벼운 천 의상", "화려한 장신구"];
  if (PLACE.test(subject)) return ["낡은 나무와 돌", "매끈한 콘크리트와 유리", "덩굴과 이끼", "따뜻한 창문 불빛"];
  if (OBJECT.test(subject)) return ["긁히고 닳은 금속", "정교한 문양", "매끈한 표면", "나무와 가죽 소재"];
  return ["정교한 장식", "낡고 닳은 질감", "단순하고 깔끔한 형태"];
};

const QUESTIONS: Record<PromptTopic, { ask: string; options: (subject: string) => string[] }> = {
  subject: {
    ask: "어떤 이미지를 만들고 싶으세요?",
    options: () => ["판타지 캐릭터", "크리처", "건물과 배경", "소품과 장비"],
  },
  detail: { ask: "눈에 띄었으면 하는 특징이 있나요?", options: detailOptions },
  mood: {
    ask: "분위기는 어떤 느낌이 좋을까요?",
    options: () => ["어둡고 거친 분위기", "밝고 산뜻한 분위기", "사실적인 스타일", "만화 같은 스타일"],
  },
  view: {
    ask: "어떤 구도로 보여줄까요?",
    options: () => ["정면 전신", "45도 전신", "상반신", "측면"],
  },
  background: {
    ask: "배경은 어떻게 할까요?",
    options: () => ["단색 흰 배경", "어두운 스튜디오 배경", "이야기가 있는 배경"],
  },
};

const DETECT: [PromptTopic, RegExp][] = [
  ["mood", /분위기|스타일|느낌|사실적|만화|애니메이션|시네마틱/],
  ["view", /정면|측면|후면|45도|전신|상반신|클로즈업|구도|시점/],
  ["background", /배경/],
];

const SKIP = /^(건너뛰기|없음|없어요?|괜찮아요?|상관\s?없어요?|패스|넘어가\S*)[.!~]*$/;

/** Drop the request wording so only the description reaches the prompt. */
export function toPromptPhrase(text: string): string {
  let phrase = text.trim().replace(/\s+/g, " ").replace(/[.!?~]+$/, "");
  const endings = [
    /(?:을|를)?\s*(?:하나\s*)?(?:만들고|그리고|보고|넣고)\s*싶(?:어요?|습니다)$/,
    /(?:을|를)?\s*(?:만들어|그려|넣어|추가해|표현해|보여)\s*(?:줘요?|주세요|줄래요?)$/,
    /(?:으로|로)\s*(?:해\s*(?:줘요?|주세요)|할게요?|부탁해요?|갈게요?)$/,
    /(?:이|가|면|으면)?\s*(?:좋겠(?:어요?|습니다)|좋(?:아요?|습니다))$/,
    /(?:을|를)?\s*원(?:해요?|합니다)$/,
    /(?:이에요|예요|입니다|이야)$/,
  ];
  for (const ending of endings) phrase = phrase.replace(ending, "").trim();
  return phrase || text.trim();
}

export interface AssistantReply {
  /** Text to add to the prompt; empty when the user skipped. */
  phrase: string;
  filled: PromptTopic[];
  message: string;
  options: string[];
  /** Topic the reply asks about, or null when every topic is covered. */
  topic: PromptTopic | null;
}

export const nextTopic = (filled: PromptTopic[]) =>
  PROMPT_TOPICS.find((topic) => !filled.includes(topic.id))?.id ?? null;

export function askTopic(topic: PromptTopic | null, prompt = ""): { message: string; options: string[]; topic: PromptTopic | null } {
  if (!topic) {
    return {
      message: "프롬프트가 완성됐어요. 내용을 확인하고 작업을 시작해 주세요. 더 넣고 싶은 내용은 계속 말씀해 주세요.",
      options: [],
      topic: null,
    };
  }
  const { ask, options } = QUESTIONS[topic];
  return { message: ask, options: [...options(prompt), ...(topic === "subject" ? [] : [SKIP_LABEL])], topic };
}

/** Turn one user message into prompt text and the next question. */
export function answerPrompt(text: string, current: PromptTopic | null, filled: PromptTopic[], prompt = ""): AssistantReply {
  const skipped = SKIP.test(text.trim());
  const phrase = skipped ? "" : toPromptPhrase(text);
  const detected = skipped ? [] : DETECT.filter(([, pattern]) => pattern.test(phrase)).map(([topic]) => topic);
  // An answer about another topic ("흰 배경으로" while asked for details) leaves the question open.
  const answersCurrent = current === "subject" || detected.length === 0 || (current !== null && detected.includes(current));
  const covered = [...detected, ...(current && answersCurrent ? [current] : [])];
  const nextFilled = PROMPT_TOPICS.map((topic) => topic.id).filter((id) => filled.includes(id) || covered.includes(id));
  const next = askTopic(nextTopic(nextFilled), [prompt, phrase].join(" "));
  const lead = !next.topic ? "" : skipped ? "네, 넘어갈게요. " : "프롬프트에 넣었어요. ";
  return { phrase, filled: nextFilled, ...next, message: lead + next.message };
}

/** Add a phrase to the end of the prompt, keeping whatever the user already wrote. */
export function promptAddition(prompt: string, phrase: string): string {
  if (!phrase) return "";
  const text = prompt.trimEnd();
  if (!text) return phrase;
  if (/[,\n]$/.test(prompt)) return phrase;
  return `${/[.!?]$/.test(text) ? " " : ", "}${phrase}`;
}
