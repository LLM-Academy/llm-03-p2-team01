"use strict";
// ===== 기본 도구 =====
const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const list = a => a.join(", ");
const eul = w => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? "을" : "를"); // 받침에 맞는 조사
const nap = ms => new Promise(r => setTimeout(r, ms));
const hide = t => t.replace(/01\d[-. ]?\d{3,4}[-. ]?\d{4}/g, "(전화번호 가림)").replace(/\d{6}[- ]?[1-4]\d{6}/g, "(주민번호 가림)").replace(/\d+\s*동\s*\d+\s*호|\d+(-\d+)?\s*번지/g, "(주소 가림)");

// 취미: [이름, 찾을 낱말, 이야깃거리]
const HB = {
  walk: ["산책", /산책|걷기|걷는|걸어/, "개금동에서 걷기 좋은 길을 하나 알려 주신다면 어디예요?"],
  song: ["노래", /노래|트로트|가요/, "노래 한 곡 부른다면 무슨 노래를 부르시겠어요?"],
  cook: ["요리", /요리|음식|반찬|김치|된장/, "제일 자신 있는 반찬이 뭐예요?"],
  market: ["시장 구경", /시장|장보/, "개금골목시장에 가면 꼭 사 오시는 게 뭐예요?"],
  game: ["화투·장기", /화투|고스톱|장기|바둑|오목/, "화투나 장기는 누구한테 처음 배우셨어요?"],
  plant: ["화초·텃밭", /화초|텃밭|꽃을|꽃이|꽃도|식물/, "집에서 키워 본 것 중에 뭐가 제일 잘 자랐어요?"],
  tv: ["TV·드라마", /드라마|텔레비전|티브이|티비|TV|야구/i, "요즘 재미있게 보시는 방송이 뭐예요?"],
  hike: ["등산", /등산|산에|산을/, "백양산이나 엄광산에 올라가 보신 적 있으세요?"],
  trip: ["여행", /여행|나들이|놀러/, "다시 가 보고 싶은 곳이 어디예요?"],
  dance: ["춤·체조", /춤|체조|댄스|요가|운동/, "젊을 때 춤추러 다녀 보신 적 있으세요?"],
  knit: ["뜨개질", /뜨개|바느질|자수/, "직접 만들어 본 것 중에 제일 아끼는 게 뭐예요?"],
  tea: ["차·옛날이야기", /커피|다방|차 한|차를|녹차|옛날|옛이야기|추억/, "옛날에 자주 가던 다방이 있으셨어요?"],
};
const TM = { am: ["오전", /오전|아침/], pm: ["오후", /오후|점심|낮에|낮이|저녁/] };
const COMMON = ["어릴 때 살던 동네는 어떤 곳이었어요?", "별명은 왜 그렇게 지으셨어요?", "서면은 옛날에 어떤 동네였어요?", "어린이대공원에 처음 가 본 게 언제예요?", "부전시장에서 제일 좋아하는 가게는 어디예요?",
  "어릴 때 제일 좋아한 간식은 뭐였어요?", "명절에 꼭 해 먹던 음식이 있어요?", "처음 했던 일은 어떤 일이었어요?", "요즘 제일 기분 좋았던 일이 뭐예요?", "옆에 앉은 분의 좋은 점 하나를 말해 주세요."];
// 사는 동네: 번지나 몇 동인지는 묻지 않는다. 전화 숫자판에 맞춰 아홉 곳으로 묶었다
const AREA = ["개금", "가야", "당감", "부암", "범천", "전포", "부전", "양정", "연지·초읍"];
// 만난 뒤 권하는 것: [이름, 어울리는 취미]
const DO = { walk: ["동네 산책", ["walk", "hike", "plant"]], market: ["시장 구경", ["market", "cook"]], tea: ["차 한잔", ["tea", "tv", "knit", "trip"]], play: ["화투·장기 한 판", ["game"]], song: ["노래 한 곡씩", ["song", "dance"]] };
// 가상 인물. back: 상대도 만나고 싶어 하는지
const P = [
  ["들국화", "F", "friend", "A", ["walk", "market", "cook"], ["am", "pm"], "시장 구경하고 반찬 나누는 걸 좋아합니다.", "개금", "들판", 1],
  ["소나무", "M", "love", "A", ["hike", "game", "walk"], ["am"], "아침 산에 다녀와서 장기 두는 게 낙입니다.", "가야", "산", 1],
  ["동백", "F", "love", "M", ["song", "dance", "trip"], ["pm"], "노래만 나오면 어깨가 들썩입니다.", "개금", "벚꽃", 1],
  ["갈매기", "M", "friend", "A", ["tv", "market", "song"], ["pm"], "야구 이야기라면 밤새 할 수 있습니다.", "부전", "바다", 0],
  ["수선화", "F", "friend", "F", ["plant", "cook", "tv"], ["am"], "베란다에서 화초를 많이 키웁니다.", "당감", "들판", 1],
  ["바위", "M", "love", "F", ["walk", "song", "trip"], ["pm"], "말수는 적어도 잘 들어 드립니다.", "범천", "등대", 1],
  ["보름달", "F", "friend", "A", ["song", "walk", "plant"], ["pm"], "오후에 천천히 걷는 걸 좋아합니다.", "개금", "달밤", 1],
  ["파도", "M", "friend", "A", ["game", "tv", "hike"], ["am", "pm"], "바둑 친구를 찾고 있습니다.", "양정", "바다", 1],
  ["호박죽", "F", "friend", "A", ["cook", "plant", "tea"], ["am", "pm"], "텃밭 호박으로 죽을 자주 끓여요. 나눠 먹어요.", "가야", "기차", 1],
  ["실타래", "F", "friend", "A", ["knit", "tea", "tv"], ["am", "pm"], "뜨개질하면서 옛날이야기 하는 걸 좋아해요.", "개금", "다방", 1],
  ["장돌이", "M", "friend", "A", ["market", "cook", "trip"], ["am"], "시장 구경이라면 언제든 따라나서요.", "전포", "기차", 0],
  ["국수", "F", "friend", "A", ["cook", "market", "dance"], ["am", "pm"], "국수 삶는 건 자신 있어요. 같이 먹어요.", "연지·초읍", "등대", 1],
].map(([n, sex, want, who, h, t, intro, area, pic, back]) => ({ n, sex, want, who, h, t, intro, area, pic, back }));
const person = n => P.find(p => p.n == n);
const PLACES = ["주민센터", "노인회관(경로당·복지관)", "경찰서·지구대"];
const CHECKS = ["네 분 본인 확인", "전화 인사 마침", "한 분씩 만날 뜻 확인", "중간 장소 협의", "담당자 동행"];

// ===== 저장: 이 기기에만. 이웃에게 남긴 한마디 말고는 말씀하신 원문을 저장하지 않는다 =====
const KEY = "nikang3";
const EMPTY = {
  ready: false, voice: true, slow: false, ai: false, big: false, nick: "", nickOk: false, area: "", pic: "", word: null, sex: "", want: "", who: "", h: [], t: [], intro: "", qs: [], cardOk: false,
  cand: null, picks: [], nos: [], group: [], talked: false, meet: false, place: "", checks: [], confirmed: false, aft: null, plan: "", meets: 0, hold: false, share: {}, club: {}, wk8: {}, alerts: [],
};
let S = structuredClone(EMPTY), raw = "", tab = "home", view = "";
try { ["nikang1", "nikang2"].forEach(k => localStorage.removeItem(k)); S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* 저장 내용이 깨졌으면 새로 시작 */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 저장 공간이 없어도 계속 쓴다 */ } };

// ===== 말 알아듣기 =====
const NO = /못|안 |않|싫|별로|힘들|없/;
const clauses = t => t.split(/[.,!?\n]+|(?<=고)\s+|(?<=는데)\s+|(?<=지만)\s+|(?<=[요다])\s+/);
const has = (re, t) => clauses(t).some(c => re.test(c) && !NO.test(c));
const words = t => ({ h: Object.keys(HB).filter(k => has(HB[k][1], t)), t: /언제든|아무 ?때|둘 ?다/.test(t) ? ["am", "pm"] : Object.keys(TM).filter(k => has(TM[k][1], t)) });
const sq = t => t.replace(/\s/g, "");
const ORD = [/첫|1번|일번|하나/, /두번|2번|둘/, /세번|3번|셋/, /네번|4번|넷/, /다섯|5번/];
const oneOf = (a, t) => { const x = sq(t); return a.find(o => x.includes(sq(o))) ?? a[ORD.findIndex(r => r.test(x))]; };
const yn = t => /아니|아뇨|싫|안 |안만|별로|못|됐어|괜찮아|고칠/.test(t) ? "n" : /네|예|응|어 |그래|좋|맞|만나|볼래|할래/.test(t + " ") ? "y" : undefined;
function nickOf(t) {
  const n = t.replace(/[\s.,!?~]/g, "").replace(/^(아니요?|아냐)/, "").replace(/^(저는|나는|(내|제)?(별명|이름)(은|이)?)/, "").replace(/(이?라고|으?로)(불|해|부|할).*$/, "").replace(/(이?라고요?|입니다|이에요|예요|에요|이야|이요)$/, "");
  return n && n.length <= 8 && !/\d{3}|모르|글쎄|몰라/.test(n) ? n : undefined;
}
const moodOf = t => /별로|싫|안 ?좋|나빴|나쁘/.test(t) || has(/불편|무서|돈|통장|빌려/, t) ? "bad" : /좋|즐거|재미|재밌|반가|웃/.test(t) ? "good" : /보통|그냥|그저|괜찮/.test(t) || t.length > 8 ? "ok" : undefined;
const pairs = a => a.map(x => [x, x]);

// ===== 추천: 서로 원하는 상대이고 시간이 맞는 분 중, 같은 취미가 많은 순서 =====
function match() {
  return P.filter(p => p.n != S.nick && (S.who == "A" || S.who == p.sex) && (p.who == "A" || p.who == S.sex) && p.t.some(k => S.t.includes(k)))
    .map(p => ({ p, s: p.h.filter(k => S.h.includes(k)).length * 2 + (S.want == "love" && p.want == "love" ? 1 : 0) + (p.area == S.area ? 1 : 0) }))
    .sort((a, b) => b.s - a.s).map(x => x.p.n);
}
function why(p) {
  const h = p.h.filter(k => S.h.includes(k)).map(k => HB[k][0]), t = p.t.filter(k => S.t.includes(k)).map(k => TM[k][0]);
  return (h.length ? `두 분 다 ${eul(list(h))} 좋아하고 ` : "새로운 취미를 나눌 수 있고 ") + `${list(t)}가 편하세요.` + (p.area == S.area ? " 사는 동네도 가까워요." : "");
}
function makeGroup() {
  const m = match(), rest = P.filter(p => p.n != S.nick && !m.includes(p.n) && p.t.some(k => S.t.includes(k))).map(p => p.n);
  const others = [...m, ...rest].filter(n => !S.picks.includes(n));
  S.group = [...S.picks.filter(n => person(n).back), ...others.filter(n => !S.nos.includes(n)), ...others.filter(n => S.nos.includes(n))].slice(0, 3);
}
function leaveGroup() { S.nos = [...new Set([...S.nos, ...S.group])]; Object.assign(S, { cand: null, picks: [], group: [], talked: false, meet: false, place: "", checks: [], confirmed: false, aft: null, plan: "", meets: 0, share: {}, club: {}, wk8: {} }); }
const members = () => [S.nick, ...S.group];
const topics = () => [...S.qs, ...S.h.filter(k => S.group.some(n => person(n).h.includes(k))).map(k => HB[k][2]), ...COMMON];
const when = () => { const k = Object.keys(TM).find(k => S.t.includes(k) && S.group.every(n => person(n).t.includes(k))); return k ? TM[k][0] : "시간은 담당자와 상의"; };
const clubDone = () => !!(S.club.name && S.club.day && S.club.lead);

// 만난 뒤: 소감에 나온 것, 모두의 취미, 나머지 순서로 다음에 할 일을 권한다
async function suggest() {
  const a = S.aft, all = [...S.h, ...S.group.flatMap(n => person(n).h)], cnt = k => all.filter(h => DO[k][1].includes(h)).length;
  const said = Object.keys(DO).filter(k => DO[k][1].some(h => a.h.includes(h)));
  a.list = [...new Set([...said, ...Object.keys(DO).sort((x, y) => cnt(y) - cnt(x))])];
  a.why = said.length ? "말씀을 듣고 골랐어요" : "함께하는 분들의 취미로 골랐어요";
  if (!S.ai || !raw) return;
  const j = await post("/api/next", { text: raw, hobbies: [...new Set(all)].map(k => HB[k][0]) });
  if (DO[j?.activity]) { a.list = [...new Set([j.activity, ...a.list])]; a.why = hide(j.reason); S.qs = [hide(j.question), ...S.qs].slice(0, 6); }
}
async function post(url, body) {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), j = await r.json();
    if (!r.ok) throw Error(j.error);
    return j;
  } catch (e) { toast((/[가-힣]/.test(e.message) ? e.message : "AI에 연결하지 못했습니다.") + " 기본 방식으로 했어요."); }
}

// ===== 소개 카드 =====
const plainIntro = () => `안녕하세요, ${S.nick}입니다. 좋아하는 것은 ${list(S.h.map(k => HB[k][0]))}입니다. ${S.t.map(k => TM[k][0]).join("이나 ")}에 만나면 좋겠어요. 반갑습니다.`;
async function makeIntro() {
  S.intro = plainIntro(); S.qs = [];
  if (!S.ai) return;
  const text = (raw || `${list(S.h.map(k => HB[k][0]))} 좋아해요. ${list(S.t.map(k => TM[k][0]))}가 편해요.`) + (S.word ? ` ${S.word}` : "");
  const j = await post("/api/card", { nick: S.nick, text });
  if (j) { S.intro = hide(j.intro); S.qs = j.questions; }
}

// ===== 질문: 아직 비어 있는 것을 하나씩 =====
const likeOpts = () => Object.keys(HB).map(k => [HB[k][0], k]);
const QS = {
  intro() {
    const names = ["매화", "등대", "해바라기", "참새", "구름"];
    if (!S.nick) return { n: 1, title: "뭐라고\n불러 드릴까요?", say: `뭐라고 불러 드릴까요? 별명을 말씀해 주세요. ${list(names)} 중에 고르셔도 됩니다.`, hint: "진짜 이름은 쓰지 않아요. 원하는 별명을 말씀하셔도 됩니다", opts: pairs(names), parse: t => names.find(n => t.includes(n)) ?? nickOf(t), set: v => { S.nick = v; S.nickOk = names.includes(v); if (S.nickOk) F.pre = `${v}님, 반갑습니다. `; } };
    if (!S.nickOk) return { n: 1, title: `${S.nick}님,\n맞으세요?`, opts: [["네, 맞아요", "y"], ["다시 말할래요", "n"]], parse: yn, set: v => { if (v == "y") { S.nickOk = true; F.pre = "반갑습니다. "; } else S.nick = ""; } };
    if (!S.sex) return { n: 2, title: "할머니세요,\n할아버지세요?", opts: [["할머니", "F"], ["할아버지", "M"]], parse: t => /할머니|여자/.test(t) ? "F" : /할아버지|남자/.test(t) ? "M" : undefined, set: v => { S.sex = v; } };
    if (!S.area) return { n: 3, title: "어느 동네에\n사세요?", say: "어느 동네에 사세요? 개금, 가야, 범천처럼 동네 이름만 말씀해 주세요. 자세한 주소는 말하지 않으셔도 됩니다.", hint: "두 집 사이에서 만날 곳을 찾을 때 써요. 주소는 묻지 않아요", opts: pairs(AREA), parse: t => /연지|초읍/.test(t) ? AREA[8] : AREA.find(a => t.includes(a)), set: v => { S.area = v; } };
    if (!S.want) return { n: 4, title: "어떤 만남을\n원하세요?", say: "편한 친구를 만나고 싶으세요, 아니면 짝꿍도 좋으세요?", opts: [["편한 친구", "friend"], ["짝꿍도 좋아요", "love"]], parse: t => has(/짝|애인/, t) ? "love" : /친구|짝|편한/.test(t) ? "friend" : undefined, set: v => { S.want = v; } };
    if (!S.who) return { n: 5, title: "누구와 만나고\n싶으세요?", say: "누구와 만나고 싶으세요? 누구나, 할머니, 할아버지 중에 골라 주세요.", opts: [["누구나", "A"], ["할머니", "F"], ["할아버지", "M"]], parse: t => { const f = /할머니|여자/.test(t), m = /할아버지|남자/.test(t); return /누구|아무|상관|다 좋|둘 다/.test(t) || f && m ? "A" : f ? "F" : m ? "M" : undefined; }, set: v => { S.who = v; } };
    if (!S.h.length) return { n: 6, title: "무엇을\n좋아하세요?", say: "좋아하시는 것과 편한 시간을 편하게 말씀해 주세요. 이름이나 전화번호는 말하지 않으셔도 됩니다.", hint: "여러 개 골라도 됩니다", long: true, multi: true, opts: likeOpts(), parse: t => { const w = words(t); return w.h.length ? { ...w, raw: t } : undefined; }, set: v => { S.h = v.h ?? v; S.t = v.t ?? []; raw = v.raw ? hide(v.raw) : ""; } };
    if (!S.t.length) return { n: 7, title: "언제가\n편하세요?", say: "오전이 편하세요, 오후가 편하세요?", opts: [["오전", ["am"]], ["오후", ["pm"]], ["둘 다 좋아요", ["am", "pm"]]], parse: t => { const w = words(t); return w.t.length ? w.t : undefined; }, set: v => { S.t = v; if (raw) raw += ` ${list(v.map(k => TM[k][0]))}가 편해요.`; } };
    if (!S.pic) { if (F.call) S.pic = "바다"; else return { n: 8, title: "마음에 드는\n그림을 골라 주세요", say: `얼굴 사진 대신 풍경 그림을 씁니다. ${list(Object.keys(FL))}이 있어요. 어떤 그림이 좋으세요?`, hint: "얼굴 사진 대신 이 그림이 나와요", pics: true, opts: pairs(Object.keys(FL)), parse: t => Object.keys(FL).find(k => t.includes(k)) ?? (/산/.test(t) ? "산" : undefined), set: v => { S.pic = v; } }; }
    if (S.word === null) return { n: 9, title: "이웃에게\n한 말씀 해 주세요", say: "이웃에게 한 말씀 해 주세요. 좋아하는 노래나 잘하는 음식 이야기도 좋아요. 없으면 없어요, 라고 하셔도 됩니다.", hint: "이 말은 소개 카드에 그대로 적혀요", long: true, opts: [["없어요", ""]], parse: t => /^\s*(없|됐|괜찮|아니)/.test(t) ? "" : hide(t.trim()).slice(0, 60) || undefined, set: v => { S.word = v; } };
    if (!S.intro) return { auto: makeIntro };
    if (!S.cardOk) return { n: 10, title: "이렇게\n소개할까요?", say: `소개 카드를 읽어 드릴게요. ${S.intro}${S.word ? ` ${S.word}.` : ""} 이대로 좋으세요?`, card: true, opts: [["네, 좋아요", "y"], ["고칠래요", "n"]], parse: yn, set: v => { if (v == "y") S.cardOk = true; else Object.assign(S, { h: [], t: [], intro: "", word: null, pic: "" }); } };
    return null;
  },
  friends() {
    if (!S.cand) { const m = match(), f = m.filter(n => !S.nos.includes(n)); S.cand = (f.length ? f : m).slice(0, 5); S.nos = S.nos.filter(n => !S.cand.includes(n)); }
    if (S.picks.length > 2) return null;
    const i = S.cand.findIndex(n => !S.picks.includes(n) && !S.nos.includes(n));
    if (i < 0) return null;
    const p = person(S.cand[i]);
    return { n: i + 1, of: S.cand.length, title: `${p.n}님과\n만나 보시겠어요?`, say: `${i ? "다음은" : "맞는 분을 찾았어요."} ${p.n}님, ${p.sex == "F" ? "할머니" : "할아버지"}입니다. ${p.intro} ${why(p)} 만나 보시겠어요?`, person: p, opts: [["네, 좋아요", "y"], ["다음 분 볼게요", "n"]], parse: t => /다음/.test(t) ? "n" : yn(t), set: v => { (v == "y" ? S.picks : S.nos).push(p.n); if (v == "y" && p.back) { F.pre = `${p.n}님도 만나고 싶어 하세요. `; matched(p); } } };
  },
  place() {
    if (!S.meet) return { n: 1, of: 2, title: "이분들을\n만나고 싶으세요?", say: "전화 인사는 어떠셨어요? 이분들을 만나고 싶으세요? 아니라고 하셔도 괜찮습니다. 상대에게 알리지 않습니다.", hint: "아니라고 하셔도 상대에게 알리지 않아요", opts: [["네, 만나고 싶어요", "y"], ["아니요", "n"]], parse: yn, set: v => { if (v == "y") { S.meet = true; return; } leaveGroup(); F.stop = "괜찮습니다. 다른 분을 소개해 드릴게요."; } };
    if (!S.place) return { n: 2, of: 2, title: "첫 만남은\n어디가 좋으세요?", say: "첫 만남은 낮에, 담당자와 함께, 서로의 집 사이 공공장소에서 합니다. 주민센터, 노인회관, 경찰서 중에 어디가 좋으세요?", hint: "낮에, 담당자와 함께, 두 집 사이에서 만나요", opts: pairs(PLACES), parse: t => { const i = [/주민|동사무소/, /노인|경로당|복지/, /경찰|파출|지구대/].findIndex(r => has(r, t)); return i < 0 ? oneOf(PLACES, t) : PLACES[i]; }, set: v => { S.place = v; } };
    return null;
  },
  club() {
    const c = { name: ["모임 이름을\n정해 볼까요?", ["개금 네 친구", "니캉내캉", "웃음꽃"]], day: ["무슨 요일에\n만날까요?", ["월요일", "화요일", "수요일", "목요일", "금요일"]], lead: ["연락은 어느 분이\n맡으실까요?", members()] };
    const ks = Object.keys(c), k = ks.find(k => !S.club[k]);
    if (!k) return null;
    const [title, a] = c[k];
    return { n: ks.indexOf(k) + 1, of: 3, title, say: `${title.replace("\n", " ")} ${list(a)} 중에 골라 주세요.`, hint: k == "lead" ? "맡아 주실지 담당자가 먼저 여쭤봐요" : "", opts: pairs(a), parse: t => k == "lead" && /^(제가|저|내가|나)/.test(t.trim()) ? S.nick : oneOf(a, t), set: v => { S.club[k] = v; } };
  },
  // 만나고 온 뒤: 소감을 듣고 다음에 할 일을 권한다. 소감 원문은 저장하지 않는다
  after() {
    const a = S.aft;
    if (!a) return { n: 1, of: 2, feel: true, title: "오늘 만남은\n어떠셨어요?", say: "오늘 만남은 어떠셨어요? 재미있었던 일이나 불편했던 일을 편하게 말씀해 주세요.", hint: "불편했던 일은 담당자에게만 전해요", long: true, opts: [["즐거웠어요", { mood: "good" }], ["보통이에요", { mood: "ok" }], ["불편했어요", { mood: "bad" }]], parse: t => { const mood = moodOf(t); return mood && { mood, h: words(t).h, raw: t }; }, set: v => {
      if (v.mood == "bad") { S.hold = true; alertStaff("만남이 불편했다고 함"); F.stop = "말씀해 주셔서 고맙습니다. 담당자가 따로 전화드릴게요. 상대에게는 알리지 않습니다."; return; }
      S.aft = { mood: v.mood, h: v.h ?? [], no: [] }; raw = v.raw ? hide(v.raw) : ""; F.pre = v.mood == "good" ? "즐거우셨다니 다행이에요. " : "말씀 고맙습니다. ";
    } };
    if (!a.list) return { auto: suggest };
    const k = a.list.find(k => !a.no.includes(k)) ?? a.list[0], x = DO[k][0];
    return { n: 2, of: 2, title: `다음에는\n${x}, 어떠세요?`, say: `다음에는 ${x}, 어떠세요?`, hint: a.why, opts: [["네, 좋아요", "y"], ["다른 거 볼래요", "n"]], parse: t => /다른|다음/.test(t) ? "n" : yn(t), set: v => { if (v == "n") { a.no = a.no.length > 3 ? [] : [...a.no, k]; return; } S.plan = x; S.meets++; S.aft = null; F.stop = `다음에는 ${x}, 하기로 해요.`; } };
  },
  share() {
    const i = S.group.findIndex(n => !S.share[n]), n = S.group[i];
    return n ? { n: i + 1, of: 3, title: `${n}님과\n연락처를 나눌까요?`, say: `${n}님과 연락처를 나누고 싶으세요?`, hint: "두 분 다 원할 때만 담당자가 전해요. 상대에게는 알리지 않아요", opts: [["네, 나눌래요", "y"], ["아니요", "n"]], parse: yn, set: v => { S.share[n] = v; } } : null;
  },
  wk8() {
    return S.wk8[S.nick] ? null : { n: 1, of: 1, title: "지금도\n만나고 계세요?", say: "여기서 만난 분들과 지금도 한 달에 두 번 이상 만나고 계세요?", opts: [["네, 만나요", "y"], ["지금은 안 만나요", "n"]], parse: yn, set: v => { S.wk8[S.nick] = v; } };
  },
};

// ===== 음성 =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let tok = 0, rec = null, utt = null, noMic = !SR;
function say(t) {
  return new Promise(ok => {
    const Y = window.speechSynthesis; if (!Y) return ok();
    Y.cancel();
    const u = utt = new SpeechSynthesisUtterance(t); u.lang = "ko-KR"; u.rate = S.slow ? .7 : .9;
    const v = Y.getVoices().find(v => v.lang.replace("_", "-").startsWith("ko")); if (v) u.voice = v;
    const h = setTimeout(ok, 4000 + t.length * 380);
    u.onend = u.onerror = () => { clearTimeout(h); ok(); };
    Y.speak(u);
  });
}
// 짧은 답은 한 마디, 긴 답은 2.5초 조용해질 때까지 듣는다
function hear(long) {
  return new Promise(ok => {
    const r = rec = new SR(); let out = [], er = "", h = 0;
    r.lang = "ko-KR"; r.maxAlternatives = 3; r.continuous = r.interimResults = !!long;
    const arm = ms => { clearTimeout(h); h = setTimeout(() => { try { r.stop(); } catch { /* 이미 멈춤 */ } }, ms); };
    r.onresult = e => { if (long) { out = [[...e.results].map(x => x[0].transcript.trim()).join(". ")]; heard(out[0]); arm(2500); } else out = [...e.results[0]].map(x => x.transcript); };
    r.onerror = e => { er = e.error; };
    r.onend = () => { clearTimeout(h); if (rec == r) rec = null; ok({ out, er }); };
    arm(12000);
    try { r.start(); } catch { ok({ out, er: "start" }); }
  });
}
function quiet() { tok++; window.speechSynthesis?.cancel(); try { rec?.abort(); } catch { /* 이미 멈춤 */ } }

// ===== 질문 흐름: 눌러도 되고 말해도 된다 =====
let F = null, undo = [];
function startFlow(name, call = false, pre = "") { undo = []; F = { name, call, pre, miss: 0, sel: [], t0: Date.now() }; open(call ? "call" : "flow"); if (call) $("log").textContent = ""; ask(); }
const heard = t => { const e = $(F?.call ? "cheard" : "fheard"); if (e) e.textContent = t ? `“${hide(t)}”` : ""; };
function status(s, txt) { const b = F.call ? $("cstat") : $("orb"); if (!F.call) b.className = "orb " + s; (F.call ? b : $("ostat")).textContent = txt; }
const line = (c, t) => { const p = document.createElement("p"); p.className = c; p.textContent = t; $("log").append(p); $("log").scrollTop = 1e6; };

async function ask() {
  quiet(); const my = tok, live = () => my == tok && F;
  if (F.stop) return finish(F.stop);
  let q = QS[F.name]();
  while (q?.auto) { status("wait", "카드를 쓰고 있어요"); await q.auto(); save(); if (!live()) return; q = QS[F.name](); }
  if (!q) return finish();
  F.q = q; F.sel = []; q.say ??= q.title.replace("\n", " ");
  if (!F.call) drawQ(q);
  save();
  if (!S.voice && !F.call) return status("off", "눌러서 말하기");
  while (live()) {
    const useKeys = F.call && (noMic || F.miss), opts = q.opts.slice(0, 9);
    if (!F.call && !noMic && F.miss == 2 && q.opts.length > 2 && !q.feel) { const v = await oneByOne(q, live); if (!live()) return; if (v !== undefined) return answer(v); F.miss = 3; }
    const text = (F.miss ? (F.mute ? "천천히 말씀하셔도 돼요. " : "잘 못 들었습니다. ") : F.pre) + q.say + (useKeys ? ` ${opts.map((o, i) => `${i + 1}번 ${o[0]}`).join(", ")}. 번호를 눌러 주세요.` : "");
    F.pre = "";
    if (F.call) { line("q", text); $("chint").textContent = opts.map((o, i) => `${i + 1} ${o[0]}`).join(" · "); }
    status("speak", "말씀드리고 있어요"); if (F.miss < 3) await say(text); if (!live()) return;
    if (noMic || F.miss >= 3) { F.miss = 0; return status("off", F.call ? "번호를 눌러 주세요" : noMic ? "골라서 눌러 주세요" : "눌러서 다시 말하기"); }
    status("listen", "듣고 있어요"); const { out, er } = await hear(q.long); if (!live()) return;
    if (/not-allowed|audio-capture|network/.test(er)) { noMic = true; if (F.call) continue; toast(er == "network" ? "인터넷이 불안해 말을 듣지 못해요. 눌러서 골라 주세요." : "마이크를 쓸 수 없어요. 눌러서 골라 주세요."); return status("off", "골라서 눌러 주세요"); }
    const first = out[0] || "", short = first.length <= 15; heard(first); if (F.call && first) line("a", hide(first));
    if (short && !q.feel && /불편|도와|도움|살려/.test(first)) return F.call ? key("0") : help();
    if (short && /^\s*그만/.test(first)) return F.call ? hang() : status("off", "눌러서 말하기");
    if (short && /^\s*(다시|뭐라고|한 ?번 더)/.test(first)) { F.miss = 0; continue; }
    if (short && /천천히|빨라|빠르/.test(first)) { S.slow = true; save(); F.miss = 0; F.pre = "네, 천천히 말씀드릴게요. "; continue; }
    F.mute = !out.length;
    let v; for (const o of out) { v = q.parse(o.replace(/\S+\s*말고/g, "")); if (v !== undefined) break; }
    if (v === undefined) { F.miss++; continue; }
    await nap(450); if (!live()) return;
    return answer(v);
  }
}
// 두 번 못 알아들으면 하나씩 읽어 드리고 네, 아니요로만 답하게 한다
async function oneByOne(q, live) {
  const got = [], btn = [...$("fbody").querySelectorAll("[data-o]")]; let blank = 0;
  for (let i = 0; i < q.opts.length; i++) {
    btn.forEach((b, j) => b.classList.toggle("now", i == j)); btn[i]?.scrollIntoView({ block: "center" });
    status("speak", "하나씩 여쭤볼게요"); await say((i ? "" : "제가 하나씩 여쭤볼게요. 네, 아니요로만 답해 주세요. ") + `${q.opts[i][0]}, ${q.multi ? "좋아하세요?" : "맞으세요?"}`); if (!live()) return;
    status("listen", "네, 아니요로 답해 주세요"); const { out, er } = await hear(); if (!live()) return;
    if (er && er != "no-speech") break;
    const t = out[0] || ""; heard(t); blank = t ? 0 : blank + 1;
    if (blank > 1 || /그만|끝/.test(t)) break;
    if (yn(t) == "y") { if (!q.multi) return q.opts[i][1]; got.push(q.opts[i][1]); if (got.length > 2) break; }
  }
  btn.forEach(b => b.classList.remove("now"));
  return got.length ? got : undefined;
}
async function answer(v) { if (!F) return; quiet(); undo.push(JSON.stringify(S)); F.miss = 0; await F.q.set(v); heard(""); save(); ask(); }
function finish(msg) {
  const { name, call } = F; let go = "", t = msg || "";
  if (!msg) {
    if (name == "intro") { go = "friends"; t = "소개 카드를 만들었어요."; }
    if (name == "friends") { makeGroup(); go = "greet"; t = "함께할 분들을 찾았어요."; }
    if (name == "place") t = "담당자가 확인한 뒤 전화로 알려 드릴게요.";
    if (name == "club") t = "우리 모임이 생겼어요.";
    if (name == "share") t = "담당자에게 전했어요. 두 분 다 원하시면 알려 드릴게요.";
    if (name == "wk8") t = S.wk8[S.nick] == "y" ? "계속 만나고 계시다니 반갑습니다." : "알려 주셔서 고맙습니다. 담당자가 다시 전화드릴게요.";
  }
  save();
  if (call && go == "friends") { F = { ...F, name: go, pre: t + " " }; return ask(); }
  if (call && go == "greet") return greetInCall();
  if (call) { const bye = t + " 고맙습니다. 안녕히 계세요."; line("q", bye); $("chint").textContent = ""; status("", "통화를 마칩니다"); const my = tok; say(bye).then(() => nap(700)).then(() => { if (my == tok) hang(); }); return; }
  F = null; closeView(name == "intro" ? "home" : ["club", "after", "share", "wk8"].includes(name) || name == "place" && S.place ? "club" : "friends"); toast(t);
}
function drawQ(q) {
  const of = q.of || 10;
  $("fbar").style.width = `${q.n / of * 100}%`; $("fnum").textContent = `${q.n} / ${of}`;
  $("fbody").innerHTML = `<h1 tabindex="-1">${esc(q.title).replace("\n", "<br>")}</h1>${q.hint ? `<p class="sub">${esc(q.hint)}</p>` : ""}${q.card ? cardHtml() : ""}${q.person ? personHtml(q.person) : ""}
    <div class="opts ${q.opts.length > 5 ? "two" : ""} ${q.pics ? "pics" : ""} ${q.person || q.card ? "two stick" : ""}">${q.opts.map((o, i) => `<button data-o="${i}" ${q.multi ? 'aria-pressed="false"' : ""}>${q.pics ? art(o[1]) : ""}${esc(o[0])}</button>`).join("")}</div>${q.multi ? '<button class="cta" id="fdone" disabled>다 골랐어요</button>' : ""}`;
  $("fbody").scrollTop = 0; $("fbody").querySelector("h1").focus({ preventScroll: true });
  if (q.person) swipe($("fbody").querySelector(".card"));
}
$("fbody").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !F) return;
  if (b.id == "fdone") return answer(F.sel);
  const v = F.q.opts[b.dataset.o][1];
  if (!F.q.multi) return answer(v);
  quiet(); status("off", "눌러서 말하기");
  F.sel = F.sel.includes(v) ? F.sel.filter(x => x != v) : [...F.sel, v];
  b.setAttribute("aria-pressed", F.sel.includes(v)); $("fdone").disabled = !F.sel.length;
});
// 카드를 오른쪽으로 밀면 네, 왼쪽으로 밀면 다음 분
function swipe(c) {
  let x0 = null, dx = 0; c.classList.add("swipe");
  c.onpointerdown = e => { x0 = e.clientX; dx = 0; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (x0 === null) return; dx = e.clientX - x0; c.style.transform = `translateX(${dx}px) rotate(${dx / 24}deg)`; c.dataset.s = dx > 40 ? "y" : dx < -40 ? "n" : ""; };
  c.onpointerup = c.onpointercancel = e => { if (x0 === null) return; x0 = null; if (e.type == "pointerup" && Math.abs(dx) > 90) answer(dx > 0 ? "y" : "n"); else { c.style.transform = ""; c.dataset.s = ""; } };
}
let mt = 0;
function matched(p) { if (F.call) return; $("mpair").innerHTML = avatar(S.nick) + avatar(p.n); $("mname").textContent = `${p.n}님도 만나고 싶어 하세요`; $("match").hidden = false; clearTimeout(mt); mt = setTimeout(() => { $("match").hidden = true; }, 2600); }
$("match").onclick = () => { $("match").hidden = true; };
$("orb").onclick = () => { if (/speak|listen/.test($("orb").className)) { quiet(); status("off", "눌러서 말하기"); } else if (!$("orb").classList.contains("wait")) { S.voice = true; noMic = !SR; ask(); } };
$("fback").onclick = () => { if (undo.length) { quiet(); const keep = { voice: S.voice, slow: S.slow, big: S.big, ai: S.ai, alerts: S.alerts }; S = { ...JSON.parse(undo.pop()), ...keep }; ask(); } else history.back(); };

// ===== 전화로 참여: 같은 질문을 통화로 =====
let AC;
function tone(a, b, ms, at = 0) { try { AC ??= new AudioContext(); for (const f of [a, b]) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.value = .05; o.connect(g).connect(AC.destination); o.start(AC.currentTime + at); o.stop(AC.currentTime + at + ms / 1000); } } catch { /* 소리가 없어도 된다 */ } }
let onAccept = null, ringing = 0;
function ring(name, sub, fn) { onAccept = fn; $("rname").textContent = name; $("rsub").textContent = sub; open("ring"); const r = () => { tone(440, 480, 900); }; r(); clearInterval(ringing); ringing = setInterval(r, 2500); }
$("ryes").onclick = () => { clearInterval(ringing); onAccept(); };
$("rno").onclick = () => history.back();
function guideCall() {
  const s = stage(), name = S.hold ? "" : { 0: "intro", 1: "friends", 2: "greet", 2.5: "place", 4: "after", 4.5: "club", 5: "after" }[s];
  if (!name) return toast(S.hold ? "담당자가 먼저 전화드릴게요." : "담당자가 확인하고 있어요. 조금만 기다려 주세요.");
  ring("니캉내캉 안내", "자동 안내 전화", () => {
    if (name == "greet") { F = { name: "place", call: true, pre: "", miss: 0, t0: Date.now() }; open("call"); $("log").textContent = ""; return greetInCall(); }
    startFlow(name, true, "안녕하세요, 개금3동 니캉내캉 자동 안내 전화입니다. 저희는 돈이나 계좌번호를 묻지 않습니다. 불편하시면 언제든 0번을 눌러 주세요. ");
  });
}
const careCall = () => { S.wk8 = {}; ring("니캉내캉 안내", "8주 차 안부 전화", () => startFlow("wk8", true, "안녕하세요, 니캉내캉 안부 전화입니다. ")); };
async function greetInCall() {
  quiet(); const t = `${list(S.group)}님과 함께합니다. 바로 만나지 않고 전화로 먼저 인사합니다. 이런 이야기는 어떠세요? ${topics()[0]} 이야기가 끝나면 우물 정자를 눌러 주세요.`;
  F.greet = true; F.q = null; line("w", "번호를 숨긴 전화 인사"); line("q", t); $("chint").textContent = "# 이야기 마치기"; status("", "연결됨 · 지금은 듣지 않습니다"); await say(t);
}
$("keys").innerHTML = "123456789*0#".split("").map(d => `<button data-d="${d}" aria-label="${{ "*": "별표, 다시 듣기", 0: "0번, 담당자 부르기", "#": "우물 정자, 이야기 마치기" }[d] || d + "번"}">${d}<small>${{ "*": "다시", 0: "담당자", "#": "마침" }[d] || "&nbsp;"}</small></button>`).join("");
$("keys").onclick = e => { const d = e.target.closest("button")?.dataset.d; if (d) key(d); };
async function key(d) {
  if (!F?.call) return; tone(770, 1336, 120);
  if (d == "0") { quiet(); alertStaff(); const m = "담당자를 부르는 기능입니다. 시험판이라 실제로 연결되지는 않습니다. 계속하시려면 별표를 눌러 주세요."; line("a", "0번"); line("q", m); status("", "담당자 호출"); return say(m); }
  if (d == "*") return F.greet ? greetInCall() : ask();
  if (d == "#") { if (!F.greet) return; line("a", "이야기 마침"); talked(); F = { ...F, name: "place", greet: false, miss: 0 }; return ask(); }
  const o = F.q?.opts[d - 1]; if (!o) return;
  line("a", `${d}번 ${o[0]}`); answer(F.q.multi ? [o[1]] : o[1]);
}
function hang() { quiet(); history.back(); }
$("chang").onclick = hang;
setInterval(() => { const t0 = view == "call" ? F?.t0 : view == "greet" ? greetT0 : 0; if (t0) { const s = Math.floor((Date.now() - t0) / 1000), x = `${String(s / 60 | 0).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; $("ctime").textContent = $("gtime").textContent = x; } }, 500);

// ===== 친구와 전화 인사 =====
let greetT0 = 0, qi = 0;
function talked() { S.talked = true; S.checks = [...new Set([...S.checks, 1])]; save(); }
function greetCall() { ring(list(S.group), "번호를 숨긴 전화", () => { greetT0 = Date.now(); qi = 0; $("gwho").innerHTML = S.group.map(avatar).join(""); $("gname").textContent = list(S.group); $("gq").textContent = topics()[0]; open("greet"); }); }
$("gnext").onclick = () => { qi = (qi + 1) % topics().length; $("gq").textContent = topics()[qi]; };
$("gend").onclick = () => { talked(); startFlow("place"); };

// ===== 이야기 카드 =====
function talkCard(step) { qi = step ? (qi + 1) % topics().length : 0; $("tq").textContent = topics()[qi]; if (!step) open("talk"); if (S.voice) say(topics()[qi]); }
$("tnext").onclick = () => talkCard(1);
$("tback").onclick = () => history.back();

// ===== 화면 그리기 =====
const picOf = n => n == S.nick ? S.pic || "바다" : person(n)?.pic;
const avatar = n => `<span class="av">${art(picOf(n))}</span>`;
const lp = n => `<div class="lp"><i></i>${art(picOf(n))}</div>`;
const chips = a => `<div class="chips">${a.map(x => `<span>${esc(x)}</span>`).join("")}</div>`;
const cardHtml = () => `<div class="card me">${lp(S.nick)}<p class="nm">${esc(S.nick)}</p><p>${esc(S.intro)}</p>${S.word ? `<p class="why">“${esc(S.word)}”</p>` : ""}${chips([...S.h.map(k => HB[k][0]), ...S.t.map(k => TM[k][0])])}</div>`;
const rowHtml = n => `<div class="card row">${avatar(n)}<div><b>${esc(n)}</b><p class="sub">${why(person(n))}</p></div></div>`;
const personHtml = p => `<div class="card">${lp(p.n)}<p class="nm">${p.n} <small>${p.sex == "F" ? "할머니" : "할아버지"} · 가상 인물</small></p><p>${p.intro}</p><p class="why">${why(p)}</p></div>`;
const stage = () => clubDone() ? 5 : S.meets ? 4.5 : S.confirmed ? 4 : S.place ? 3 : S.talked ? 2.5 : S.group.length ? 2 : S.cardOk ? 1 : 0;
function nextDate() { const d = new Date(), w = "일월화수목금토".indexOf(S.club.day[0]); d.setDate(d.getDate() + ((w - d.getDay() + 7) % 7 || 7)); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${S.club.day}`; }
const TODO = {
  0: ["나를 소개해 주세요", "제가 여쭤볼게요. 말로 답하시면 됩니다.", "소개 시작하기", () => startFlow("intro")],
  1: ["친구를 소개해 드릴게요", "취미와 시간이 맞는 분을 찾았어요.", "소개받기", () => startFlow("friends")],
  2: ["전화로 먼저 인사해요", "바로 만나지 않아요. 번호는 서로 보이지 않습니다.", "전화 인사하기", () => greetCall()],
  2.5: ["첫 만남 장소를 골라요", "낮에, 담당자와 함께, 공공장소에서 만나요.", "장소 고르기", () => startFlow("place")],
  3: ["담당자가 확인하고 있어요", "확인이 끝날 때까지 만나지 않습니다. 끝나면 알려 드릴게요.", "", null],
  4: ["첫 만남이 정해졌어요", "낮에, 담당자와 함께 만나요. 다녀오시면 어떠셨는지 들려주세요.", "만나고 왔어요", () => startFlow("after")],
  4.5: ["우리 모임을 만들어요", "모임 이름과 요일, 연락 맡을 분을 정해요.", "우리 모임 만들기", () => startFlow("club")],
};
const HOLD = ["담당자가 먼저 전화드릴게요", "불편하셨던 일을 여쭤본 뒤 다음 만남을 정합니다. 상대에게는 알리지 않습니다.", "", null];
function todoHtml() {
  const s = stage(); if (s == 5 && !S.hold) return `<div class="hero"><p>다음 모임</p><h2>${nextDate()}</h2><p>${esc(S.club.name)} · ${esc(S.plan)}<br>${esc(S.place)} 앞에서 모여요</p><button class="cta inv" data-go="after">만나고 왔어요</button></div>`;
  const [h, p, b] = S.hold ? HOLD : TODO[s]; return `<div class="hero"><p>${s == 3 || S.hold ? "기다리는 중" : "지금 할 일"}</p><h2>${h}</h2><p>${p}</p>${b ? `<button class="cta inv" data-go="todo">${b}</button>` : ""}</div>`;
}
function drawTab() {
  const s = stage(), W = [["소개", 1], ["전화 인사", 2.5], ["첫 만남", 4.5], ["모임", 5]];
  const H = {
    home: () => `<h1>${S.nick ? esc(S.nick) + "님,<br>안녕하세요" : "안녕하세요"}</h1>${todoHtml()}${s != 3 && !S.hold ? `<button class="line" data-go="call">${ICON.phone}<span><b>전화로 할래요</b><small>말이나 번호로 답해요</small></span></button>` : ""}
      <h2>4주 도장</h2><ol class="stamps">${W.map(([t, n], i) => `<li class="${s >= n ? "ok" : s >= (W[i - 1]?.[1] ?? 0) ? "now" : ""}">${s >= n ? art(S.pic) : `<i>${i + 1}주</i>`}<span>${t}</span></li>`).join("")}</ol>${S.meets ? `<p class="sub">지금까지 ${S.meets}번 만났어요</p>` : ""}
      <p class="trial">시험판입니다. 나오는 어르신은 가상 인물이고 실제 전화나 알림은 가지 않습니다.</p>`,
    friends: () => `<h1>친구</h1>${S.group.length ? `<p class="sub">${S.confirmed ? "만남이 정해진 분들이에요." : S.talked ? "전화 인사를 마쳤어요." : "아직 만나기 전이에요. 전화로 먼저 인사하세요."}</p>${S.group.map(rowHtml).join("")}${s == 2 ? '<button class="cta" data-go="todo">전화 인사하기</button>' : ""}` : `<div class="empty">${ICON.friends}<p>${S.cardOk ? "맞는 분을 찾았어요." : "나를 소개하면<br>맞는 친구를 찾아 드려요."}</p><button class="cta" data-go="todo">${TODO[s][2]}</button></div>`}`,
    club: () => S.place ? `<h1>${s == 5 ? esc(S.club.name) : "모임"}</h1>${s > 3 || S.hold ? todoHtml() : ""}<div class="card"><p class="sub">${s == 5 ? "매주 만나는 날" : "첫 만남"}</p><p class="bigt">${s == 5 ? `${S.club.day} ${when()}` : `다음 주 · ${when()}`}</p><p class="sub">${s == 5 ? "연락 맡을 분" : "희망 장소"}</p><p class="bigt">${esc(s == 5 ? S.club.lead : S.place)}</p>${s < 4.5 ? `<p class="tag ${S.confirmed ? "ok" : ""}">${S.confirmed ? "만나도 됩니다" : "아직 만나면 안 됩니다"}</p>` : ""}</div>
        ${s >= 4 && !S.hold ? '<button class="line" data-go="talk"><span><b>이야기 카드</b><small>만나서 할 말이 없을 때 한 장씩 넘겨요</small></span></button>' : ""}${s == 5 && !S.hold ? '<button class="line" data-go="share"><span><b>연락처 나누기</b><small>두 분 다 원할 때만 담당자가 전해요</small></span></button><button class="line" data-go="care"><span><b>8주 차 안부 전화 받아 보기</b><small>시험판에서 미리 해 봅니다</small></span></button>' : ""}
        <h2>함께하는 분</h2><div class="faces">${members().map(n => `<div>${avatar(n)}<span>${esc(n)}</span></div>`).join("")}</div>${s == 3 || S.hold ? '<button class="line" data-go="staff"><span><b>담당자 화면 열기</b><small>시험판에서는 여기서 확인해 주세요</small></span></button>' : ""}<h2>안전 약속</h2><ul class="safe"><li>낮에 공공장소에서만 만나요</li><li>집 주소를 알리지 않아요</li><li>돈 이야기가 나오면 바로 도움을 불러요</li></ul>`
      : `<h1>모임</h1><div class="empty">${ICON.club}<p>아직 모임이 없어요.<br>전화 인사를 마치면 장소를 정해요.</p><button class="cta" data-go="todo">${TODO[s][2]}</button></div>`,
    my: () => `<h1>내 정보</h1>${S.cardOk ? cardHtml() + '<button class="line" data-go="edit"><span><b>소개 다시 하기</b></span></button>' : '<button class="cta" data-go="todo">소개 시작하기</button>'}
      <h2>설정</h2>${[["voice", "말로 하기", "질문을 읽어 주고 답을 들어요"], ["slow", "천천히 말하기", "질문을 더 느리게 읽어요"], ["big", "더 큰 글씨", "글씨와 버튼이 커져요"], ["ai", "AI로 글 쓰고 제안받기", "말씀이 Anthropic의 AI로 전송되고 사용료가 들어요"]].map(([k, t, d]) => `<button class="line" role="switch" aria-checked="${S[k]}" data-sw="${k}"><span><b>${t}</b><small>${d}</small></span><i class="sw"></i></button>`).join("")}
      <h2>그 밖에</h2>${install ? '<button class="line" data-go="install"><span><b>이 기기에 설치하기</b></span></button>' : ""}<button class="line" data-go="staff"><span><b>담당자 화면</b><small>시험판에서만 보여요</small></span></button><button class="line danger" data-go="wipe"><span><b>내 기록 모두 지우기</b></span></button><p class="trial">소개와 고른 내용은 이 기기에만 저장합니다. 이웃에게 남긴 한마디 말고는 말씀하신 원문과 녹음을 저장하지 않습니다. 말을 글로 바꿀 때 브라우저 회사의 서버를 거칠 수 있습니다.</p>`,
  };
  $("page").innerHTML = H[tab](); document.documentElement.classList.toggle("xl", S.big);
  document.querySelectorAll("#nav button").forEach(b => b.dataset.t == tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
}
function drawStaff() {
  const all = CHECKS.every((_, i) => S.checks.includes(i));
  $("sbody").innerHTML = `<h2>도움 요청</h2>${S.alerts.length ? S.alerts.map((a, i) => `<div class="card alarm"><b>${esc(a)}</b><button data-ok="${i}">확인했어요</button></div>`).join("") : '<p class="sub">없습니다.</p>'}
    ${S.hold ? `<div class="card"><p><b>${esc(S.nick)}님에게 전화해 무슨 일이 있었는지 여쭤보세요.</b></p><button class="cta" data-h="go">계속 만나기로 했어요</button><button class="line" data-h="stop"><span><b>이 모임은 그만하기로 했어요</b></span></button></div>` : ""}
    <h2>첫 만남 확인</h2>${S.place ? `<div class="card"><p><b>${esc(list(members()))}</b></p><p class="sub">희망: ${esc(S.place)} · ${when()}</p><p class="sub">${esc(S.nick)}님이 고른 분: ${esc(list(S.picks)) || "없음"}</p>${CHECKS.map((c, i) => `<button class="chk" role="checkbox" aria-checked="${S.checks.includes(i)}" data-c="${i}" ${S.confirmed ? "disabled" : ""}><i></i>${c}</button>`).join("")}<button class="cta" id="sok" ${all && !S.confirmed ? "" : "disabled"}>${S.confirmed ? "만남을 확정했습니다" : all ? "만남 확정하기" : "다섯 가지를 모두 확인해 주세요"}</button></div>` : '<p class="sub">장소를 고른 모임이 아직 없습니다.</p>'}
    ${Object.keys(S.share).length ? `<h2>연락처 나누기</h2><div class="card"><p>${esc(S.nick)}님이 원하는 분: <b>${esc(list(S.group.filter(n => S.share[n] == "y"))) || "없음"}</b></p><p class="sub">상대에게도 따로 여쭤보고, 두 분 다 원할 때만 전해 주세요.</p></div>` : ""}
    ${clubDone() ? `<h2>8주 차 안부 전화</h2><div class="card"><p>한 달에 두 번 이상 만나는지, 불편한 일은 없는지 여쭤보세요.</p>${members().map(n => `<div class="wk"><b>${esc(n)}</b><button data-w="${esc(n)}" data-r="y" aria-pressed="${S.wk8[n] == "y"}">만나요</button><button data-w="${esc(n)}" data-r="n" aria-pressed="${S.wk8[n] == "n"}">끊겼어요</button></div>`).join("")}<p class="tag">계속 만나는 분 ${members().filter(n => S.wk8[n] == "y").length}명 / 네 명</p></div>` : ""}`;
}
$("sbody").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const { ok, c, w, r, h } = b.dataset;
  if (ok) S.alerts.splice(ok, 1);
  if (c) S.checks = S.checks.includes(+c) ? S.checks.filter(x => x != c) : [...S.checks, +c];
  if (w) S.wk8[w] = r;
  if (h) { S.hold = false; if (h == "stop") leaveGroup(); toast(h == "go" ? "계속 만나는 것으로 정리했습니다." : "모임을 끝냈습니다. 다른 분을 소개합니다."); }
  if (b.id == "sok") { S.confirmed = true; toast("만남을 확정했습니다."); }
  save(); drawStaff(); drawTab();
  if (c) $("sbody").querySelector(`[data-c="${c}"]`).focus();
};

// ===== 이동: 휴대폰의 뒤로 가기와 맞춘다 =====
const VIEWS = ["hello", "flow", "ring", "call", "greet", "talk", "staff"];
function show(v) { view = v; for (const x of VIEWS) $(x).hidden = x != v; $("main").inert = !!v; if (v != "ring") clearInterval(ringing); }
function open(v) { const st = { v }; if (view && view != "hello") history.replaceState(st, ""); else history.pushState(st, ""); show(v); }
let after = null;
function closeView(t) { after = t; history.back(); }
addEventListener("popstate", () => { quiet(); F = null; show(""); if (after) { tab = after; after = null; } drawTab(); scrollPage(); });
const scrollPage = () => { $("page").scrollTop = 0; };
let install = null, wipeAt = 0;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); install = e; if (S.ready) drawTab(); });
$("nav").onclick = e => { const t = e.target.closest("button")?.dataset.t; if (t) { tab = t; drawTab(); scrollPage(); } };
$("page").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const { go, sw } = b.dataset;
  if (sw) { S[sw] = !S[sw]; save(); drawTab(); $("page").querySelector(`[data-sw=${sw}]`).focus(); }
  if (go == "todo") TODO[stage()][3]?.();
  if (go == "call") guideCall();
  if (go == "after") startFlow("after");
  if (go == "talk") talkCard();
  if (go == "share") { S.share = {}; startFlow("share"); }
  if (go == "care") careCall();
  if (go == "staff") { drawStaff(); open("staff"); }
  if (go == "edit") { Object.assign(S, { h: [], t: [], intro: "", cardOk: false, word: null, pic: "" }); startFlow("intro"); }
  if (go == "install") { install.prompt(); install = null; drawTab(); }
  if (go == "wipe") { if (Date.now() - wipeAt < 4000) { S = structuredClone(EMPTY); raw = ""; localStorage.removeItem(KEY); tab = "home"; drawTab(); show("hello"); } else { wipeAt = Date.now(); b.querySelector("b").textContent = "한 번 더 누르면 지워집니다"; } }
};
$("sback").onclick = () => history.back();

// ===== 도움, 알림 =====
let tt = 0;
function toast(t) { $("toast").textContent = t; $("toast").hidden = false; clearTimeout(tt); tt = setTimeout(() => { $("toast").hidden = true; }, 3500); }
function alertStaff(m = "도움 요청") { S.alerts.push(new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) + " " + (S.nick || "이름 정하기 전") + " · " + m); save(); }
function help() { quiet(); if (F && !F.call) status("off", "눌러서 말하기"); $("sheet").showModal(); }
document.querySelectorAll("[data-help]").forEach(b => { b.onclick = help; });
$("hyes").onclick = () => { alertStaff(); $("sheet").close(); toast("담당자 화면에 남겼습니다. 시험판이라 실제 알림은 가지 않습니다."); };
$("hno").onclick = () => $("sheet").close();

// ===== 시작 =====
document.querySelectorAll("#hello [data-v]").forEach(b => { b.onclick = () => { S.ready = true; S.voice = b.dataset.v == "1"; save(); drawTab(); startFlow("intro"); }; });
history.replaceState({ v: "" }, ""); drawTab(); show(S.ready ? "" : "hello");
window.speechSynthesis?.getVoices();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
