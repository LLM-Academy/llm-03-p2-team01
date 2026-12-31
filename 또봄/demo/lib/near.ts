// 가까운 이웃 찾기. 정확한 위치는 기기 밖으로 나가지 않는다. 약 1km로 뭉뚱그린 좌표만 서버에 둔다.
// 처음에는 3km 안에서 찾고(사용자가 2026-12-31에 요청), 이웃이 없을 때만 다음 거리로 넓힌다. 0은 거리 상관없이. 숫자는 가정이다.
export const KMS = [3, 5, 10, 0];
export const START_KM = 3;
export const kmName = (km: number) => (km ? `${km}km 안` : "거리 상관없이");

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
// 이웃에게는 정확한 거리 대신 "5km 안"처럼 구간만 보여준다.
export const band = (km: number) => KMS.find((k) => k && km <= k) ?? null;
