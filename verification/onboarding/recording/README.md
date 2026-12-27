# 시작 가이드 영상 녹화

`public/onboarding/*.mp4`는 실제 NeoPoly 화면을 Playwright로 조작해 녹화한 영상입니다.
커서·강조 도형·말풍선(`callout.mjs`)은 녹화할 때 화면 위에 덧그립니다. 화면이 바뀌면 이 스크립트로 다시 녹화합니다.

## 준비

- Google Chrome, `ffmpeg` (`brew install ffmpeg`)
- Playwright: 프로젝트 의존성에 넣지 않았습니다. 아무 폴더에 `npm i playwright`로 설치하고 `PLAYWRIGHT_MODULE`에 경로를 넘깁니다.

## 녹화

```sh
npm run build && NODE_ENV=production node dist/server.cjs   # 다른 터미널에서 http://localhost:3000
cd verification/onboarding/recording
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright/index.mjs node ch1-references.mjs
```

- 인자: `[주소=http://localhost:3000/] [영상 저장 폴더=public/onboarding] [작업 폴더=./out]`
- 출력: `<id>.mp4`(H.264, 2560×1440, 30fps), `<id>.jpg`(첫 장면 포스터), `out/<id>/timeline.json`(동작 시작 시각)
- 녹화 후 `timeline.json`의 `start` 값과 영상 길이를 `src/onboarding.ts`의 `actions`·`seconds`에 옮기고 `npx tsx --test src/onboarding.test.ts`로 확인합니다.

## 동작 규칙 (`recorder.mjs`)

- 동작은 말풍선이 뜰 때 시작합니다. 드래그는 말풍선을 읽을 시간을 준 뒤 실행합니다(`read: true`).
- 말풍선은 클릭 직전에 사라져 다음 화면에 남지 않습니다.
- 한 동작은 최소 1.7초 보여줍니다(`MIN_STEP_MS`).
- 글자 입력은 한 글자씩 보이게 합니다.
- 사용자가 고르는 장면은 하나만 짚지 않고 `choose`로 선택지 전체를 먼저 감쌉니다. 갈래가 다른 선택지는 `names`로 하나씩 말풍선을 띄웁니다.
- 입력 장면은 채팅창 전체 상자를 감싸고, 잘린 이미지·카드는 감싸지 않습니다(먼저 스크롤).
- 동작 문구에는 특정 작품 이름(엘프궁수, 오크 등)을 쓰지 않고 일반 동작으로 씁니다.

## 장별 스크립트

| 파일 | 장 |
|---|---|
| `ch1-references.mjs` | 레퍼런스 (작품 클릭 → 이미지 드래그 → 보드에 담기 → 확인) |
| `ch2-notes.mjs` | 메모 (보던 화면에서 노트 작성 → 이미지 드래그로 추가) |
| `ch3-studio.mjs` | AI Studio (레퍼런스 → 대화로 프롬프트 자동 작성 → 컨셉 → 턴어라운드 일관성 바로 적용 → 모듈화·세트 3개 추가 → 3D 모델 회전·세트별 4방향 → 리메시·텍스처 → 렌더 이미지 생성·프로젝트 저장) |

4장(제품 등록, `04-upload.mp4`)은 아직 스크립트가 없습니다. 기존 영상은 main에 없는 등록 창(10월 미완성 작업)을 녹화한 것이라, 다시 녹화할 방향을 정해야 합니다.
