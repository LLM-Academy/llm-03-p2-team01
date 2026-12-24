// 부산 시내 한 지점의 날씨. 이용자 위치나 정보는 보내지 않는다. 자료: Open-Meteo (CC BY 4.0)
const URL_ = "https://api.open-meteo.com/v1/forecast?latitude=35.18&longitude=129.08&current=temperature_2m,weather_code&timezone=Asia%2FSeoul";
export type Weather = { now: number; sky: "맑음" | "흐림" | "비" | "눈" };

export function readWeather(d: { current: { temperature_2m: number; weather_code: number } }): Weather {
  const code = d.current.weather_code;
  const now = Math.round(d.current.temperature_2m);
  if (![now, code].every(Number.isFinite)) throw new Error("날씨 자료 형식이 다르다");
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const rain = !snow && code >= 51;
  const sky = snow ? "눈" : rain ? "비" : code <= 1 ? "맑음" : "흐림";
  return { now, sky };
}

let saved: { at: number; data: Weather } | undefined;
export async function weather(): Promise<Weather | null> {
  if (saved && Date.now() - saved.at < 30 * 60_000) return saved.data;
  try {
    const r = await fetch(URL_, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    saved = { at: Date.now(), data: readWeather(await r.json()) };
    return saved.data;
  } catch {
    // 오래된 날씨를 지금 날씨처럼 보여주지 않는다.
    return null;
  }
}
