// Android 앱이 휴대전화에서 읽어 public/steps.html로 넘긴 걸음. 이 기기에만 있고 서버에는 없다.
// 앱으로 연 적이 없거나 값이 이상하면 null이다. 기록이 없는 날은 0이 아니라 null로 구분한다.
export type PhoneSteps = { today: number | null; yesterday: number | null; at: number; first: boolean };

const day = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);

export function readPhoneSteps(saved: string | null, now: number): PhoneSteps | null {
  const got = new URLSearchParams(saved ?? "");
  const at = Number(got.get("at"));
  if (!at || at > now + 60_000) return null;
  const on = (d: string) => (/^\d{1,6}$/.test(got.get(d) ?? "") ? Number(got.get(d)) : null);
  return { today: on(day(now)), yesterday: on(day(now - 86_400_000)), at, first: got.get("since") === day(now) };
}

export function phoneSteps(): PhoneSteps | null {
  try { return readPhoneSteps(localStorage.getItem("ttobom_steps"), Date.now()); } catch { return null; }
}
