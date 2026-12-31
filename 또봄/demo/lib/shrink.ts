// 사진을 휴대전화에서 작게 다시 그려 보낸다. 이때 찍은 곳과 시각 정보가 빠진다. most는 긴 변의 최대 픽셀이다.
export async function shrink(file: File, most = 1000): Promise<Blob> {
  const bad = () => new Error("이 사진은 열 수 없어요. 다른 사진을 골라 주세요.");
  const img = await createImageBitmap(file).catch(() => { throw bad(); });
  const k = Math.min(1, most / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(bad())), "image/jpeg", 0.85));
}
