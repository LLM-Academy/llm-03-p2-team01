/* eslint-disable @next/next/no-img-element */
import { Fragment } from "react";
import { decosFor, kindOf, type Deco, type Look } from "@/lib/options";
import { Sunglasses } from "./sunglasses";

// 그림마다 잰 자리. 상반신 높이를 100으로 본다. 가로(ratio)와 전신 높이(tall)는 상반신 높이의 몇 배인지, 두 눈(왼쪽 x·y, 오른쪽 x·y), 머리 가운데 x와 너비, 모자챙 y, 목에 거는 것의 x·y와 너비(캐릭터 키를 1로 본다. 할머니는 턱선과 만나는 목의 양 끝 사이, 할아버지는 옷깃이 만나는 곳과 옷깃이 기운 각도), 턱 끝의 x·y와 얼굴 너비의 절반(목에 거는 것은 턱 뒤로 들어간다), 꽃핀 x·y, 목걸이를 덮는 겉옷(over. 가디건, 조끼, 숄의 앞섶을 왼쪽 위에서 아래로, 다시 오른쪽 위로 따라간 x·y). 너비 말고는 모두 그림 크기에 대한 %다.
// 스카프, 나비넥타이, 헤드폰을 이미 한 캐릭터에는 넥타이 자리가 없고, 이미 모자를 쓴 캐릭터(cap)에는 모자를 씌우지 않는다. 그림을 바꾸면 다시 재야 한다.
const SPOTS: Record<Look, { ratio: number; tall: number; eyes: [number, number, number, number]; head: [number, number, number]; cap?: true; neck?: [number, number, number, number?]; chin?: [number, number, number]; pin?: [number, number]; over?: string }> = {
  grandma: { ratio: 0.588, tall: 1.484, eyes: [41.9, 31.1, 73.2, 32.1], head: [53, 84.9, 8.1], neck: [50.5, 50.8, 0.141], chin: [56, 52.6, 41], over: "35 49,34.7 52,36 56,38.5 59.5,41.5 63,43.5 67,44 74,68 74,67.8 64,67.3 59,66.3 55,64.5 51.5", pin: [22.7, 17.1] },
  "grandma-classy": { ratio: 0.520, tall: 1.402, eyes: [42, 29, 72, 29], head: [53, 86, 8.5], pin: [17, 17] },
  "grandma-lively": { ratio: 0.711, tall: 1.477, eyes: [45.2, 31.9, 67.1, 32.9], head: [55.2, 69.7, 9.9], neck: [53, 52.8, 0.1], chin: [56, 54.1, 27], over: "40 50,41.5 52.5,44.5 55,47.5 58.5,50 62,51.5 66,52.5 74,62.3 74,62 60,61.3 57,59.6 54.5,60 53", pin: [29.3, 17.9] },
  "grandma-trendy": { ratio: 0.484, tall: 1.391, eyes: [44, 24.7, 70.2, 24.7], head: [52.7, 81.6, 8], pin: [20.7, 14.7] },
  "grandma-hobby": { ratio: 0.540, tall: 1.585, eyes: [42.7, 30, 72.5, 31], head: [51.6, 88.3, 9], neck: [51, 47.6, 0.113], chin: [56, 49.1, 36], pin: [24.8, 18.5] },
  "grandma-steady": { ratio: 0.508, tall: 1.563, eyes: [39.3, 28, 70.1, 29], head: [50.2, 88.3, 9.7], neck: [49.5, 46.2, 0.112], chin: [55, 47.3, 41], over: "38 45,38.3 49,40.5 52.5,42 55.5,43.5 58.5,45 62,47 74,66.8 74,66.2 59,64.5 55,62.3 51.8,60.3 49.5,60.3 47", pin: [16.5, 15.5] },
  grandpa: { ratio: 0.654, tall: 1.469, eyes: [34.3, 28.9, 59.5, 26.9], head: [48.4, 68.6, 6.9], neck: [49.6, 55.6, 0.11, -4], chin: [48, 51.8, 34] },
  "grandpa-classy": { ratio: 0.544, tall: 1.530, eyes: [29.4, 28, 56.2, 28], head: [46.3, 74.6, 8.2], neck: [41.6, 57.2, 0.104, -3], chin: [43, 53, 35] },
  "grandpa-lively": { ratio: 0.645, tall: 1.441, eyes: [27.6, 27.7, 50.4, 25.7], head: [40.5, 64.4, 5.7], neck: [39.9, 55.2, 0.102, -4], chin: [38.4, 51.2, 26.5] },
  "grandpa-trendy": { ratio: 0.540, tall: 1.662, eyes: [24.6, 29, 52.4, 28], head: [41.8, 80.5, 13], cap: true },
  "grandpa-hobby": { ratio: 0.490, tall: 1.503, eyes: [30.8, 25.7, 56.5, 25.7], head: [47, 76.1, 7.2], neck: [42.2, 51.6, 0.093, -3], chin: [44, 48, 28.5] },
  "grandpa-steady": { ratio: 0.551, tall: 1.547, eyes: [29.3, 25, 54.4, 25], head: [44.2, 67.9, 8], neck: [41.9, 52.2, 0.102, -3], chin: [43.4, 48, 29.5] },
};
export const fits = (look: Look, d: Deco) => decosFor(look).includes(d) && (d === "bowtie" || d === "pearls" ? !!SPOTS[look].neck : d === "sunglasses" || !SPOTS[look].cap);

// 꾸미기는 캐릭터처럼 입체로 만든 그림이다(../design/character/render_deco.mjs). 선글라스만 캐릭터마다 따로 그린다(sunglasses.tsx). 너비(머리에 쓰는 것은 머리 너비, 목에 거는 것은 SPOTS의 너비를 1로 본다), 가로÷세로, 맞출 자리의 높이(그림 위에서부터의 비율)다.
type Art = Exclude<Deco, "sunglasses">;
const WEAR: Record<Art, readonly [number, number, number]> = { fedora: [1.62, 720 / 425, 0.615], panama: [1.62, 720 / 425, 0.615], flower: [1.68, 720 / 360, 0.6], pin: [0.36, 720 / 411, 0.5], bowtie: [2.2, 720 / 518, 0.417], pearls: [1.5, 1, 0.117] };
// 넥타이는 옷에 어울리도록 캐릭터마다 색이 다르다. 진주 목걸이는 몸이 돌아선 만큼 캐릭터마다 늘어진 모양이 다르다.
const file = (d: Art, look: Look) => `/deco/${d}${d === "bowtie" || d === "pearls" ? look.replace(kindOf(look), "") : ""}.webp`;

// 캐릭터 그림 위에 고른 꾸미기를 덧씌운다. size는 머리부터 발끝까지의 높이이고, bust이면 상반신의 높이다(객석).
// 목에 거는 것 → 얼굴 → 선글라스 → 머리에 쓰는 것 차례로 겹친다. 모자를 쓰면 챙보다 위에 있는 머리카락은 모자 속에 들어간 것으로 보고 가린다.
export function Decorated({ look, deco: chosen, size: want, bust }: { look: Look; deco: Deco[]; size: number; bust?: boolean }) {
  const deco = chosen.filter((d) => fits(look, d));
  const { ratio, tall, eyes: [lx, ly, rx, ry], head: [hx, hw, hy], neck, chin, pin, over } = SPOTS[look];
  const size = bust ? want : want / tall; // 상반신 높이
  const src = `/character/full/${look}.webp`;
  const gap = (rx - lx) * ratio;
  const slope = (ry - ly) / gap;
  const turn = (Math.atan(slope) * 180) / Math.PI;
  const hat = deco.some((d) => d === "fedora" || d === "panama" || d === "flower");
  const sink = (deco.includes("flower") ? 0.08 : 0.1) * hw * ratio; // 모자가 이마까지 내려오게 한다
  const lean = slope * 0.6; // 모자는 고개보다 덜 기운다
  const edge = (x: number) => `${Math.max(0, (hy + 3 + sink + (x - hx) * ratio * lean) / tall)}%`;
  const place = (d: Art) => {
    const [w, shape, at] = WEAR[d];
    const [x, y, unit, tilt] = d === "bowtie" || d === "pearls" ? [neck![0], neck![1], neck![2], neck![3] ?? 0]
      : d === "pin" ? [...pin!, (hw * ratio) / 100, turn - 35] : [hx, hy + 2.5 + sink, (hw * ratio) / 100, turn * 0.6];
    const width = w * unit * size;
    return { width, height: width / shape, left: (x / 100) * ratio * size - width / 2, top: (y / 100) * size - (width / shape) * at, transform: `rotate(${tilt}deg)`, transformOrigin: `50% ${at * 100}%` };
  };
  const inside = { maskImage: `url(${src})`, maskSize: "100% 100%" }; // 캐릭터 밖으로 나가지 않게 한다
  const layer = (d: Deco) => {
    if (d === "sunglasses") return <span key={d} className="absolute inset-0 overflow-hidden" style={inside}><Sunglasses look={look} ratio={ratio} tall={tall} /></span>;
    const style = place(d);
    const far = d === "fedora" || d === "panama" || d === "flower"; // 챙은 얼굴에서 떨어져 있어 그림자가 더 멀고 흐리다
    const art = <img src={file(d, look)} alt="" draggable={false} className="absolute max-w-none" style={style} />;
    return (
      <Fragment key={d}>
        <span className="absolute inset-0 overflow-hidden" style={inside}>
          <img src={file(d, look)} alt="" draggable={false} className="absolute max-w-none" style={{ ...style, top: style.top + size * (far ? 0.022 : 0.008), filter: `brightness(0) blur(${size * (far ? 0.012 : 0.006)}px)`, opacity: 0.4 }} />
        </span>
        {art}
      </Fragment>
    );
  };
  const worn = (list: Deco[]) => list.filter((d) => deco.includes(d)).map(layer);
  const hanging = worn(["bowtie", "pearls"]);
  // 겉옷 앞섶을 목걸이 위에 다시 그려 줄이 옷 속으로 들어가게 한다. 앞섶의 그늘은 진주에만 지도록 목걸이 모양으로 오려 낸다.
  const cloth = (line: string) => {
    const { width, height, left, top } = place("pearls");
    const shape = ["0 44", ...line.split(","), "100 44", "100 100", "0 100"].map((p) => { const [x, y] = p.split(" ").map(Number); return `${x}% ${y / tall}%`; }).join();
    const front = <img src={src} alt="" draggable={false} className="absolute inset-0 size-full max-w-none" style={{ clipPath: `polygon(${shape})` }} />;
    return (
      <>
        <span className="absolute overflow-hidden" style={{ width, height, left, top, maskImage: `url(${file("pearls", look)})`, maskSize: "100% 100%" }}>
          <span className="absolute" style={{ left: -left, top: -top, width: size * ratio, height: size * tall, filter: `drop-shadow(0 0 ${size * 0.007}px #3a1410) drop-shadow(0 0 ${size * 0.004}px #3a1410)` }}>{front}</span>
        </span>
        {front}
      </>
    );
  };
  const base = { clipPath: hat ? `polygon(0 ${edge(0)}, 100% ${edge(100)}, 100% 100%, 0 100%)` : undefined };
  return (
    <span className="relative block shrink-0" style={{ height: size * tall, width: size * ratio }}>
      <img src={src} alt="" draggable={false} className="size-full max-w-none" style={base} />
      {hanging}
      {deco.includes("pearls") && over ? cloth(over) : null}
      {hanging.length && chin ? <img src={src} alt="" draggable={false} className="absolute inset-0 size-full max-w-none" style={{ clipPath: `ellipse(${chin[2]}% ${(chin[1] - (ly + ry) / 2) / tall}% at ${chin[0]}% ${(ly + ry) / 2 / tall}%)` }} /> : null}
      {worn(["sunglasses", "fedora", "panama", "flower", "pin"])}
    </span>
  );
}
