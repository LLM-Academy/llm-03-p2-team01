// 가까운 이웃 찾기. 정확한 위치는 기기 밖으로 나가지 않는다. 약 1km로 뭉뚱그린 좌표만 서버에 둔다.
// 내 위치에서 3km 안만 찾는다. 더 넓게 찾는 버튼은 두지 않는다(사용자가 2026-12-31에 요청).
export const NEAR_KM = 3;
export const NEAR = `${NEAR_KM}km 안`;

export type Spot = { lat: number; lng: number };
// 위도 0.01도는 약 1.1km, 부산에서 경도 0.01도는 약 0.9km다.
const round = (n: number) => Math.round(n * 100) / 100;
export const blur = (s: Spot): Spot => ({ lat: round(s.lat), lng: round(s.lng) });
export const isSpot = (lat: unknown, lng: unknown) => typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

export function kmBetween(a: Spot, b: Spot) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
