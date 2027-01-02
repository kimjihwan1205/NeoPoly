// Merge the names of equivalent garments, keeping scan order out of the
// mapping. Optional accessories still get a separate image for each kit.
const streetSlots: Record<string, string> = {
  jersey: "jacket", joggers: "shorts", socks: "leggings",
};

export const studioKits = {
  elf: {
    slots: ["shoulder", "chest", "arm-guard", "bow", "boots", "quiver", "belt", "pouch", "cloak", "strap", "scarf"],
    sets: [
      { title: "월광 기사단", items: ["날개 견갑", "월장석 흉갑", "은날개 완갑", "초승달 장궁", "백은 판금 장화", "달빛 화살통", "월장석 허리띠", "초승달 파우치", "별빛 망토", "월장석 어깨끈", "남보라 비단 목도리"] },
      { title: "녹림 사냥꾼", items: ["사슴뿔 견갑", "나뭇잎 가죽 조끼", "깃털 팔 보호대", "사슴뿔 활", "숲지기 장화", "깃털 화살통", "덩굴 허리띠", "도토리 주머니", "참나무잎 망토", "덩굴 어깨끈", "이끼빛 목도리"] },
      { title: "붉은 용기병", items: ["용머리 견갑", "용비늘 흉갑", "발톱 완갑", "용의 날개궁", "용비늘 장화", "용뿔 화살통", "용니 허리띠", "적린 파우치", "용날개 망토", "용비늘 어깨끈", "진홍 목도리"] },
      { title: "설원 추적자", items: ["흰 털 견갑", "설원 방한복", "얼음 결정 완갑", "얼음 결정궁", "털가죽 장화", "서리 화살통", "눈꽃 허리띠", "털가죽 주머니", "설원 털망토", "눈꽃 어깨끈", "설원 털목도리"] },
    ],
  },
  wyvern: {
    slots: ["right-wing", "head", "left-wing", "spikes", "saddle", "talons", "tail-tip", "tail", "chest"],
    sets: [
      { title: "태양의 비룡", items: ["황금 오른날개", "태양 투구", "황금 왼날개", "태양관 장식", "기사단 안장", "황금 발톱", "칼날 꼬리 장식", "황금 비늘 꼬리", "태양 흉갑"] },
      { title: "빙하 창기병", items: ["빙정 오른날개", "서리 가면", "빙정 왼날개", "얼음 사슴뿔", "빙하 안장", "은빛 발톱", "얼음 창날", "서리 꼬리", "빙정 흉갑"] },
      { title: "화산 공성대", items: ["흑철 오른날개", "용암 투구", "흑철 왼날개", "흑철 쌍뿔", "공성 안장", "흑철 발톱", "가시 철퇴", "화산 꼬리", "용암 흉갑"] },
      { title: "비취 연화", items: ["연꽃 오른날개", "연화 관모", "연꽃 왼날개", "진주 머리 장식", "비취 안장", "비취 발목 장식", "연꽃 꼬리부채", "비단 꼬리", "비취 연꽃 흉갑"] },
    ],
  },
  dinosaur: {
    slots: ["head", "saddle", "blanket", "pouch", "harness", "tail", "hind-leg", "fore-leg", "reins"],
    sets: [
      { title: "왕실 행렬", items: ["금장 머리 보호대", "왕실 가마", "금사 안장포", "적색 보물함", "태양 가슴 장식", "황금 고리 꼬리", "금장 뒷발", "금장 앞발", "왕실 금장 고삐"] },
      { title: "설산 구조대", items: ["구조대 방풍 고글", "등반 장비 안장", "양털 담요", "구조대 가방", "등반 로프 마구", "방한 꼬리 보호대", "방한 각반", "구조대 손목끈", "구조대 로프 고삐"] },
      { title: "숲속 약초상", items: ["잎사귀 화관", "약초상 진열대", "잎사귀 안장포", "약초 바구니", "덩굴 마구", "덩굴 꼬리", "가죽 뒷발 보호대", "약초상 팔찌", "약초상 덩굴 고삐"] },
      { title: "황동 탐험대", items: ["황동 고글", "증기 기관 안장", "청록 안장포", "압력 탱크", "황동 마구", "기계식 꼬리", "황동 정강이 갑옷", "황동 손목 장식", "황동 기어 고삐"] },
    ],
  },
  street: {
    slots: ["beanie", "jacket", "sleeve", "shorts", "sneakers", "basketball", "gloves", "leggings", "pocket", "pouch", "collar", "waistband", "wristbands"],
    sets: [
      { title: "바시티 코트", items: ["레드 스냅백", "바시티 재킷", "가죽 소매", "데님 버뮤다 쇼츠", "레드 하이톱", "스타 농구공", "핑거리스 장갑", "크루 삭스", "바시티 포켓", "레드 벨트백", "배색 야구 칼라", "레트로 벨트", "배색 손목 밴드"] },
      { title: "나이트 테크웨어", items: ["블랙 버킷햇", "비대칭 윈드브레이커", "테크 소매", "스트랩 카고 팬츠", "트레일 러너", "야광 농구공", "테크 장갑", "기능성 레깅스", "지퍼 포켓", "테크 벨트백", "테크 하이넥", "버클 스트랩", "형광 손목 밴드"] },
      { title: "선셋 비치", items: ["테리 헤어밴드", "하와이안 셔츠", "야자수 무늬 소매", "리넨 와이드 쇼츠", "캔버스 슬립온", "선셋 농구공", "패브릭 손목 밴드", "배색 양말", "야자수 포켓", "하와이안 벨트백", "하와이안 칼라", "캔버스 벨트", "비치 손목 밴드"] },
      { title: "윈터 파크", items: ["퍼 트래퍼 햇", "구스다운 점퍼", "패딩 소매", "스노 팬츠", "워커 부츠", "아이스 농구공", "방한 장갑", "울 레그워머", "패딩 포켓", "윈터 벨트백", "패딩 칼라", "스노 벨트", "울 손목 밴드"] },
    ],
  },
  rhino: {
    slots: ["shoulder", "chest", "arm-guard", "waist-guard", "weapon", "mask", "belt", "side-guards", "knot"],
    sets: [
      { title: "사자 근위대", items: ["황금 사자 견갑", "태양 문장 흉갑", "황동 판금 완갑", "근위대 전투 치마", "태양의 전투 망치", "왕관형 코 보호대", "사자 버클 벨트", "청금 옆판", "사자 문장 매듭"] },
      { title: "고목 수호자", items: ["고목 가지 견갑", "에메랄드 나무 흉갑", "뿌리 덩굴 완갑", "고사리 잎 허리 보호대", "가시나무 대곤", "덩굴 코 보호대", "덩굴 매듭 벨트", "이끼 나무 옆판", "호박석 덩굴 매듭"] },
      { title: "적귀 무사", items: ["붉은 철찰 견갑", "태양 문양 갑주", "무사 팔 보호대", "철찰 갑옷 치마", "적귀 나기나타", "적귀 투구", "남색 허리끈", "칠갑 옆판", "남색 술매듭"] },
      { title: "증기 대장장이", items: ["톱니바퀴 견갑", "용광로 흉갑", "증기 피스톤 완갑", "가죽 작업 앞치마", "증기 동력 철퇴", "황동 작업 고글", "공구 벨트", "황동 보강판", "톱니바퀴 매듭"] },
    ],
  },
};

export function kitItem(slug: keyof typeof studioKits, variant: number, partId: string) {
  const kit = studioKits[slug];
  const slot = slug === "street" ? streetSlots[partId] ?? partId : partId;
  const i = kit.slots.indexOf(slot);
  if (i < 0 || !kit.sets[variant]) return;
  return { src: `/studio/${slug}/kit-${variant + 1}-${slot}.webp`, label: kit.sets[variant].items[i] };
}
