import { DAY } from "./db.ts";

// 홈에 하루 하나씩 돌아가며 나오는 내용. 근거는 또봄/research/홈_콘텐츠_근거.md에 있다.
export const pickDay = <T>(list: T[], now: number) => list[Math.floor((now + 9 * 3_600_000) / DAY) % list.length];

export type Memory = { id: number; topic: string; text: string; story: string };
export const MEMORIES: Memory[] = [
  { id: 101, topic: "영도다리", text: "영도다리가 들리는 모습을 보신 적 있으세요?", story: "1934년에 놓인 영도다리는 배가 지나가도록 다리 한쪽을 들어 올렸어요. 1966년에 멈췄다가 2013년, 47년 만에 다시 들리기 시작했어요." },
  { id: 102, topic: "부산 전차", text: "전차를 타고 어디에 가 보셨어요?", story: "부산에는 1968년 5월까지 전차가 다녔어요. 부산진에서 동래 온천장까지 가는 길도 있었지요." },
  { id: 103, topic: "송도해수욕장", text: "송도 바닷가에 얽힌 추억이 있으세요?", story: "1913년에 문을 연 송도해수욕장은 우리나라 첫 공설 해수욕장이에요. 1960년대 여름에는 피서객으로 붐볐어요." },
];

export type Welfare = { id: string; title: string; body: string; who: string; tel: string; telName: string; source: string; url: string; until?: string };
// sent: 편지함의 복지 소식 알리미가 보내는 날. 그날 오전 9시(한국 시각)부터 보인다. 새 소식은 맨 아래에 한 줄 더한다. 보내는 날이 같으면 출처가 오래된 것부터 적는다.
const WELFARE: (Welfare & { sent: string })[] = [
  { id: "phone", sent: "2026-12-24", title: "휴대전화 요금을 깎아 드려요", who: "기초연금을 받으시는 분", body: "주민센터나 통신사에 신청하면 요금을 줄일 수 있어요. 알뜰폰은 안 될 수 있으니 먼저 전화로 물어보세요.", tel: "129", telName: "보건복지상담센터", source: "복지로 공지 (2018년 7월 13일 시행)", url: "https://www.bokjiro.go.kr/ssis-tbu/cms/pc/customer/notice/1209854_1141.html" },
  { id: "memory-check", sent: "2026-12-24", title: "치매 검사를 무료로 받으세요", who: "만 60세 이상", body: "가까운 보건소 치매안심센터에 신분증을 가지고 가시면 첫 검사를 무료로 받을 수 있어요.", tel: "1899-9988", telName: "치매상담콜센터", source: "국민건강보험공단 웹진 2022년 9월호", url: "https://www.nhis.or.kr/static/alim/paper/oldpaper/202209/sub/16.html" },
  { id: "flu", sent: "2026-12-24", title: "독감 예방접종이 무료예요", who: "만 65세 이상 (1961년 12월 31일 이전에 태어나신 분)", body: "2027년 4월 30일까지 가까운 지정 병원이나 보건소에서 맞을 수 있어요. 주소는 상관없어요. 가시기 전에 백신이 있는지 전화로 물어보세요.", tel: "1339", telName: "질병관리청 콜센터", source: "질병관리청 2026년 10월 2일 보도자료", url: "https://www.kdca.go.kr/bbs/kdca/41/312835/artclView.do", until: "2027-04-30" },
];
export const CHECKED = "2026년 12월 24일";
// 보낼 때가 된 소식을 먼저 보낸 것부터 준다. 기간이 끝난 소식은 저절로 빠진다.
export const welfareNow = (now: number) => WELFARE.map((w) => ({ ...w, at: Date.parse(`${w.sent}T09:00:00+09:00`) })).filter((w) => w.at <= now && (!w.until || now < Date.parse(`${w.until}T23:59:59+09:00`))).sort((x, y) => x.at - y.at);
