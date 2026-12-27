import assert from "node:assert/strict";
import test from "node:test";
import { answerPrompt, askTopic, promptAddition, toPromptPhrase, type PromptTopic } from "./promptAssistant";

test("request wording is dropped from the prompt", () => {
  assert.equal(toPromptPhrase("낡은 갑옷을 입은 전사를 만들고 싶어"), "낡은 갑옷을 입은 전사");
  assert.equal(toPromptPhrase("숲 속 오두막 그려줘!"), "숲 속 오두막");
  assert.equal(toPromptPhrase("정면 전신으로 해주세요."), "정면 전신");
  assert.equal(toPromptPhrase("어두운 분위기가 좋아요"), "어두운 분위기");
  assert.equal(toPromptPhrase("큰 도끼"), "큰 도끼");
});

test("a conversation writes the whole prompt in order", () => {
  let prompt = "";
  let filled: PromptTopic[] = [];
  let topic = askTopic("subject").topic;
  for (const answer of ["낡은 갑옷을 입은 전사를 만들고 싶어", "큰 무기를 든 모습", "어둡고 거친 분위기", "정면 전신", "건너뛰기"]) {
    const reply = answerPrompt(answer, topic, filled, prompt);
    prompt += promptAddition(prompt, reply.phrase);
    ({ filled, topic } = reply);
  }
  assert.equal(prompt, "낡은 갑옷을 입은 전사, 큰 무기를 든 모습, 어둡고 거친 분위기, 정면 전신");
  assert.equal(topic, null);
  assert.equal(filled.length, 5);
});

test("details already given are not asked again", () => {
  const first = answerPrompt("정면 전신의 기사, 흰 배경", "subject", []);
  assert.deepEqual(first.filled, ["subject", "view", "background"]);
  assert.equal(first.topic, "detail");
  const other = answerPrompt("사실적인 스타일로 해줘", "detail", first.filled);
  assert.equal(other.topic, "detail");
  assert.ok(other.filled.includes("mood"));
});

test("suggestions follow the subject and text can still be added at the end", () => {
  assert.notDeepEqual(askTopic("detail", "오두막").options, askTopic("detail", "전사").options);
  const extra = answerPrompt("붉은 망토 추가해줘", null, ["subject", "detail", "mood", "view", "background"]);
  assert.equal(extra.phrase, "붉은 망토");
  assert.equal(extra.topic, null);
  assert.equal(promptAddition("직접 쓴 문장.", "붉은 망토"), " 붉은 망토");
});
