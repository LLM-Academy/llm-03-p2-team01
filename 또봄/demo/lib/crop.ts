// 프로필 사진에서 보일 네모를 고른다. x, y는 네모의 가운데(사진 너비와 높이를 1로 본 자리), zoom은 1이면 짧은 변이 네모에 꼭 맞는다.
export type Size = { w: number; h: number };
export type View = { x: number; y: number; zoom: number };
export const START: View = { x: 0.5, y: 0.5, zoom: 1 };
export const ZOOM_MAX = 4;
const OUT = 1000; // 올리는 사진의 한 변

const between = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
// 네모의 한 변이 사진에서 몇 픽셀인지
export const side = ({ w, h }: Size, zoom: number) => Math.min(w, h) / zoom;
// 빈 곳이 보이지 않게 네모를 사진 안에 둔다
export function keep(size: Size, v: View): View {
  const zoom = between(v.zoom, 1, ZOOM_MAX);
  const [a, b] = [side(size, zoom) / size.w / 2, side(size, zoom) / size.h / 2];
  return { x: between(v.x, a, 1 - a), y: between(v.y, b, 1 - b), zoom };
}
// 사진을 네모 크기의 dx, dy배만큼 민다. 오른쪽으로 밀면 사진의 왼쪽이 더 보인다
export function push(size: Size, v: View, dx: number, dy: number): View {
  const s = side(size, v.zoom);
  return keep(size, { ...v, x: v.x - (dx * s) / size.w, y: v.y - (dy * s) / size.h });
}

// 보이는 네모만 잘라 다시 그린다
export function cut(img: HTMLImageElement, v: View): Promise<Blob> {
  const size = { w: img.naturalWidth, h: img.naturalHeight };
  const s = side(size, v.zoom);
  const c = document.createElement("canvas");
  c.width = c.height = Math.max(1, Math.min(OUT, Math.round(s)));
  c.getContext("2d")!.drawImage(img, v.x * size.w - s / 2, v.y * size.h - s / 2, s, s, 0, 0, c.width, c.height);
  return new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error("사진을 자르지 못했어요. 다시 눌러 주세요."))), "image/jpeg", 0.85));
}
