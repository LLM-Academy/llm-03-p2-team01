export const INTERESTS = ["시장 나들이", "산책", "노래", "요리", "화초", "사진", "바둑·장기", "옛날이야기"];
export const RELATIONS = ["말벗", "취미 친구", "동네 친구"];
// 홈 맨 위의 AI 말동무. 인물의 이름, 소개, 첫인사, 목소리 높이(1이 보통)는 여기서, 성격은 lib/buddy.ts에서, 얼굴은 public/buddy에서 바꾼다. _f는 할머니, _m은 할아버지다.
// 살아온 이야기는 만들지 않는다. 회원과 같은 또래라 이웃으로 착각할 수 있어 이름 앞에 늘 AI를 붙인다.
export type Kind = "grandma" | "grandpa";
export const KINDS: { id: Kind; name: string }[] = [{ id: "grandma", name: "AI 할머니" }, { id: "grandpa", name: "AI 할아버지" }];
export const BUDDY_IDS = { grandma: ["warm_f", "new_f", "hobby_f", "firm_f", "fun_f"], grandpa: ["warm_m", "new_m", "hobby_m", "firm_m", "fun_m"] } as const;
export type BuddyId = (typeof BUDDY_IDS)[Kind][number];
export const BUDDIES: Record<BuddyId, { name: string; about: string; hello: string; pitch: number }> = {
  warm_f: { name: "AI 포근 할머니", about: "마음을 잘 들어요", hello: "안녕하세요, AI 포근 할머니예요. 오늘 마음은 좀 어떠세요?", pitch: 1 },
  new_f: { name: "AI 신세대 할머니", about: "새로운 걸 좋아해요", hello: "안녕하세요, AI 신세대 할머니예요. 요즘 새로 해 보신 일이 있으세요?", pitch: 1.15 },
  hobby_f: { name: "AI 취미 할머니", about: "취미 이야기를 해요", hello: "안녕하세요, AI 취미 할머니예요. 요즘 무엇을 하실 때 즐거우세요?", pitch: 0.95 },
  firm_f: { name: "AI 든든 할머니", about: "차분하고 믿음직해요", hello: "안녕하세요, AI 든든 할머니예요. 오늘은 어떻게 지내셨어요?", pitch: 0.85 },
  fun_f: { name: "AI 재치 할머니", about: "가벼운 농담을 잘해요", hello: "안녕하세요, AI 재치 할머니예요. 오늘 한 번이라도 웃으셨어요?", pitch: 1.25 },
  warm_m: { name: "AI 푸근 할아버지", about: "마음을 잘 들어요", hello: "안녕하세요, AI 푸근 할아버지예요. 오늘 마음은 좀 어떠세요?", pitch: 0.65 },
  new_m: { name: "AI 신세대 할아버지", about: "새로운 걸 좋아해요", hello: "안녕하세요, AI 신세대 할아버지예요. 요즘 새로 해 보신 일이 있으세요?", pitch: 0.75 },
  hobby_m: { name: "AI 취미 할아버지", about: "취미 이야기를 해요", hello: "안녕하세요, AI 취미 할아버지예요. 요즘 무엇을 하실 때 즐거우세요?", pitch: 0.6 },
  firm_m: { name: "AI 듬직 할아버지", about: "차분하고 믿음직해요", hello: "안녕하세요, AI 듬직 할아버지예요. 오늘은 어떻게 지내셨어요?", pitch: 0.5 },
  fun_m: { name: "AI 유머 할아버지", about: "가벼운 농담을 잘해요", hello: "안녕하세요, AI 유머 할아버지예요. 오늘 한 번이라도 웃으셨어요?", pitch: 0.8 },
};
export const isBuddy = (x: unknown): x is BuddyId => typeof x === "string" && Object.hasOwn(BUDDIES, x);
export type Line = { me: boolean; text: string };
export type Help = "109" | "119" | null;
// 소통방의 두 갈래
export const ROOMS: Record<string, string> = { hobby: "취미", old: "옛날 사진" };
export const TIMES = ["오전", "오후", "저녁"];
export const AGES = ["65~69세", "70~74세", "75~79세", "80세 이상"];
export const GUS = ["강서구", "금정구", "기장군", "남구", "동구", "동래구", "부산진구", "북구", "사상구", "사하구", "서구", "수영구", "연제구", "영도구", "중구", "해운대구"];
export const REPORT_REASONS = ["돈·계좌·인증번호를 요구해요", "말이 불쾌해요", "다른 사람의 정보가 들어 있어요", "그 밖의 이유"];
export const MAX_MS: Record<string, number> = { talk: 60_000, festival: 90_000 };
export const MAX_BYTES = 10 * 1024 * 1024;

// 사람이 미리 쓴 문장이다. 실제 AI 모델을 연결하기 전까지 '예시 추천'으로 표시한다.
export const GREETINGS: Record<string, [string, string]> = {
  "시장 나들이": ["시장에 가시면 꼭 들르는 가게가 있으세요?", "요즘 시장에서 맛있게 드신 것이 있으세요?"],
  산책: ["자주 걷는 산책길이 어디세요?", "산책은 아침에 하세요, 저녁에 하세요?"],
  노래: ["힘이 날 때 부르는 노래가 있으세요?", "요즘 자주 듣는 노래가 무엇인가요?"],
  요리: ["자신 있는 반찬 하나만 알려 주시겠어요?", "이맘때면 꼭 해 드시는 음식이 있으세요?"],
  화초: ["요즘 어떤 화초를 키우세요?", "화초를 잘 키우는 비결이 있으세요?"],
  사진: ["최근에 찍은 사진 중에 무엇이 마음에 드세요?", "사진 찍기 좋은 곳을 알려 주시겠어요?"],
  "바둑·장기": ["바둑과 장기 중에 무엇을 더 좋아하세요?", "바둑이나 장기는 누구에게 배우셨어요?"],
  옛날이야기: ["어릴 때 동네에서 하던 놀이가 기억나세요?", "예전 부산에서 가장 그리운 곳은 어디세요?"],
};
export const GREETING_DEFAULT: [string, string] = ["안녕하세요. 이야기 잘 들었어요. 오늘 하루는 어떠셨어요?", "반갑습니다. 요즘 즐겁게 하시는 일이 있으세요?"];
