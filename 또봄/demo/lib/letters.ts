import { DAY, kstDay } from "./db.ts";
// 편지는 하루 세 번, 한국 시간 아침 6시, 오후 12시, 오후 6시에 도착한다.
const HOURS = [6, 12, 18];
const midnight = (day: string) => Date.parse(`${day}T00:00:00+09:00`);
export function nextDelivery(at: number): number {
  const day = midnight(kstDay(at));
  const hour = HOURS.find((h) => day + h * 3_600_000 > at);
  return hour === undefined ? day + DAY + HOURS[0] * 3_600_000 : day + hour * 3_600_000;
}
