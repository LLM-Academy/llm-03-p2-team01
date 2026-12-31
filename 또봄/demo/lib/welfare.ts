import fs from "node:fs";
import path from "node:path";
import type { Welfare } from "./daily.ts";
import { all, DATA_DIR, DAY, kstDay, run, type DB } from "./db.ts";
import { GUS } from "./options.ts";
import { shortTitle } from "./welfare-titles.ts";

// 편지함의 복지 소식 알리미. 정부24의 공공서비스(혜택) 정보와 부산의 어르신 일자리를 하루에 한 번 받아, 회원마다 하루에 하나씩 함께 보낸다.
// 명세: https://www.data.go.kr/data/15113968/openapi.do  키가 없거나 받지 못하면 전에 받은 것과 lib/daily.ts의 소식만 보인다.
export type News = Omit<Welfare, "tel" | "telName" | "who" | "body"> & { tel?: string; telName?: string; checked: string };
// place: 부산의 구·군 이름, 부산 전체면 "부산", 전국이면 "전국". 그곳에 사는 회원에게만 보낸다.
export type Benefit = News & { place: string };
type Row = Record<string, unknown>;

// 일부에게만 해당하거나 어르신께 아침 소식으로 보내기 어려운 혜택은 뺀다.
// 유공자만 받는 것은 빼고, "65세 이상 노인, 국가유공자"처럼 어르신도 받는 것은 남긴다.
const VETERAN = /유공자|보훈/, ELDER = /노인|어르신|경로/;
const SKIP = /유족|유가족|사망|북한이탈|산재|체육인|농지|영농|고령농|육묘|학대|후견|국가정원/;
const AGE = 65;
const text = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").replace(/^[\s○●ㆍ•\-*]+/, "").trim() : "");

// 신청기한은 사람이 자유롭게 적은 글이다. "2026.1.1.~2026.12.10."이나 "2026. 2. 20.까지"처럼 끝나는 날만 분명히 적힌 것에서 그날을 읽는다.
// "예산 소진 시까지", "상시신청", 해나 달만 적은 것처럼 끝나는 날을 알 수 없으면 비워 두고 계속 보여 준다.
const DATE = String.raw`(20\d\d)\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*[.일]?\s*(?:\([월화수목금토일]\))?`;
const PERIOD = new RegExp(`^${DATE}\\s*[~∼]\\s*${DATE}\\s*(?:까지)?$`), UNTIL = new RegExp(`^${DATE}\\s*까지$`);
export function dueOf(v: unknown): string | undefined {
  const [y, m, d] = (text(v).match(PERIOD)?.slice(4) ?? text(v).match(UNTIL)?.slice(1) ?? []).map(Number);
  return y && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : undefined;
}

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
    // "복지정책과/051-600-4311||..." 가운데 전화번호가 있는 첫 번째
    const [telName, tel] = text(r["전화문의"]).split("||").map((x) => x.split("/").map((y) => y.trim())).find((x) => /^[\d-]{3,13}$/.test(x[1] ?? "")) ?? [];
    const edited = text(r["수정일시"]).slice(0, 8);
    return [{ edited, item: {
      id: `gov24-${id}`, title, place, url, tel, telName, until: dueOf(r["신청기한"]),
      source: `정부24, ${org}${/^\d{8}$/.test(edited) ? ` (${edited.slice(0, 4)}년 ${Number(edited.slice(4, 6))}월 ${Number(edited.slice(6))}일 수정)` : ""}`,
      checked: `${day[0]}년 ${day[1]}월 ${day[2]}일`,
    } }];
  });
  // 사는 구, 부산, 전국 차례로, 그 안에서는 최근에 고친 것부터 보낸다.
  const near = (p: string) => (p === "전국" ? 2 : p === "부산" ? 1 : 0);
  return found.sort((x, y) => near(x.item.place) - near(y.item.place) || y.edited.localeCompare(x.edited) || x.item.id.localeCompare(y.item.id)).map((x) => x.item);
}

// 한국노인인력개발원의 60세 이상 구인정보. 명세: https://www.data.go.kr/data/15015153/openapi.do  답은 XML로만 온다.
const tag = (xml: string, name: string) => (xml.match(new RegExp(`<${name}>([^]*?)</${name}>`))?.[1] ?? "")
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const itemsOf = (xml: string) => [...xml.matchAll(/<item>([^]*?)<\/item>/g)].map((m) => m[1]);
export const isJob = (id: string) => id.startsWith("job-");
// "[서면] 쌍용스윗홈스카이 아파트 미화원 모집 ★★" → "아파트 미화원". 하는 일은 제목 끝에 나오므로, 휴대폰에서 구 이름까지 두 줄 안에 들어가게 끝의 낱말만 남긴다.
function jobTitle(gu: string, title: string) {
  const bare = title.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/[★☆◆◇■□●○▶♥!~]+/g, " ").replace(/\s+/g, " ").trim();
  const plain = bare.replace(/^부산(광역시)?\s+/, "").replace(/\s*(직원)?\s*(채용|모집|구인)(\s*공고)?(합니다|해요)?[.\s]*$/, "").trim() || bare || "직원 모집";
  let role = "";
  for (const word of plain.split(" ").reverse()) {
    if (role && role.length + word.length >= 10) break;
    role = role ? `${word} ${role}` : word;
  }
  return `${gu} 일자리, ${role.length > 10 ? `${role.slice(0, 9)}…` : role}`;
}
// 부산에서 지금 접수하는 공고. 원문을 볼 수 있게 고용24(예전 워크넷)에 올라온 것만 쓴다.
const openJobs = (list: string[], now: number) => list.filter((x) =>
  tag(x, "stmId") === "B" && tag(x, "organYn") !== "Y" && tag(x, "deadline") === "접수중" && /^[A-Z\d]+$/i.test(tag(x, "jobId"))
  && /^\d{8}$/.test(tag(x, "toDd")) && tag(x, "toDd") >= kstDay(now).replaceAll("-", "") && GUS.some((g) => tag(x, "workPlcNm") === `부산 ${g}`));
// details: 공고 번호마다 받은 상세 정보. 나이를 확인하지 못한 공고는 보내지 않는다.
export function pickJobs(list: string[], details: Map<string, string>, now: number): Benefit[] {
  const [y, m, d] = kstDay(now).split("-").map(Number);
  return openJobs(list, now).sort((a, b) => tag(b, "frDd").localeCompare(tag(a, "frDd")) || tag(a, "jobId").localeCompare(tag(b, "jobId"))).flatMap((x): Benefit[] => {
    const id = tag(x, "jobId"), detail = details.get(id) ?? "", age = Number(tag(detail, "age"));
    if (!(age > 0 && age <= AGE)) return [];
    const gu = tag(x, "workPlcNm").slice(3), to = tag(x, "toDd"), tel = tag(detail, "clerkContt");
    return [{
      id: `job-${id}`, title: jobTitle(gu, tag(x, "recrtTitle")), place: gu,
      url: `https://www.work24.go.kr/wk/a/b/1500/empDetailAuthView.do?${new URLSearchParams({ wantedAuthNo: id, infoTypeCd: "VALIDATION", infoTypeGroup: "tb_workinfoworknet" })}`,
      ...(/^(0\d{1,2}-\d{3,4}|1\d{3})-\d{4}$/.test(tel) ? { tel, telName: "채용 문의" } : {}),
      source: `한국노인인력개발원 구인정보, ${tag(x, "oranNm")} (${Number(to.slice(0, 4))}년 ${Number(to.slice(4, 6))}월 ${Number(to.slice(6))}일까지 접수)`,
      until: `${to.slice(0, 4)}-${to.slice(4, 6)}-${to.slice(6)}`,
      checked: `${y}년 ${m}월 ${d}일`,
    }];
  });
}

// 받아 둔 혜택과 일자리. 서버를 다시 켜도 쓰도록 파일에도 적는다.
type Kept = { at: number; items: Benefit[]; jobsAt?: number; jobs?: Benefit[] };
const store = globalThis as unknown as { ttobomWelfare?: { kept: Kept; tried: number; busy: boolean } };
const FILE = path.join(DATA_DIR, "welfare.json");
const SEED = path.join(/* turbopackIgnore: true */ process.cwd(), "welfare-seed", "welfare.json"); // 배포할 때 미리 받은 것(scripts/welfare.mjs)
function state() {
  if (store.ttobomWelfare) return store.ttobomWelfare;
  let kept: Kept = { at: 0, items: [] };
  for (const file of [FILE, SEED]) try { kept = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8")); break; } catch { /* 아직 받은 적이 없다 */ }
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
async function senuri(name: string, key: string, query: Record<string, string>) {
  const base = process.env.WELFARE_BASE_URL || "https://apis.data.go.kr";
  const res = await fetch(`${base}/B552474/SenuriService/${name}?${new URLSearchParams({ serviceKey: key, ...query })}`, { signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  const xml = await res.text();
  if (tag(xml, "resultCode") !== "00") throw new Error("모양이 다름");
  return itemsOf(xml);
}
async function downloadJobs(key: string, now: number) {
  // 접수하는 공고가 앞에, 끝난 공고 수십만 건이 뒤에 온다. 끝난 공고가 나오면 그만 받는다.
  const list: string[] = [];
  for (let page = 1; page <= 5; page++) {
    const rows = await senuri("getJobList", key, { pageNo: String(page), numOfRows: "500" });
    list.push(...rows);
    if (rows.length < 500 || tag(rows.at(-1)!, "deadline") !== "접수중") break;
  }
  const ids = [...new Set(openJobs(list, now).map((x) => tag(x, "jobId")))], details = new Map<string, string>();
  // 한꺼번에 너무 많이 부르지 않게 다섯 개씩 받는다.
  for (let i = 0; i < ids.length; i += 5) await Promise.all(ids.slice(i, i + 5).map(async (id) => details.set(id, (await senuri("getJobInfo", key, { id }))[0] ?? "")));
  return pickJobs(list, details, now);
}
// 화면을 기다리게 하지 않고 뒤에서 부른다. 하루에 한 번 받고, 실패하면 한 시간 뒤에 다시 한다.
export async function refreshWelfare(now = Date.now()) {
  const key = process.env.WELFARE_API_KEY?.trim();
  const s = state();
  const [old, oldJobs] = [now - s.kept.at >= DAY, now - (s.kept.jobsAt ?? 0) >= DAY];
  if (!key || s.busy || !(old || oldJobs) || now - s.tried < 3_600_000) return;
  s.busy = true;
  s.tried = now;
  // 한쪽을 받지 못해도 다른 쪽은 새로 적는다.
  const save = async (name: string, get: () => Promise<Partial<Kept>>) => {
    try {
      s.kept = { ...s.kept, ...(await get()) };
      fs.writeFileSync(FILE, JSON.stringify(s.kept));
    } catch (e) {
      // 주소에 키가 들어 있으므로 오류 내용을 그대로 남기지 않는다.
      console.error(`${name} 받기 실패:`, e instanceof Error ? (/^\d+$/.test(e.message) ? e.message : e.name) : "알 수 없음");
    }
  };
  if (old) await save("복지 소식", async () => {
    const [list, conditions] = await Promise.all([download("serviceList", key), download("supportConditions", key)]);
    const items = pick(list, conditions, now);
    if (!items.length) throw new Error("고른 것이 없음");
    return { at: now, items };
  });
  // 부산에 접수 중인 공고가 없는 날도 있으므로 비어 있어도 그대로 적는다.
  if (oldJobs) await save("일자리 소식", async () => ({ jobs: await downloadJobs(key, now), jobsAt: now }));
  s.busy = false;
}

// 직접 적은 소식(base)과 회원에게 보낸 혜택을 오래된 것부터 준다. 아직 보내지 않은 혜택과 일자리를 하루에 하나씩 함께 보낸다.
export function welfareFor(db: DB, me: { id: number; gu: string | null }, base: (News & { at: number })[], now = Date.now(), items = [...state().kept.items, ...(state().kept.jobs ?? [])]) {
  const sent = new Map(all<{ news: string; at: number }>(db, "SELECT news, at FROM welfare_sent WHERE user_id=?", me.id).map((r) => [r.news, r.at]));
  // 사는 곳을 적지 않은 회원에게는 부산과 전국 소식을, 부산 밖에 사는 회원에게는 전국 소식만 보낸다.
  const busan = !me.gu || (GUS as readonly string[]).includes(me.gu);
  const places = [me.gu, busan ? "부산" : "", "전국"];
  // 신청이나 접수가 끝난 소식은 새로 보내지 않고, 이미 보낸 것도 뺀다.
  const today = kstDay(now);
  const open = items.filter((b) => !b.until || today <= b.until);
  const mine = open.filter((b) => !isJob(b.id) && places.includes(b.place));
  // 일자리는 구마다 한두 건뿐이라 부산 회원 모두에게 보내되 사는 구의 것부터 보낸다.
  const jobs = busan ? open.filter((b) => isJob(b.id)).sort((x, y) => Number(y.place === me.gu) - Number(x.place === me.gu)) : [];
  // 혜택과 일자리를 따로 세어, 오늘 보내지 않은 쪽만 하나씩 보낸다.
  for (const list of [mine, jobs]) {
    const next = list.find((b) => !sent.has(b.id));
    if (!next || [...sent].some(([id, at]) => isJob(id) === isJob(next.id) && kstDay(at) === today)) continue;
    run(db, "INSERT OR IGNORE INTO welfare_sent (user_id, day, news, at) VALUES (?,?,?,?)", me.id, today, next.id, now);
    sent.set(next.id, now);
  }
  const got = [...mine, ...jobs].filter((b) => sent.has(b.id)).map((b) => ({ ...b, title: isJob(b.id) ? b.title : shortTitle(b.id, b.title), at: sent.get(b.id)! }));
  return [...base, ...got].sort((x, y) => x.at - y.at);
}
