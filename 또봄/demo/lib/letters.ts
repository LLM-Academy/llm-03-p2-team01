import { DAY, kstDay } from "./db.ts";
// 편지는 하루 세 번, 한국 시간 아침 6시, 오후 12시, 오후 6시에 도착한다.
// 서비스 테스트 동안(2027년 1월 9일까지 보낸 편지)에는 보낸 지 5초 뒤에 도착한다. 1월 10일부터 저절로 하루 세 번으로 돌아간다.
export const TEST_END = Date.parse("2027-01-10T00:00:00+09:00");
const HOURS = [6, 12, 18];
const midnight = (day: string) => Date.parse(`${day}T00:00:00+09:00`);
export function nextDelivery(at: number): number {
  if (at < TEST_END) return at + 5000;
  const day = midnight(kstDay(at));
  const hour = HOURS.find((h) => day + h * 3_600_000 > at);
  return hour === undefined ? day + DAY + HOURS[0] * 3_600_000 : day + hour * 3_600_000;
}
