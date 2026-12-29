import fs from "node:fs";
import path from "node:path";
import type { Welfare } from "./daily.ts";
import { all, DATA_DIR, DAY, kstDay, run, type DB } from "./db.ts";
import { GUS } from "./options.ts";

// 편지함의 복지 소식 알리미. 정부24의 공공서비스(혜택) 정보를 하루에 한 번 받아, 회원마다 하루 하나씩 보낸다.
// 명세: https://www.data.go.kr/data/15113968/openapi.do  키가 없거나 받지 못하면 전에 받은 것과 lib/daily.ts의 소식만 보인다.
export type News = Omit<Welfare, "tel" | "telName"> & { tel?: string; telName?: string; checked: string };
// place: 부산의 구·군 이름, 부산 전체면 "부산", 전국이면 "전국". 그곳에 사는 회원에게만 보낸다.
export type Benefit = News & { place: string };
type Row = Record<string, unknown>;

// 일부에게만 해당하거나 어르신께 아침 소식으로 보내기 어려운 혜택은 뺀다.
// 유공자만 받는 것은 빼고, "65세 이상 노인, 국가유공자"처럼 어르신도 받는 것은 남긴다.
const VETERAN = /유공자|보훈/, ELDER = /노인|어르신|경로/;
const SKIP = /유족|유가족|사망|북한이탈|산재|체육인|농지|영농|고령농|육묘|학대|후견|국가정원/;
const AGE = 65;
const text = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").replace(/^[\s○●ㆍ•\-*]+/, "").trim() : "");

export function pick(list: Row[], conditions: Row[], now: number): Benefit[] {
  const ages = new Map(conditions.map((c) => [c["서비스ID"], [Number(c.JA0110), Number(c.JA0111)]]));
  const day = kstDay(now).split("-").map(Number);
  const found = list.flatMap((r): { edited: string; item: Benefit }[] => {
    const [from, to] = ages.get(r["서비스ID"]) ?? [0, 0];
    const [id, title, body, org, url] = ["서비스ID", "서비스명", "서비스목적요약", "소관기관명", "상세조회URL"].map((k) => text(r[k]));
    // 65세부터 받을 수 있는 것만 보낸다.
    if (!(from === AGE && to > AGE) || !id || !title || !body || !/^https:\/\/([\w-]+\.)*gov\.kr\//.test(url)) return [];
    if (!/개인|가구/.test(text(r["사용자구분"])) || text(r["서비스분야"]) === "농림축산어업" || SKIP.test(`${title} ${body}`) || VETERAN.test(title) || (VETERAN.test(body) && !ELDER.test(body))) return [];
    const gu = GUS.find((g) => org === `부산광역시 ${g}`);
    const place = gu ?? (/^부산(광역시$|교통공사$|관광공사$|시설공단$)/.test(org) ? "부산" : text(r["소관기관유형"]) === "중앙행정기관" ? "전국" : "");
    if (!place) return [];
    // 조건이 길면 잘라서 뜻이 달라지지 않게 나이만 쓰고, 나머지는 링크에서 보게 한다.
    const target = text(r["지원대상"]).replace(/\s*○\s*/g, ", ");
    const due = text(r["신청기한"]);
    // "복지정책과/051-600-4311||..." 가운데 전화번호가 있는 첫 번째
    const [telName, tel] = text(r["전화문의"]).split("||").map((x) => x.split("/").map((y) => y.trim())).find((x) => /^[\d-]{3,13}$/.test(x[1] ?? "")) ?? [];
    const edited = text(r["수정일시"]).slice(0, 8);
    const more = due === "신청불필요" ? ". 따로 신청하지 않으셔도 돼요." : due && due.length <= 30 && !/^(없음|별도안내)$/.test(due) ? `. 신청 기한: ${due}` : "";
    return [{ edited, item: {
      id: `gov24-${id}`, title, place, url, tel, telName,
      body: more ? body.replace(/\.$/, "") + more : body,
      who: target && target.length <= 60 ? target : `만 ${AGE}세 이상. 자세한 조건은 아래에서 확인하세요.`,
      source: `정부24, ${org}${/^\d{8}$/.test(edited) ? ` (${edited.slice(0, 4)}년 ${Number(edited.slice(4, 6))}월 ${Number(edited.slice(6))}일 수정)` : ""}`,
      checked: `${day[0]}년 ${day[1]}월 ${day[2]}일`,
    } }];
  });
  // 사는 구, 부산, 전국 차례로, 그 안에서는 최근에 고친 것부터 보낸다.
  const near = (p: string) => (p === "전국" ? 2 : p === "부산" ? 1 : 0);
  return found.sort((x, y) => near(x.item.place) - near(y.item.place) || y.edited.localeCompare(x.edited) || x.item.id.localeCompare(y.item.id)).map((x) => x.item);
}

// 받아 둔 혜택. 서버를 다시 켜도 쓰도록 파일에도 적는다.
type Kept = { at: number; items: Benefit[] };
const store = globalThis as unknown as { ttobomWelfare?: { kept: Kept; tried: number; busy: boolean } };
const FILE = path.join(DATA_DIR, "welfare.json");
function state() {
  if (store.ttobomWelfare) return store.ttobomWelfare;
  let kept: Kept = { at: 0, items: [] };
  try { kept = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { /* 아직 받은 적이 없다 */ }
  return (store.ttobomWelfare = { kept, tried: 0, busy: false });
}

const SIZE = 1000;
async function download(name: string, key: string): Promise<Row[]> {
  // 자동 검사는 WELFARE_BASE_URL로 가짜 서버에 보낸다.
  const base = process.env.WELFARE_BASE_URL || "https://api.odcloud.kr";
  const rows: Row[] = [];
  for (let page = 1; page <= 30; page++) {
    const res = await fetch(`${base}/api/gov24/v3/${name}?${new URLSearchParams({ page: String(page), perPage: String(SIZE), serviceKey: key })}`, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const { data, totalCount } = (await res.json()) as { data?: Row[]; totalCount?: number };
    if (!Array.isArray(data)) throw new Error("모양이 다름");
    rows.push(...data);
    if (!data.length || rows.length >= Number(totalCount)) break;
  }
  return rows;
}
// 화면을 기다리게 하지 않고 뒤에서 부른다. 하루에 한 번 받고, 실패하면 한 시간 뒤에 다시 한다.
export async function refreshWelfare(now = Date.now()) {
  const key = process.env.WELFARE_API_KEY?.trim();
  const s = state();
  if (!key || s.busy || now - s.kept.at < DAY || now - s.tried < 3_600_000) return;
  s.busy = true;
  s.tried = now;
  try {
    const [list, conditions] = await Promise.all([download("serviceList", key), download("supportConditions", key)]);
    const items = pick(list, conditions, now);
    if (!items.length) throw new Error("고른 것이 없음");
    s.kept = { at: now, items };
    fs.writeFileSync(FILE, JSON.stringify(s.kept));
  } catch (e) {
    // 주소에 키가 들어 있으므로 오류 내용을 그대로 남기지 않는다.
    console.error("복지 소식 받기 실패:", e instanceof Error ? (/^\d+$/.test(e.message) ? e.message : e.name) : "알 수 없음");
  } finally {
    s.busy = false;
  }
}

// 직접 적은 소식(base)과 회원에게 보낸 혜택을 오래된 것부터 준다. 오늘 보낸 것이 없으면 아직 보내지 않은 혜택을 하나 보낸다.
export function welfareFor(db: DB, me: { id: number; gu: string | null }, base: (News & { at: number })[], now = Date.now(), items = state().kept.items) {
  const sent = new Map(all<{ news: string; at: number }>(db, "SELECT news, at FROM welfare_sent WHERE user_id=?", me.id).map((r) => [r.news, r.at]));
  // 사는 곳을 적지 않은 회원에게는 부산과 전국 소식을, 부산 밖에 사는 회원에게는 전국 소식만 보낸다.
  const places = [me.gu, !me.gu || (GUS as readonly string[]).includes(me.gu) ? "부산" : "", "전국"];
  const mine = items.filter((b) => places.includes(b.place));
  const today = kstDay(now);
  const next = mine.find((b) => !sent.has(b.id));
  if (next && ![...sent.values()].some((at) => kstDay(at) === today)) {
    run(db, "INSERT OR IGNORE INTO welfare_sent (user_id, day, news, at) VALUES (?,?,?,?)", me.id, today, next.id, now);
    sent.set(next.id, now);
  }
  const got = mine.filter((b) => sent.has(b.id)).map((b) => ({ ...b, at: sent.get(b.id)! }));
  return [...base, ...got].sort((x, y) => x.at - y.at);
}
