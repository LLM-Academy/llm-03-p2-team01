// 신분증 사진에서 주민번호 뒷자리를 찾아 까맣게 지운다. 모두 기기 안에서 하고, 지운 사진만 서버로 보낸다.
export type Box = { x: number; y: number; w: number; h: number };
export type Sign = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } };

// 흐리게 하면 되살릴 수 있어서 흐림 대신 까만 칠을 한다.
export function paint(c: HTMLCanvasElement, b: Box) {
  const g = c.getContext("2d")!;
  g.fillStyle = "#111";
  g.fillRect(Math.floor(b.x), Math.floor(b.y), Math.ceil(b.w), Math.ceil(b.h));
}

const birth = (d: string) => Number(d.slice(2, 4)) >= 1 && Number(d.slice(2, 4)) <= 12 && Number(d.slice(4, 6)) >= 1 && Number(d.slice(4, 6)) <= 31;
const middle = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)];
// 한 줄의 글자에서 생년월일 여섯 자리를 찾고, 그 오른쪽 뒷자리가 있을 곳을 넉넉하게 돌려준다. 손가락으로 가리셨어도 같은 곳을 지운다.
// 숫자를 빠뜨리거나 손가락을 숫자로 잘못 읽을 수 있다. 그래서 크기가 고른 글자만 보고, 첫 글자에서 글자 간격 여섯 칸을 재어 자리를 정한다.
export function backSpots(line: Sign[]): Box[] {
  const s = line.filter((x) => /^[\d-]$/.test(x.text));
  const tall = (x: Sign) => x.bbox.y1 - x.bbox.y0;
  const spots: Box[] = [];
  for (let i = 0; i < s.length; i++) {
    const h = tall(s[i]);
    const even = (x: Sign) => /\d/.test(x.text) && Math.abs(tall(x) - h) <= h * 0.25 && x.bbox.x1 - x.bbox.x0 <= h * 0.95;
    if (!even(s[i]) || (i && even(s[i - 1]))) continue;
    let n = 1;
    while (i + n < s.length && even(s[i + n]) && s[i + n].bbox.x0 - s[i + n - 1].bbox.x0 < h * 1.8) n++;
    const front = s.slice(i, i + 6).map((x) => x.text).join("");
    if (n < 5 || (n >= 6 && !birth(front) && s.length - i < 9)) continue;
    const run = s.slice(i, i + Math.min(n, 6)).map((x) => x.bbox);
    const step = middle(run.slice(1).map((b, k) => b.x0 - run[k].x0));
    const x = Math.min(run[0].x0 + step * 6, n >= 6 ? run[5].x1 + step * 0.2 : Infinity) - step * 0.05;
    const [y0, y1] = [Math.min(...run.map((b) => b.y0)), Math.max(...run.map((b) => b.y1))];
    // 비스듬히 찍으면 오른쪽 끝이 위나 아래로 벗어나므로 기운 만큼 더 칠한다.
    const last = run.length - 1;
    const lean = ((run[last].y1 - run[0].y1 + run[last].y0 - run[0].y0) / 2 / (run[last].x0 - run[0].x0)) * step * 10;
    spots.push({ x, y: y0 - h * 0.45 + Math.min(lean, 0), w: step * 10, h: y1 - y0 + h * 0.9 + Math.abs(lean) });
  }
  return spots;
}

type Lines = { paragraphs: { lines: { words: { symbols: Sign[] }[] }[] }[] }[];
// 지운 곳의 수. 0이면 찾지 못한 것이라 본인이 직접 눌러 가려야 보낼 수 있다.
export async function hideBack(c: HTMLCanvasElement): Promise<number> {
  const { createWorker, PSM } = await import("tesseract.js");
  const w = await createWorker("eng", 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr", workerBlobURL: false });
  try {
    for (const mode of [PSM.SPARSE_TEXT, PSM.SINGLE_BLOCK]) {
      await w.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: "0123456789-", user_defined_dpi: "300" });
      const { data } = await w.recognize(c, {}, { blocks: true, text: false });
      const spots = ((data.blocks ?? []) as unknown as Lines).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => backSpots(l.words.flatMap((x) => x.symbols)))));
      if (spots.length) { spots.forEach((b) => paint(c, b)); return spots.length; }
    }
    return 0;
  } finally {
    await w.terminate();
  }
}

// 신분증 모양(가로 85.6mm, 세로 54mm)으로 가운데를 잘라 그린다. cut이 거짓이면 사진을 자르지 않는다.
export const CARD = 1.585;
export function draw(src: CanvasImageSource, w: number, h: number, cut: boolean): HTMLCanvasElement {
  const [cw, ch] = !cut ? [w, h] : w / h > CARD ? [h * CARD, h] : [w, w / CARD];
  const k = Math.min(1, 1600 / Math.max(cw, ch));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(cw * k));
  c.height = Math.max(1, Math.round(ch * k));
  c.getContext("2d")!.drawImage(src, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height);
  return c;
}

// 시연용 견본. 지어낸 이름과 번호이며 뒷자리를 일부러 가리지 않았다.
export function sampleCard(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1200; c.height = 757;
  const g = c.getContext("2d")!;
  const put = (t: string, x: number, y: number, size: number, bold = false) => { g.font = `${bold ? 700 : 400} ${size}px sans-serif`; g.fillText(t, x, y); };
  g.fillStyle = "#eef3ea"; g.fillRect(0, 0, 1200, 757);
  g.fillStyle = "#d5dccf"; g.fillRect(800, 150, 310, 400);
  g.fillStyle = "#222";
  put("주민등록증 (견본)", 80, 120, 60, true);
  put("홍견본", 80, 260, 60, true);
  put("520101-2000000", 80, 360, 54);
  put("부산광역시 견본구 견본로", 80, 460, 42);
  put("시연용으로 지어낸 신분증", 80, 680, 42);
  put("사진", 915, 365, 42);
  return c;
}
