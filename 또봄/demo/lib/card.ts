// 사진 만들기의 그림. 빈 종이에 회원이 직접 색칠하고 배경, 글, 그림, 테두리를 놓는다. 모두 기기 안에서 그리고 서버로 보내지 않는다.
export const SIZE = 1080;
export const COLORS = [{ id: "#ffffff", label: "하양" }, { id: "#ffd83d", label: "노랑" }, { id: "#ff9ec4", label: "분홍" }, { id: "#e0202c", label: "빨강" }, { id: "#8fd3fb", label: "하늘" }, { id: "#2456c7", label: "파랑" }, { id: "#3f9b46", label: "초록" }, { id: "#1a1208", label: "검정" }] as const;
export const BRUSHES = [{ id: 10, label: "가늘게" }, { id: 24, label: "보통" }, { id: 56, label: "굵게" }] as const;
export const FRAMES = [{ id: "none", label: "없음" }, { id: "gold", label: "금색" }, { id: "rainbow", label: "무지개" }] as const;
export const STICKERS = [{ id: "rose", label: "장미" }, { id: "pink", label: "분홍 꽃" }, { id: "flower", label: "빨간 꽃" }, { id: "leaf", label: "잎" }, { id: "heart", label: "하트" }, { id: "butterfly", label: "나비" }, { id: "spark", label: "반짝이" }, { id: "sun", label: "해" }] as const;
export type Sticker = (typeof STICKERS)[number]["id"];
// x, y는 가운데 자리, size는 글자 크기나 그림의 폭(px), turn은 기울기(도), sx와 sy는 옆과 위아래로 늘인 배수다
type Spot = { id: number; x: number; y: number; size: number; turn: number; sx: number; sy: number };
export type Piece = Spot & ({ kind: "text"; text: string; color: string } | { kind: "sticker"; sticker: Sticker });
// 손가락으로 칠한 자국. points는 x, y가 번갈아 든 자리다. color가 없으면 지우개다
export type Stroke = { id: number; kind: "stroke"; color: string | null; width: number; points: number[] };
export type Item = Piece | Stroke;
export type Card = { color: string; photo: ImageBitmap | null; frame: (typeof FRAMES)[number]["id"]; items: Item[] };

type G = CanvasRenderingContext2D;
const FONT = '"NanumSquare Web", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const RAINBOW = ["#ff3b3b", "#ff9d1c", "#ffe629", "#36d44c", "#1fb8ff", "#5a55ff", "#e043e8"];

const at = (g: G, x: number, y: number, turn: number, k: number, paint: () => void) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k); paint(); g.restore(); };
const round = (g: G, x: number, y: number, r: number, stops: string[]) => {
  const c = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((s, i) => c.addColorStop(i / (stops.length - 1), s));
  return c;
};
const rainbow = (g: G) => {
  const c = g.createLinearGradient(0, 0, SIZE, SIZE);
  RAINBOW.forEach((s, i) => c.addColorStop(i / (RAINBOW.length - 1), s));
  return c;
};

// 아래쪽 가운데(0,0)에서 위로 자라는 꽃잎 한 장. 길이 100
const petal = (g: G, wide: number) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-wide, -25, -wide, -95, -wide * .28, -100); g.quadraticCurveTo(0, -90, wide * .28, -100); g.bezierCurveTo(wide, -95, wide, -25, 0, 0); g.closePath(); };

function bloom(g: G, n: number, wide: number, colors: string[]) {
  for (let i = 0; i < n; i++) at(g, 0, 0, (i * Math.PI * 2) / n, 1, () => {
    petal(g, wide);
    g.fillStyle = round(g, 0, 0, 105, colors);
    g.shadowColor = "rgb(60 0 20 / .45)"; g.shadowBlur = 24;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = "rgb(255 255 255 / .16)"; g.lineWidth = .8;
    for (const s of [-.5, -.25, 0, .25, .5]) { g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(wide * s, -50, wide * s * .9, -86); g.stroke(); }
  });
  for (let i = 0; i < 14; i++) at(g, 0, 0, (i * Math.PI * 2) / 14, 1, () => { g.strokeStyle = "#ffe07a"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -15); g.stroke(); g.fillStyle = "#ffc400"; g.beginPath(); g.arc(0, -16, 2.4, 0, 7); g.fill(); });
}

function rose(g: G) {
  // 바깥 꽃잎부터 안쪽으로 겹쳐 그린다
  for (let ring = 0; ring < 9; ring++) {
    const r = 100 * .78 ** ring, n = Math.max(3, 7 - Math.floor(ring / 2));
    for (let i = 0; i < n; i++) at(g, 0, 0, (i * Math.PI * 2) / n + ring * .62, 1, () => {
      g.beginPath();
      g.ellipse(0, -r * .5, r * .56, r * .5, 0, 0, 7);
      const c = g.createLinearGradient(0, -r, 0, 0);
      c.addColorStop(0, "#ff5a56"); c.addColorStop(.12, "#e01a26"); c.addColorStop(.55, "#a80717"); c.addColorStop(1, "#4d000a");
      g.fillStyle = c;
      g.shadowColor = "rgb(40 0 5 / .6)"; g.shadowBlur = 22;
      g.fill();
    });
  }
}

function heart(g: G) {
  g.beginPath(); g.moveTo(0, 42); g.bezierCurveTo(-70, -8, -42, -62, 0, -26); g.bezierCurveTo(42, -62, 70, -8, 0, 42); g.closePath();
  const c = g.createLinearGradient(-45, -45, 45, 40);
  ["#ffffff", "#ff8fd0", "#e34bff", "#8df5c0", "#ff5fa8"].forEach((s, i) => c.addColorStop(i / 4, s));
  g.fillStyle = c; g.shadowColor = "rgb(80 0 60 / .6)"; g.shadowBlur = 16; g.fill(); g.shadowBlur = 0;
  g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke();
  g.fillStyle = "rgb(255 255 255 / .85)"; g.beginPath(); g.ellipse(-20, -22, 10, 6, -.7, 0, 7); g.fill();
}
function butterfly(g: G) {
  for (const s of [-1, 1]) {
    g.save(); g.scale(s, 1);
    for (const [x, y, a, b, t] of [[42, -28, 46, 30, -.6], [32, 26, 32, 23, .7]]) {
      g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7);
      g.fillStyle = round(g, 0, 0, 92, ["#fff3b0", "#ff9d1c", "#7a2200"]); g.shadowColor = "rgb(0 0 0 / .5)"; g.shadowBlur = 12; g.fill(); g.shadowBlur = 0;
      g.strokeStyle = "#2a1206"; g.lineWidth = 5; g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x * 1.45, y * 1.3, 5, 0, 7); g.fill();
    }
    g.strokeStyle = "#2a1206"; g.lineWidth = 3; g.beginPath(); g.moveTo(2, -26); g.quadraticCurveTo(8, -54, 24, -60); g.stroke();
    g.restore();
  }
  g.fillStyle = "#2a1206"; g.beginPath(); g.ellipse(0, 4, 7, 34, 0, 0, 7); g.fill();
}
function spark(g: G) {
  g.fillStyle = round(g, 0, 0, 50, ["rgb(255 255 255 / .95)", "rgb(255 250 210 / .4)", "rgb(255 255 255 / 0)"]); g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 78, a = (i * Math.PI) / 4; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); }
  g.closePath(); g.fill();
}

function gold(g: G) {
  const c = g.createLinearGradient(0, 0, SIZE, SIZE);
  ["#fff3b0", "#c98a12", "#ffe680", "#8f5a00", "#ffeb99", "#b87a0a", "#fff3b0"].forEach((s, i) => c.addColorStop(i / 6, s));
  return c;
}
function border(g: G, kind: Card["frame"]) {
  if (kind === "none") return;
  const paint = kind === "gold" ? gold(g) : rainbow(g);
  g.save();
  g.shadowColor = "rgb(0 0 0 / .55)"; g.shadowBlur = 14;
  g.strokeStyle = paint;
  g.lineWidth = 30; g.strokeRect(27, 27, SIZE - 54, SIZE - 54);
  g.lineWidth = 7; g.strokeRect(66, 66, SIZE - 132, SIZE - 132);
  // 네 귀퉁이의 덩굴무늬
  if (kind === "gold") for (let i = 0; i < 4; i++) { g.save(); g.translate(540, 540); g.rotate((i * Math.PI) / 2); g.translate(-474, -474); g.lineWidth = 11; g.lineCap = "round"; for (const flip of [0, 1]) { g.save(); if (flip) g.transform(0, 1, 1, 0, 0, 0); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(60, 100, 180, 80, 170, 34); g.bezierCurveTo(162, 4, 118, 22, 134, 46); g.stroke(); g.restore(); } g.restore(); }
  g.restore();
}

// 폭이 약 120이 되게 맞춘 그림
const STICK: Record<Sticker, (g: G) => void> = {
  heart, spark,
  butterfly: (g) => at(g, 0, 0, 0, .72, () => butterfly(g)),
  rose: (g) => at(g, 0, 0, 0, .56, () => rose(g)),
  pink: (g) => at(g, 0, 0, 0, .58, () => bloom(g, 6, 62, ["#7d0036", "#e0116e", "#ff6fae"])),
  flower: (g) => at(g, 0, 0, 0, .58, () => bloom(g, 5, 50, ["#8f0010", "#f01f2c", "#ff8a5c"])),
  leaf: (g) => at(g, 0, 58, 0, 1.15, () => { petal(g, 40); g.fillStyle = round(g, 0, 0, 105, ["#1d4d25", "#5fb65a"]); g.fill(); g.strokeStyle = "#d9f2c4"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -84); g.stroke(); }),
  sun: (g) => {
    g.strokeStyle = "#ff9d1c"; g.lineWidth = 8; g.lineCap = "round";
    for (let i = 0; i < 12; i++) at(g, 0, 0, (i * Math.PI) / 6, 1, () => { g.beginPath(); g.moveTo(0, -44); g.lineTo(0, -56); g.stroke(); });
    g.fillStyle = round(g, 0, 0, 36, ["#fff27a", "#ffc21a"]); g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill();
  },
};
export const drawSticker = (g: G, id: Sticker) => STICK[id](g);
// 칠하거나 끄는 동안 끊기지 않게 그림은 한 번만 그려 두고 다시 쓴다
const ready = new Map<Sticker, HTMLCanvasElement>();
function stamp(id: Sticker) {
  let c = ready.get(id);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 960;
    const g = c.getContext("2d")!;
    g.translate(480, 480); g.scale(6, 6);
    drawSticker(g, id);
    ready.set(id, c);
  }
  return c;
}
function paint(g: G, { color, width, points: p }: Stroke) {
  g.globalCompositeOperation = color ? "source-over" : "destination-out";
  g.strokeStyle = color ?? "#000"; g.lineWidth = width; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1]);
  for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  g.lineTo(p[p.length - 2], p[p.length - 1]);
  g.stroke();
}
// 이어서 칠한 색을 투명한 판에 모은다. 지우개는 그 전에 칠한 판만 지우므로 배경, 그림, 글은 남는다
const sheets: HTMLCanvasElement[] = [];
function layers(items: Item[]) {
  const out: (Piece | HTMLCanvasElement)[] = [], used: G[] = [];
  for (const t of items) {
    if (t.kind !== "stroke") { out.push(t); continue; }
    if (!t.color) { for (const g of used) paint(g, t); continue; }
    if (!(out.at(-1) instanceof HTMLCanvasElement)) {
      const c = (sheets[used.length] ??= document.createElement("canvas"));
      c.width = c.height = SIZE; // 크기를 다시 정하면 비워진다
      used.push(c.getContext("2d")!);
      out.push(c);
    }
    paint(used.at(-1)!, t);
  }
  return out;
}

// 긴 글은 종이 안에 들어오게 줄을 바꾼다
function lines(g: G, text: string, size: number) {
  g.font = `800 ${size}px ${FONT}`;
  const out: string[] = [];
  for (const row of text.split("\n")) {
    let now = "";
    for (const word of row.split(/(?<=\s)/)) {
      if (now && g.measureText((now + word).trimEnd()).width > 940) { out.push(now.trimEnd()); now = ""; }
      for (const ch of word) { if (now && g.measureText((now + ch).trimEnd()).width > 940) { out.push(now); now = ""; } now += ch; }
    }
    out.push(now.trimEnd());
  }
  return out;
}
// 한 조각이 차지하는 폭과 높이. 누른 자리를 찾고 고른 표시를 그릴 때 쓴다
function box(g: G, t: Piece): [number, number] {
  if (t.kind === "sticker") return [t.size * t.sx, t.size * t.sy];
  const rows = lines(g, t.text, t.size);
  return [Math.max(t.size, ...rows.map((r) => g.measureText(r).width)) * t.sx + 30, rows.length * t.size * 1.25 * t.sy + 20];
}
// 고른 조각 둘레의 손잡이 여덟 개. 작은 글도 가운데를 잡아 옮길 수 있게 바깥으로 조금 띄우고, 종이 밖으로 나가면 가장자리에 붙인다
export type Grip = { hx: number; hy: number; x: number; y: number };
function grips(g: G, t: Piece): Grip[] {
  const [w, h] = box(g, t), a = (t.turn * Math.PI) / 180, keep = (n: number) => Math.min(SIZE - 34, Math.max(34, n));
  return [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([hx, hy]) => {
    const x = hx * (w / 2 + 45), y = hy * (h / 2 + 45);
    return { hx, hy, x: keep(t.x + x * Math.cos(a) - y * Math.sin(a)), y: keep(t.y + x * Math.sin(a) + y * Math.cos(a)) };
  });
}
export function findGrip(g: G, t: Piece, x: number, y: number) {
  const near = grips(g, t).map((p) => ({ p, far: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.far - b.far)[0];
  return near.far < 72 && near.far < Math.hypot(t.x - x, t.y - y) ? near.p : undefined;
}
// 손잡이를 dx, dy만큼 끌었을 때의 모양. 반대쪽 끝은 제자리에 두고, 모서리는 가로세로 비율을 지킨다
export function stretch(g: G, t: Piece, { hx, hy }: Grip, dx: number, dy: number): Piece {
  const [w, h] = box(g, t), a = (t.turn * Math.PI) / 180, fit = (n: number) => Math.min(2400, Math.max(60, n));
  const mx = (dx * Math.cos(a) + dy * Math.sin(a)) * hx, my = (dy * Math.cos(a) - dx * Math.sin(a)) * hy;
  let kx = hx ? fit(w + mx) / w : 1, ky = hy ? fit(h + my) / h : 1;
  if (hx && hy) kx = ky = Math.min(2400 / Math.max(w, h), Math.max(60 / Math.min(w, h), 1 + (mx / w + my / h) / 2));
  const x = (hx * w * (kx - 1)) / 2, y = (hy * h * (ky - 1)) / 2;
  return { ...t, sx: t.sx * kx, sy: t.sy * ky, x: t.x + x * Math.cos(a) - y * Math.sin(a), y: t.y + x * Math.sin(a) + y * Math.cos(a) };
}
// 누른 자리에 있는 조각. 겹치면 맨 위의 것이고, 작은 것도 누르기 쉽게 조금 넓게 본다
export function find(g: G, items: Item[], x: number, y: number) {
  return items.findLast((t): t is Piece => {
    if (t.kind === "stroke") return false;
    const a = (-t.turn * Math.PI) / 180, dx = x - t.x, dy = y - t.y, [w, h] = box(g, t);
    return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < Math.max(80, w / 2) && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < Math.max(80, h / 2);
  });
}
function words(g: G, text: string, size: number, color: string) {
  const rows = lines(g, text, size), dark = parseInt(color.slice(1, 3), 16) * .3 + parseInt(color.slice(3, 5), 16) * .59 + parseInt(color.slice(5, 7), 16) * .11 < 130;
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  // 어떤 배경에서도 읽히게 밝은 글자에는 진한 테, 진한 글자에는 흰 테를 두른다
  g.strokeStyle = dark ? "#ffffff" : "#1a1208"; g.lineWidth = size * .16; g.fillStyle = color;
  const y = (i: number) => (i - (rows.length - 1) / 2) * size * 1.25;
  rows.forEach((r, i) => g.strokeText(r, 0, y(i)));
  rows.forEach((r, i) => g.fillText(r, 0, y(i)));
}

// chosen은 지금 고치는 조각이다. 화면에서만 점선으로 표시하고 저장하는 그림에는 넣지 않는다
export function drawCard(g: G, card: Card, chosen?: number) {
  g.save();
  g.fillStyle = card.color; g.fillRect(0, 0, SIZE, SIZE);
  if (card.photo) {
    const k = Math.max(SIZE / card.photo.width, SIZE / card.photo.height), w = card.photo.width * k, h = card.photo.height * k;
    g.drawImage(card.photo, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
  }
  border(g, card.frame);
  // 넣은 차례대로 겹친다. 나중에 칠한 색이 먼저 붙인 그림 위에 온다
  for (const t of layers(card.items)) if (t instanceof HTMLCanvasElement) g.drawImage(t, 0, 0); else at(g, t.x, t.y, (t.turn * Math.PI) / 180, 1, () => {
    g.scale(t.sx, t.sy);
    if (t.kind === "text") words(g, t.text, t.size, t.color);
    else g.drawImage(stamp(t.sticker), (-t.size * 2) / 3, (-t.size * 2) / 3, (t.size * 4) / 3, (t.size * 4) / 3);
  });
  const t = card.items.find((x) => x.id === chosen);
  if (t && t.kind !== "stroke") at(g, t.x, t.y, (t.turn * Math.PI) / 180, 1, () => {
    const [w, h] = box(g, t);
    g.lineWidth = 12; g.strokeStyle = "#fff"; g.strokeRect(-w / 2, -h / 2, w, h);
    g.lineWidth = 7; g.strokeStyle = "#bf3f17"; g.setLineDash([26, 16]); g.strokeRect(-w / 2, -h / 2, w, h);
  });
  if (t && t.kind !== "stroke") for (const p of grips(g, t)) { g.beginPath(); g.arc(p.x, p.y, 25, 0, 7); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 9; g.strokeStyle = "#bf3f17"; g.stroke(); }
  g.restore();
}
export const loadFont = () => document.fonts.load(`800 100px "NanumSquare Web"`, "가").catch(() => []);
