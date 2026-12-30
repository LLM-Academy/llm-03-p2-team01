export const INTERESTS = ["시장 나들이", "산책", "노래", "요리", "화초", "사진", "바둑·장기", "옛날이야기"];
// 가입할 때와 설정에서 골라 보시라고 보여주는 취미 여섯 가지. 나머지는 말로 하시면 분류해 적는다.
export const LIKE_EXAMPLES = ["시장 나들이", "산책", "노래", "요리", "화초", "바둑·장기"];
export const RELATIONS = ["말벗", "취미 친구", "동네 친구", "산책 친구", "노래 친구", "밥 친구"];
// 딱히 없다거나 다 좋다고 하셔도 대답으로 받는다. 누구에게나 맞는 말이라 이웃과 같은 점으로는 세지 않는다(lib/api.ts의 score).
export const ANY = { likes: "이것저것", friend: "누구나" } as const;
// 홈 맨 위의 AI 캐릭터. 이름은 확정이고, 첫인사는 임시이며 여기서 바꾼다.
// 가입하지 않은 손님이 봄이와 이야기할 수 있는 하루 횟수. 브라우저마다, 그리고 손님 전체로 센다. 숫자는 가정이다.
export const GUEST_LIMIT = { each: 20, all: 500 };
export const BUDDY = { name: "봄이", hello: "반가워요, 봄이예요! 오늘은 어떻게 지내셨어요?" };
// 인생 이야기에 담는 생각들. 봄이는 아직 담기지 않은 것을 대화 중에 여쭤본다.
export const THEMES = ["소중히 여기는 것", "지키며 살아온 것", "고마운 사람", "힘들 때 버틴 힘", "요즘 즐거운 것", "가족이나 젊은 사람에게 해 주고 싶은 말"];
export type Line = { me: boolean; text: string };
// both: 119와 109를 함께 보여준다. 몸이 급한 말씀과 죽고 싶다는 말씀이 같이 있을 때다.
export type Help = "109" | "119" | "both" | null;
// 취미 이야기방의 갈래. 글을 올릴 때 취미와 일상 중에서 고른다. 옛 부산 이야기는 그때 그 부산에 답한 글이다.
export const ROOMS: Record<string, string> = { hobby: "취미", free: "일상", old: "옛 부산 이야기" };
// 이야기에 한 번 눌러 보내는 마음. 그림만으로는 뜻을 알기 어려워 늘 말을 함께 쓴다.
export const CHEERS = { like: { face: "🌼", label: "꽃 한 송이" }, sad: { face: "😢", label: "슬퍼요" }, angry: { face: "😠", label: "화나요" }, wow: { face: "😮", label: "신기해요" } } as const;
export type Cheer = keyof typeof CHEERS;
export const GUS = ["강서구", "금정구", "기장군", "남구", "동구", "동래구", "부산진구", "북구", "사상구", "사하구", "서구", "수영구", "연제구", "영도구", "중구", "해운대구"];
export const REPORT_REASONS = ["돈·계좌·인증번호를 요구해요", "말이 불쾌해요", "다른 사람의 정보가 들어 있어요", "잘못된 정보 같아요", "정치 이야기예요", "그 밖의 이유"];
export const MAX_MS: Record<string, number> = { talk: 60_000 };
export const MAX_BYTES = 10 * 1024 * 1024;
// 급한 말씀에 보여주는 전화 안내
export const HELP = {
  "109": { title: "혼자 견디지 않으셔도 돼요", text: "24시간 언제든 이야기를 들어 드리는 상담전화예요.", call: "109에 전화하기" },
  "119": { title: "몸이 갑자기 안 좋으세요?", text: `${BUDDY.name}는 119를 대신 부를 수 없어요. 급하시면 바로 전화하세요.`, call: "119에 전화하기" },
};
