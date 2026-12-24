export const INTERESTS = ["시장 나들이", "산책", "노래", "요리", "화초", "사진", "바둑·장기", "옛날이야기"];
export const RELATIONS = ["말벗", "취미 친구", "동네 친구"];
// 홈 맨 위의 AI 캐릭터. 이름과 첫인사는 임시이며 여기서 바꾼다.
// 가입하지 않은 손님이 방이와 이야기할 수 있는 하루 횟수. 브라우저마다, 그리고 손님 전체로 센다. 숫자는 가정이다.
export const GUEST_LIMIT = { each: 20, all: 500 };
export const BUDDY = { name: "방이", hello: "안녕하세요, 방이예요. 오늘은 어떻게 지내셨어요?" };
export type Line = { me: boolean; text: string };
export type Help = "109" | "119" | null;
// 자유소통방의 갈래. 고르지 않으면 아무 이야기다.
export const ROOMS: Record<string, string> = { free: "아무 이야기", hobby: "취미", old: "옛날 사진" };
export const TIMES = ["오전", "오후", "저녁"];
export const AGES = ["65~69세", "70~74세", "75~79세", "80세 이상"];
export const GUS = ["강서구", "금정구", "기장군", "남구", "동구", "동래구", "부산진구", "북구", "사상구", "사하구", "서구", "수영구", "연제구", "영도구", "중구", "해운대구"];
export const REPORT_REASONS = ["돈·계좌·인증번호를 요구해요", "말이 불쾌해요", "다른 사람의 정보가 들어 있어요", "그 밖의 이유"];
export const MAX_MS: Record<string, number> = { talk: 60_000, festival: 90_000 };
export const MAX_BYTES = 10 * 1024 * 1024;
// 급한 말씀에 보여주는 전화 안내
export const HELP = {
  "109": { title: "혼자 견디지 않으셔도 돼요", text: "24시간 언제든 이야기를 들어 드리는 상담전화예요.", call: "109에 전화하기" },
  "119": { title: "몸이 갑자기 안 좋으세요?", text: `${BUDDY.name}는 119를 대신 부를 수 없어요. 급하시면 바로 전화하세요.`, call: "119에 전화하기" },
};
