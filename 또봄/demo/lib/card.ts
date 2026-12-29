// 그림 만들기: 배경 위에 글을 얹어 그림 한 장을 만든다. 모두 기기 안에서 하고 밖으로 보내지 않는다.
export const CARD = { w: 900, h: 1200, limit: 120 };
// 배경은 직접 그린 그림이다(public/cards). 글이 들어갈 위쪽을 비워 두었다.
export const BACKGROUNDS = [
  { id: "rose", name: "붉은 꽃" }, { id: "gold", name: "황금 복" }, { id: "blossom", name: "벚꽃" },
  { id: "sea", name: "바다 노을" }, { id: "moon", name: "보름달" }, { id: "sun", name: "해바라기" },
];
export const PHRASES = ["좋은 아침이에요", "늘 건강하세요", "늘 고맙습니다", "복 많이 받으세요"];
// 어떤 배경에서도 읽히도록 글자마다 두꺼운 테두리를 두른다.
export const INKS = [
  { name: "흰 글자", fill: "#ffffff", edge: "#6d28c9" },
  { name: "노란 글자", fill: "#ffec5c", edge: "#5a2300" },
  { name: "검은 글자", fill: "#2a2620", edge: "#ffffff" },
];

// 폭에 맞춰 줄을 나눈다. 낱말 사이에서 나누고, 한 낱말이 폭보다 길면 글자 사이에서 나눈다. 직접 바꾼 줄은 그대로 둔다.
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  return text.trim().split("\n").flatMap((row) => {
    const lines: string[] = [];
    let line = "";
    for (const word of row.trim().split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next) <= width) { line = next; continue; }
      if (line) lines.push(line);
      line = "";
      for (const ch of word) {
        if (line && measure(line + ch) > width) { lines.push(line); line = ""; }
        line += ch;
      }
    }
    return [...lines, line];
  });
}

const FONT = (size: number) => `800 ${size}px "NanumSquare Web", "Malgun Gothic", sans-serif`;
const LINE = 1.32;

export async function drawCard(src: string, text: string, ink: (typeof INKS)[number]): Promise<Blob> {
  const img = new Image();
  img.src = src;
  await Promise.all([
    img.decode().catch(() => { throw new Error("배경을 불러오지 못했어요. 다시 눌러 주세요."); }),
    document.fonts.load(FONT(80), text).catch(() => {}),
  ]);
  const { w, h } = CARD;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  // 내 사진은 비율이 달라도 빈 곳 없이 가운데를 채운다.
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  g.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  // 들어가는 가장 큰 글자를 고른다. 짧은 글은 위쪽에 크게, 긴 글은 그림 전체에 놓는다.
  let size = 128, lines: string[] = [];
  for (; size >= 40; size -= 4) {
    g.font = FONT(size);
    lines = wrap(text, w - 120, (s) => g.measureText(s).width);
    if (lines.length * size * LINE <= (size > 72 ? 500 : h - 120)) break;
  }
  const tall = lines.length * size * LINE;
  const top = tall <= 500 ? 60 + (500 - tall) / 2 : (h - tall) / 2;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = size * 0.2;
  g.strokeStyle = ink.edge;
  g.fillStyle = ink.fill;
  const each = (put: (s: string, y: number) => void) => lines.forEach((s, i) => put(s, top + (i + 0.5) * size * LINE));
  each((s, y) => g.strokeText(s, w / 2, y));
  each((s, y) => g.fillText(s, w / 2, y));
  return new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error("그림을 만들지 못했어요. 다시 눌러 주세요."))), "image/jpeg", 0.88));
}
