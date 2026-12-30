import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { TOPICS } from "./daily.ts";

export type DB = DatabaseSync;
export const DAY = 86_400_000;
// Vercel에서는 임시 폴더에만 쓸 수 있다. 서버가 쉬거나 늘어나면 처음 자료로 돌아간다.
export const DATA_DIR = process.env.TTOBOM_DATA_DIR ?? (process.env.VERCEL ? path.join(os.tmpdir(), "ttobom") : undefined) ?? path.join(/* turbopackIgnore: true */ process.cwd(), "data");
export const MEDIA_DIR = path.join(DATA_DIR, "media");

// 시각은 모두 UTC 밀리초로 저장하고, 날짜 계산만 한국 시간으로 한다.
export const kstDay = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);

export const all = <T>(db: DB, sql: string, ...args: SQLInputValue[]) => db.prepare(sql).all(...args) as T[];
export const one = <T>(db: DB, sql: string, ...args: SQLInputValue[]) => db.prepare(sql).get(...args) as T | undefined;
export const run = (db: DB, sql: string, ...args: SQLInputValue[]) => db.prepare(sql).run(...args);
export const insert = (db: DB, table: string, row: Record<string, SQLInputValue>) => {
  const keys = Object.keys(row);
  const r = run(db, `INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`, ...Object.values(row));
  return Number(r.lastInsertRowid);
};

const TABLES = ["users", "prompts", "media", "posts", "replies", "connections", "blocks", "messages", "picks", "festivals", "entries", "claps", "cheers", "seats", "reports", "moderation_logs", "events", "care", "steps", "care_alerts", "meds", "med_logs", "welfare_reads", "welfare_sent", "game_best", "book"];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, cohort TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', status TEXT NOT NULL DEFAULT 'active',
  nick TEXT NOT NULL, interests TEXT NOT NULL DEFAULT '[]', relation TEXT, talk_time TEXT, gu TEXT, show_gu INTEGER NOT NULL DEFAULT 0,
  recommend INTEGER NOT NULL DEFAULT 0, consent_at INTEGER, speech_at INTEGER, age TEXT, show_age INTEGER NOT NULL DEFAULT 0, photo_id INTEGER, tidy_at INTEGER, tidy_chat_at INTEGER, comment_at INTEGER, talk_at INTEGER, id_state TEXT, id_photo INTEGER, look TEXT, deco TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS prompts (id INTEGER PRIMARY KEY, topic TEXT NOT NULL, text TEXT NOT NULL, today INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT 'worry', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), file TEXT NOT NULL, mime TEXT NOT NULL,
  ms INTEGER NOT NULL, purpose TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), prompt_id INTEGER REFERENCES prompts(id),
  text TEXT, media_id INTEGER REFERENCES media(id), hidden INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER, req_key TEXT, created_at INTEGER NOT NULL,
  room TEXT, photo_id INTEGER, art TEXT,
  ai_due INTEGER, ai_text TEXT, ai_ready INTEGER NOT NULL DEFAULT 0, ai_at INTEGER, ai_read_at INTEGER,
  UNIQUE (user_id, req_key));
CREATE TABLE IF NOT EXISTS replies (
  id INTEGER PRIMARY KEY, post_id INTEGER NOT NULL REFERENCES posts(id), user_id INTEGER NOT NULL REFERENCES users(id), to_id INTEGER NOT NULL REFERENCES users(id),
  text TEXT, media_id INTEGER REFERENCES media(id), hidden INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER, read_at INTEGER, req_key TEXT, created_at INTEGER NOT NULL,
  UNIQUE (user_id, req_key));
CREATE TABLE IF NOT EXISTS connections (
  id INTEGER PRIMARY KEY, a INTEGER NOT NULL REFERENCES users(id), b INTEGER NOT NULL REFERENCES users(id), requester INTEGER NOT NULL,
  status TEXT NOT NULL, greeting TEXT, known TEXT NOT NULL DEFAULT 'unknown', updated_at INTEGER NOT NULL, created_at INTEGER NOT NULL,
  UNIQUE (a, b), CHECK (a < b));
CREATE TABLE IF NOT EXISTS blocks (id INTEGER PRIMARY KEY, blocker INTEGER NOT NULL, blocked INTEGER NOT NULL, created_at INTEGER NOT NULL, UNIQUE (blocker, blocked));
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, connection_id INTEGER NOT NULL REFERENCES connections(id), user_id INTEGER NOT NULL, to_id INTEGER NOT NULL,
  text TEXT, media_id INTEGER REFERENCES media(id), hidden INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER, read_at INTEGER, req_key TEXT, created_at INTEGER NOT NULL,
  UNIQUE (user_id, req_key));
CREATE TABLE IF NOT EXISTS picks (user_id INTEGER NOT NULL, target INTEGER NOT NULL, day TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'shown', PRIMARY KEY (user_id, target, day));
CREATE TABLE IF NOT EXISTS festivals (id INTEGER PRIMARY KEY, title TEXT NOT NULL, intro TEXT NOT NULL, closes_at INTEGER NOT NULL, ends_at INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY, festival_id INTEGER NOT NULL REFERENCES festivals(id), user_id INTEGER NOT NULL REFERENCES users(id), title TEXT NOT NULL,
  text TEXT, media_id INTEGER REFERENCES media(id), status TEXT NOT NULL DEFAULT 'pending', note TEXT, deleted_at INTEGER, req_key TEXT, created_at INTEGER NOT NULL,
  UNIQUE (user_id, req_key));
CREATE TABLE IF NOT EXISTS claps (entry_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY (entry_id, user_id));
CREATE TABLE IF NOT EXISTS cheers (post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, kind TEXT NOT NULL, PRIMARY KEY (post_id, user_id));
CREATE TABLE IF NOT EXISTS seats (festival_id INTEGER NOT NULL, user_id INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (festival_id, user_id));
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL, target INTEGER NOT NULL, reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS moderation_logs (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, action TEXT NOT NULL, target INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL, target INTEGER, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS care (user_id INTEGER PRIMARY KEY REFERENCES users(id), on_ INTEGER NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, consent_at INTEGER NOT NULL);
-- 약 챙기기는 뺐다(2026-12-28). 전에 남긴 기록을 탈퇴할 때 지울 수 있게 표만 둔다.
CREATE TABLE IF NOT EXISTS meds (user_id INTEGER PRIMARY KEY REFERENCES users(id), slots TEXT NOT NULL, consent_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS med_logs (user_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, slot TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, day, slot));
CREATE TABLE IF NOT EXISTS steps (user_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (user_id, day));
CREATE TABLE IF NOT EXISTS care_alerts (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, steps INTEGER NOT NULL, status TEXT NOT NULL,
  asked_at INTEGER NOT NULL, sent_at INTEGER, message TEXT, UNIQUE (user_id, day));
-- 편지함의 복지 소식 알리미에서 이미 본 소식. news는 lib/daily.ts의 id다.
CREATE TABLE IF NOT EXISTS welfare_reads (user_id INTEGER NOT NULL REFERENCES users(id), news TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, news));
-- 알리미가 회원에게 보낸 정부24 혜택과 일자리. 하루에 하나씩 보내는 것은 lib/welfare.ts가 지킨다.
CREATE TABLE IF NOT EXISTS welfare_sent (user_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, news TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, news));
-- 놀이방의 내 최고 기록. 회원 본인에게만 보여 주고 순위를 매기지 않는다.
CREATE TABLE IF NOT EXISTS game_best (user_id INTEGER NOT NULL REFERENCES users(id), game TEXT NOT NULL, score INTEGER NOT NULL, stage INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, game));
-- 나의 인생 이야기. 회원마다 한 편이며 본인이 확인하고 남긴 글만 있다. covered는 이미 담긴 생각(lib/options.ts의 THEMES), shared는 자녀에게 보여주기로 골랐는지다.
CREATE TABLE IF NOT EXISTS book (
  user_id INTEGER PRIMARY KEY REFERENCES users(id), text TEXT NOT NULL, covered TEXT NOT NULL DEFAULT '[]', shared INTEGER NOT NULL DEFAULT 0,
  sample INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL);
`;

const SING = "좋아하는 노래를 불러 주세요. 듣기만 하셔도 좋아요.";
// 노래잔치는 2주마다 새 주제로 열린다. 주제는 이 순서로 돌아가며, 끝까지 가면 처음부터 다시 쓴다.
const TERM = 14 * DAY;
export const THEMES = ["내가 힘이 날 때 부르는 노래", "어머니가 불러 주시던 노래", "부산 바다가 생각나는 노래", "젊은 시절 즐겨 부르던 노래", "고마운 사람에게 불러 주고 싶은 노래", "온 가족이 함께 부르던 노래"];
const midnight = (ms: number) => Date.parse(`${kstDay(ms)}T00:00:00+09:00`); // 그날이 시작되는 한국 시각
// 가상 회원의 노래잔치 캐릭터와 객석. 화면에 가상 자료라고 밝힌다.
const DEMO_LOOKS: Record<number, string> = { 1: "grandma", 2: "grandpa", 3: "grandma-hobby", 4: "grandpa-classy", 5: "grandma-lively", 6: "grandpa-steady", 7: "grandma-trendy", 8: "grandma-steady" };
// 박금자까지 여덟 명이 참여한 잔치로 보이게 한다. 여러 번 불러도 한 번만 들어간다.
const DEMO_SONGS: [number, string, string][] = [
  [2, "시장에서 흥얼거린 노래", "사진 찍으러 시장에 가면 가게마다 노래가 나옵니다. 따라 흥얼거리다 보면 발걸음이 가벼워져요."],
  [6, "새벽 산책길 한 곡", "해 뜨기 전 바닷가를 걸으며 부릅니다. 듣는 사람이 갈매기뿐이라 마음껏 불러요."],
  [7, "라디오 따라 부르기", "아침마다 라디오를 틀고 화분에 물을 주면서 불러요. 이제는 화분도 다 외웠을 거예요."],
  [8, "김치 담그며 한 곡", "배추를 절여 놓고 기다릴 때 부르던 노래예요. 한 곡 부르고 나면 허리 아픈 것도 잊어버려요."],
];
// 가상 이웃을 그 잔치의 객석에 앉히고 무대에 세운다.
const addGuests = (db: DB, festival: number) => {
  for (const id of [2, 3, 4, 5, 6, 7, 8]) run(db, "INSERT OR IGNORE INTO seats (festival_id, user_id, at) SELECT ?, id, ? FROM users WHERE id=? AND cohort='demo' AND status='active'", festival, Date.now() - id * 60_000, id);
  for (const [id, title, text] of DEMO_SONGS) run(db, "INSERT OR IGNORE INTO entries (festival_id, user_id, title, text, status, req_key, created_at) SELECT f.id, u.id, ?, ?, 'approved', ?, f.created_at + ? FROM festivals f, users u WHERE f.id=? AND u.id=? AND u.cohort='demo' AND u.status='active'", title, text, festival === 1 ? "seed-song" : `seed-song-${festival}`, id * (festival === 1 ? 3_600_000 : 1000), festival, id);
};
// 지금 열린 잔치. 앞 잔치가 끝났으면 다음 잔치를 연다. 한동안 아무도 들어오지 않았으면 그사이의 잔치는 건너뛴다.
export function openFestival<T extends { id: number; ends_at: number }>(db: DB, now = Date.now()): T | undefined {
  const last = one<T>(db, "SELECT * FROM festivals ORDER BY id DESC LIMIT 1");
  if (!last || last.ends_at > now) return last;
  const n = Math.floor((now - last.ends_at) / TERM) + 1;
  const id = last.id + n, ends = last.ends_at + n * TERM;
  insert(db, "festivals", { id, title: THEMES[(id - 1) % THEMES.length], intro: SING, closes_at: ends, ends_at: ends, created_at: ends - TERM });
  addGuests(db, id);
  return one<T>(db, "SELECT * FROM festivals WHERE id=?", id);
}
const addAudience = (db: DB) => {
  // 없앤 모습을 고른 회원은 다정한 모습으로 바꾼다.
  run(db, "UPDATE users SET look=substr(look, 1, 7) WHERE look LIKE '%-warm' OR look LIKE '%-witty'");
  // 박금자와 정호는 시연하는 사람이 모습을 바꿀 수 있으므로 비어 있을 때만 정한다.
  for (const [id, look] of Object.entries(DEMO_LOOKS)) run(db, "UPDATE users SET look=? WHERE id=? AND cohort='demo' AND status='active' AND (look IS NULL OR id>2)", look, Number(id));
  for (const [id, deco] of [[6, "fedora"], [7, "sunglasses"], [3, "flower"], [4, "panama"], [5, "pin"], [8, "pearls"]] as const) run(db, "UPDATE users SET deco=? WHERE id=? AND cohort='demo' AND status='active'", deco, id);
  addGuests(db, 1);
};

export function openDb(file: string): DB {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
  db.exec(SCHEMA);
  // 인생 이야기가 여러 쪽이던 때의 글을 한 편으로 합친다. 자녀에게 보여주기는 다시 고르시게 한다.
  if (one(db, "SELECT 1 FROM sqlite_master WHERE type='table' AND name='book_pages'")) {
    db.exec("BEGIN; INSERT OR IGNORE INTO book (user_id, text, updated_at) SELECT user_id, substr(group_concat(text, ' '), 1, 900), max(created_at) FROM book_pages WHERE sample=0 GROUP BY user_id; DROP TABLE book_pages; COMMIT");
    if (one(db, "SELECT 1 FROM users WHERE id=1 AND cohort='demo' AND status='active'")) addBook(db);
  }
  // 예전 데모 자료를 지우지 않고 새 칸만 더한다.
  if (!all<{ name: string }>(db, "PRAGMA table_info(prompts)").some((c) => c.name === "kind")) db.exec("ALTER TABLE prompts ADD COLUMN kind TEXT NOT NULL DEFAULT 'worry'");
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "age")) {
    db.exec("ALTER TABLE users ADD COLUMN age TEXT; ALTER TABLE users ADD COLUMN show_age INTEGER NOT NULL DEFAULT 0");
  }
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "photo_id")) db.exec("ALTER TABLE users ADD COLUMN photo_id INTEGER");
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "tidy_at")) db.exec("ALTER TABLE users ADD COLUMN tidy_at INTEGER");
  // 편지를 AI가 정리하는 데 동의한 시각. 채팅이던 때의 이름을 그대로 쓴다.
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "tidy_chat_at")) db.exec("ALTER TABLE users ADD COLUMN tidy_chat_at INTEGER");
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "talk_at")) db.exec("ALTER TABLE users ADD COLUMN talk_at INTEGER");
  const old = !all<{ name: string }>(db, "PRAGMA table_info(posts)").some((c) => c.name === "room");
  if (old) db.exec("ALTER TABLE posts ADD COLUMN room TEXT; ALTER TABLE posts ADD COLUMN photo_id INTEGER; ALTER TABLE posts ADD COLUMN art TEXT");
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "comment_at")) db.exec("ALTER TABLE users ADD COLUMN comment_at INTEGER");
  if (!all<{ name: string }>(db, "PRAGMA table_info(posts)").some((c) => c.name === "ai_due")) db.exec("ALTER TABLE posts ADD COLUMN ai_due INTEGER; ALTER TABLE posts ADD COLUMN ai_text TEXT; ALTER TABLE posts ADD COLUMN ai_ready INTEGER NOT NULL DEFAULT 0; ALTER TABLE posts ADD COLUMN ai_at INTEGER; ALTER TABLE posts ADD COLUMN ai_read_at INTEGER");
  // 가입 때 받던 동의를 이웃과 이야기하기 전으로 옮겼다. 예시 이웃만 확인을 마친 것으로 하고, 나머지 회원에게는 다시 여쭙는다.
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "id_state")) db.exec("ALTER TABLE users ADD COLUMN id_state TEXT; ALTER TABLE users ADD COLUMN id_photo INTEGER; UPDATE users SET id_state='verified' WHERE id<=5; UPDATE users SET consent_at=NULL WHERE id>9");
  // AI 회사가 앤트로픽에서 구글로 바뀌었다(1: 말동무, 2: 글 정리와 댓글). 예전 동의는 거두고 다시 여쭙는다.
  const version = one<{ user_version: number }>(db, "PRAGMA user_version")?.user_version ?? 0;
  if (version < 1) db.exec("UPDATE users SET talk_at=NULL");
  if (version < 2) db.exec("UPDATE users SET tidy_at=NULL, tidy_chat_at=NULL, comment_at=NULL; PRAGMA user_version = 2");
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "look")) db.exec("ALTER TABLE users ADD COLUMN look TEXT");
  if (!all<{ name: string }>(db, "PRAGMA table_info(users)").some((c) => c.name === "deco")) db.exec("ALTER TABLE users ADD COLUMN deco TEXT");
  // 복지 소식을 하루에 하나만 적던 표를, 혜택과 일자리를 같은 날 보낼 수 있는 표로 옮긴다.
  if (all<{ name: string; pk: number }>(db, "PRAGMA table_info(welfare_sent)").some((c) => c.name === "day" && c.pk)) {
    db.exec(`BEGIN; ALTER TABLE welfare_sent RENAME TO welfare_sent_old; ${SCHEMA.match(/CREATE TABLE IF NOT EXISTS welfare_sent .*/)![0]} INSERT INTO welfare_sent SELECT user_id, day, news, at FROM welfare_sent_old; DROP TABLE welfare_sent_old; COMMIT`);
  }
  if (!one(db, "SELECT 1 FROM users")) seed(db);
  else {
    addLetters(db);
    addNeighbors(db);
    addMemories(db);
    addLong(db);
    run(db, "UPDATE festivals SET intro=? WHERE id=1 AND intro LIKE '이번 달은 노래에 얽힌%'", SING);
    // 한 달짜리로 만들어 둔 첫 잔치를 2주로 줄인다.
    const first = one<{ created_at: number }>(db, "SELECT created_at FROM festivals WHERE id=1 AND ends_at - created_at > ?", TERM);
    if (first) { const ends = midnight(first.created_at + TERM); run(db, "UPDATE festivals SET closes_at=?, ends_at=? WHERE id=1", ends, ends); }
    if (old) addHobbies(db);
    addTalked(db);
    addAudience(db);
  }
  return db;
}

const store = globalThis as unknown as { demoDb?: DB };
export function getDb(): DB {
  if (!store.demoDb) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
    store.demoDb = openDb(path.join(DATA_DIR, "demo.sqlite"));
  }
  return store.demoDb;
}

export function resetDb(db: DB) {
  db.exec("PRAGMA foreign_keys = OFF");
  for (const t of TABLES) db.exec(`DELETE FROM ${t}`);
  db.exec("PRAGMA foreign_keys = ON");
  fs.rmSync(MEDIA_DIR, { recursive: true, force: true });
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  seed(db);
}

// 박금자의 가상 인생 이야기
const addBook = (db: DB) => run(db, "INSERT OR IGNORE INTO book (user_id, text, covered, shared, sample, updated_at) VALUES (1,?,?,1,1,?)",
  "저는 밥 한 끼 같이 먹는 일을 제일 소중하게 여겨요. 어릴 때 어머니가 국제시장에서 장을 보고 나면 꼭 단팥죽을 한 그릇 사 주셨어요. 없는 살림에도 챙겨 주신 그 마음이 지금도 고마워요. 스무 살에 신발 공장에 다닐 때는 손이 부르터도 동생 운동화 사 줄 생각에 버텼지요. 첫 월급으로 산 그 신을 동생이 머리맡에 두고 잤어요. 남한테 빌린 것은 꼭 갚고, 받은 것은 잊지 않으려고 하며 살았어요.",
  JSON.stringify(["소중히 여기는 것", "지키며 살아온 것", "고마운 사람", "힘들 때 버틴 힘"]), Date.now() - 3 * DAY);

const addMemories = (db: DB) => TOPICS.forEach((t) => run(db, "INSERT OR IGNORE INTO prompts (id, topic, text, kind, created_at) VALUES (?,?,?,?,?)", t.id, t.topic, t.text, t.room === "old" ? "memory" : "daily", Date.now()));

// 예시 이웃의 취미 이야기방 이야기. art는 직접 그린 그림의 이름이다.
const addHobbies = (db: DB) => {
  const add = (user_id: number, text: string, art: string | null, hours: number, room = "hobby") => {
    if (one(db, "SELECT 1 FROM users WHERE id=? AND cohort='demo' AND status='active'", user_id)) insert(db, "posts", { user_id, room, text, art, created_at: Date.now() - hours * 3_600_000 });
  };
  add(4, "복지관 가기 전에 혼자 장기판을 펴 놓고 수를 둡니다. 장기 좋아하시는 분 계세요?", "janggi", 16);
  add(3, "베란다 화분에 꽃이 피었어요. 아침마다 물 주면서 말을 겁니다. 다들 무슨 꽃 키우세요?", "flower", 4);
  add(2, "오늘 점심은 시래깃국을 끓였어요. 다들 점심은 뭐 드셨어요?", null, 2, "free");
};

// 더보기를 보여줄 열 줄짜리 예시 이야기. 넣을 때 가장 새 글이라 목록 맨 위에 온다. 한 번만 들어가며, 지워도 다시 생기지 않는다.
const LONG = "어제는 딸네 식구들이 모여 김장을 했어요. 배추 스무 포기를 절이고 무도 썰었지요. 손주는 배춧속을 집어 먹느라 입가가 빨개졌어요. 수육을 삶아 갓 담근 김치에 싸 먹으니 피로가 싹 풀리더군요. 온 식구가 둘러앉으니 참 좋았어요. 여러분 댁은 김장하셨어요?";
const addLong = (db: DB) => run(db, "INSERT OR IGNORE INTO posts (user_id, room, text, req_key, created_at) SELECT id, 'free', ?, 'seed-long', ? FROM users WHERE id=5 AND cohort='demo' AND status='active'", LONG, Date.now());

// 예시 이야기마다 가상 이웃의 댓글과 꽃을 하나 이상 둔다. 회원이 올린 글에는 넣지 않는다.
// 시연에서 고르는 박금자와 정호의 이름으로는 남기지 않고, 읽은 것으로 넣어 새 소식으로 뜨지 않게 한다. 여러 번 불러도 한 번만 들어간다.
// [글쓴이, 글의 첫머리, 댓글(누가, 글), 꽃을 보낸 이웃]
const TALKED: [number, string, [number, string][], number[]][] = [
  [5, "아버지 손 잡고", [[6, "저도 그 종소리가 아직 귀에 선합니다."]], [3, 6, 8]],
  [2, "전차 타고 온천장", [[4, "온천장 가던 전차, 저도 탔습니다. 창밖 구경이 참 좋았지요."]], [4, 5]],
  [4, "송도에서 친구들과", [[7, "노래 부르던 그 시절이 그립네요. 요즘도 부르세요?"]], [5, 7]],
  [4, "복지관 가기 전에", [[6, "저도 장기를 좋아합니다. 다음에 한 수 배우고 싶네요."]], [6]],
  [3, "베란다 화분에", [[7, "저는 제라늄을 키워요. 꽃이 오래가서 좋아요."]], [7, 8]],
  [2, "오늘 점심은", [[8, "저는 된장찌개를 끓였어요. 시래깃국도 구수하니 좋지요."]], [3, 8]],
  [5, "어제는 딸네", [[8, "우리 집도 지난주에 했어요. 수육까지 드셨다니 부럽네요."], [3, "손주 입가가 눈에 선하네요. 맛있게 드세요."]], [3, 6, 8]],
];
const addTalked = (db: DB) => TALKED.forEach(([author, head, comments, likes], n) => {
  const p = one<{ id: number; created_at: number }>(db, "SELECT p.id, p.created_at FROM posts p JOIN users u ON u.id=p.user_id WHERE p.user_id=? AND u.cohort='demo' AND p.deleted_at IS NULL AND p.text LIKE ? ORDER BY p.id LIMIT 1", author, `${head}%`);
  if (!p) return;
  comments.forEach(([id, text], i) => {
    const at = Math.min(Date.now(), p.created_at + (i + 1) * 20 * 60_000);
    run(db, "INSERT OR IGNORE INTO replies (post_id, user_id, to_id, text, read_at, req_key, created_at) SELECT ?, id, ?, ?, ?, ?, ? FROM users WHERE id=? AND cohort='demo' AND status='active'", p.id, author, text, at, `seed-talk-${n}`, at, id);
  });
  for (const id of likes) run(db, "INSERT OR IGNORE INTO cheers (post_id, user_id, kind) SELECT ?, id, 'like' FROM users WHERE id=? AND cohort='demo' AND status='active'", p.id, id);
});

// 편지함을 보여줄 가상 대화 세 개. 새 편지가 온 대화, 답장할 차례인 대화, 답장을 보내고 기다리는 대화다.
// 추천 후보와 교류 지표가 달라지지 않도록 추천을 끄고 가입일을 최근으로 둔다.
const addLetters = (db: DB) => {
  if (one(db, "SELECT 1 FROM users WHERE id IN (6,7,8)") || !one(db, "SELECT 1 FROM users WHERE id=1 AND cohort='demo' AND status='active'")) return;
  const joined = Date.now() - 10 * DAY;
  const neighbor = (id: number, nick: string, interests: string[], gu: string) =>
    insert(db, "users", { id, cohort: "demo", nick, interests: JSON.stringify(interests), relation: "말벗", gu, show_gu: 1, recommend: 0, id_state: "verified", consent_at: joined, created_at: joined });
  neighbor(6, "영길", ["시장 나들이", "산책"], "중구");
  neighbor(7, "옥자", ["노래", "화초"], "수영구");
  neighbor(8, "복순", ["요리", "옛날이야기"], "서구");
  addTalks(db, 1, "금자");
};

// 새 이웃 만나기를 채울 가상 이웃 세 명. 박금자가 처음 이웃과 모두 친구가 된 뒤에도 소개할 사람이 남는다.
// 처음 자료의 추천 순서와 교류 지표가 달라지지 않도록 점수를 낮게, 가입일을 최근으로 둔다. 이미 있는 번호는 건드리지 않는다.
const addNeighbors = (db: DB) => {
  const joined = Date.now() - 10 * DAY;
  const add = (id: number, nick: string, interests: string[], relation: string, gu: string) => {
    if (!one(db, "SELECT 1 FROM users WHERE id=?", id)) insert(db, "users", { id, cohort: "demo", nick, interests: JSON.stringify(interests), relation, gu, show_gu: 1, recommend: 1, id_state: "verified", consent_at: joined, created_at: joined });
  };
  add(10, "미자", ["요리", "산책"], "취미 친구", "해운대구");
  add(11, "기태", ["화초", "노래"], "동네 친구", "남구");
  add(12, "상철", ["사진", "시장 나들이"], "동네 친구", "사하구");
};

// 영길, 옥자, 복순과 나눈 가상 대화를 그 회원의 편지함에 넣는다.
function addTalks(db: DB, me: number, name: string) {
  const now = Date.now();
  const HOUR = 3_600_000;
  // 새로 가입한 회원은 서버가 바뀌어도 대화와 편지의 주소가 같도록 회원 번호로 번호를 정한다.
  const fixed = me >= 1000;
  let n = 0;
  // [누가 썼는지(true면 나), 글, 몇 시간 전]
  const talk = (id: number, lines: [boolean, string, number][], unread = false) => {
    const connection_id = insert(db, "connections", { ...(fixed ? { id: me * 4 + id - 6 } : {}), a: Math.min(me, id), b: Math.max(me, id), requester: id, status: "accepted", known: "new", greeting: "반갑습니다.", created_at: now - 6 * DAY, updated_at: now - 6 * DAY });
    lines.forEach(([mine, text, hours], i) => {
      const at = now - hours * HOUR;
      insert(db, "messages", { ...(fixed ? { id: me * 8 + n++ } : {}), connection_id, user_id: mine ? me : id, to_id: mine ? id : me, text, created_at: at, read_at: unread && i === lines.length - 1 ? null : at, req_key: `seed-${id}-${i}${fixed ? `-${me}` : ""}` });
    });
  };
  talk(6, [
    [false, `${name} 님, 어제 자갈치시장에 다녀왔습니다. 생선 굽는 냄새에 발이 절로 멈추더군요.`, 50],
    [true, "저도 그 냄새를 좋아해요. 다음에 가시면 어묵도 드셔 보세요.", 27],
    [false, `말씀하신 어묵을 먹어 봤습니다. 국물이 참 시원했어요. ${name} 님은 시장에 가시면 무엇부터 사세요?`, 1],
  ], true);
  talk(7, [
    [true, "옥자 님, 요즘은 무슨 노래를 자주 들으세요?", 74],
    [false, `아침마다 라디오를 틀어 놓고 따라 불러요. 화분에 물 주면서요. ${name} 님도 노래잔치에 한 곡 불러 주세요.`, 24],
  ]);
  talk(8, [
    [false, "김치가 너무 시어 버렸어요. 버리기는 아까운데 어떻게 하면 좋을까요?", 6],
    [true, "들기름에 볶다가 두부를 넣어 보세요. 신맛이 한결 줄어요.", 0.1],
  ]);
}

// 시연용 배포에서 새로 가입한 회원에게 가상 친구 세 명과 대화 세 개를 만들어 준다. 여러 번 불러도 한 번만 들어가며, 친구를 끊어도 다시 생기지 않는다.
export function addDemoFriends(db: DB, id: number) {
  if (id < 1000 || one(db, "SELECT 1 FROM connections WHERE a IN (6,7,8) AND b=?", id)) return;
  const u = one<{ nick: string }>(db, "SELECT nick FROM users WHERE id=? AND cohort='demo' AND role='member' AND status='active'", id);
  if (!u || one<{ n: number }>(db, "SELECT COUNT(*) n FROM users WHERE id IN (6,7,8) AND cohort='demo' AND status='active'")!.n < 3) return;
  db.exec("BEGIN IMMEDIATE");
  try {
    addTalks(db, id, u.nick);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

// 시연에서 고를 수 있는 계정은 박금자뿐이다(사용자가 2026-12-30에 요청). 나머지는 또봄을 채우는 예시 이웃이고, 운영자(9번)는 운영 화면을 따로 만들 때까지 검사에서만 쓴다.
export const DEMO_USERS = [1];

// 모두 지어낸 가상 회원과 이야기다. 실제 사람이나 실증 결과가 아니다.
// 지난 기록은 기획안의 검산 예시(반복 교류율 2/5 = 40%)와 같게 만들었다.
function seed(db: DB) {
  const now = Date.now();
  const cohort = "demo";
  const user = (id: number, nick: string, interests: string[], relation: string, gu: string, daysAgo = 35) =>
    insert(db, "users", { id, cohort, nick, interests: JSON.stringify(interests), relation, gu, show_gu: 1, recommend: 1, id_state: "verified", consent_at: now - daysAgo * DAY, created_at: now - daysAgo * DAY });
  user(1, "박금자", ["시장 나들이", "노래", "요리"], "말벗", "부산진구");
  user(2, "정호", ["시장 나들이", "사진", "산책"], "말벗", "부산진구");
  user(3, "말순", ["화초", "요리", "산책"], "동네 친구", "부산진구");
  user(4, "동수", ["바둑·장기", "노래", "옛날이야기"], "취미 친구", "동래구");
  user(5, "순자", ["옛날이야기", "화초", "노래"], "말벗", "영도구");
  insert(db, "users", { id: 9, cohort, role: "admin", nick: "또봄 운영자", created_at: now - 60 * DAY });

  addMemories(db);

  const post = (id: number, user_id: number, prompt_id: number, text: string, at: number) => insert(db, "posts", { id, user_id, prompt_id, text, created_at: at });

  // 고민방을 없애면서(2026-12-28) 예시 고민 글과 답장(1~11번)을 지웠다. 운영 화면의 반복 교류율이
  // 기획안 검산 예시와 같은 2/5로 나오도록, 그 답장 대신 정호와 말순이 서로 다른 두 날 주고받은 편지를 둔다.
  const friends = (id: number, a: number, b: number, at: number) => insert(db, "connections", { id, a, b, requester: a, status: "accepted", known: "new", greeting: "반갑습니다.", created_at: at, updated_at: at });
  friends(1, 2, 3, now - 32 * DAY);
  friends(2, 4, 5, now - 31 * DAY);
  const msg = (connection_id: number, user_id: number, to_id: number, text: string, at: number) => insert(db, "messages", { connection_id, user_id, to_id, text, created_at: at, read_at: at });
  msg(1, 2, 3, "오늘은 산책 다녀오셨어요?", now - 30 * DAY);
  msg(1, 3, 2, "네, 시민공원 한 바퀴 돌았어요.", now - 30 * DAY + 60_000);
  msg(1, 3, 2, "내일도 시민공원 걸으실 거예요?", now - 28 * DAY);
  msg(1, 2, 3, "네, 아침 일곱 시에 나갑니다. 정문에서 봬요.", now - 28 * DAY + 60_000);

  // 그때 그 부산에 답한 이야기
  post(12, 5, 101, "아버지 손 잡고 영도다리 드는 걸 보러 갔어요. 종소리가 나면 다들 고개를 들었지요.", now - 30 * 3_600_000);
  post(13, 2, 102, "전차 타고 온천장까지 가던 날은 소풍 같았습니다. 창가 자리가 제일 좋았어요.", now - 22 * 3_600_000);
  post(14, 4, 103, "송도에서 친구들과 노래 부르다 목이 다 쉬었습니다. 그래도 또 갔지요.", now - 12 * 3_600_000);

  addHobbies(db);
  addLong(db);

  // 혼자서도 친구 수락을 시연할 수 있도록 박금자에게 미리 온 친구 요청
  insert(db, "connections", { id: 3, a: 1, b: 3, requester: 3, status: "pending", known: "new", greeting: "저도 요리를 좋아해요. 겨울에 자주 끓이는 국이 있으세요?", created_at: now - 2 * 3_600_000, updated_at: now - 2 * 3_600_000 });

  // 박금자의 가상 걸음 수: 어제와 오늘
  insert(db, "steps", { user_id: 1, day: kstDay(now - DAY), count: 1820 });
  insert(db, "steps", { user_id: 1, day: kstDay(now), count: 2140 });

  addBook(db);

  const ends = midnight(now + 8 * DAY);
  insert(db, "festivals", { id: 1, title: THEMES[0], intro: SING, closes_at: ends, ends_at: ends, created_at: ends - TERM });
  const entry = (id: number, user_id: number, title: string, text: string, status: string, at: number) => insert(db, "entries", { id, festival_id: 1, user_id, title, text, status, created_at: at });
  entry(1, 4, "운동장에서 다 같이", "가을 운동회 날, 목청껏 부르고 나면 달리기도 잘됐습니다. 그 힘으로 지금도 흥얼거려요.", "approved", now - 3 * DAY);
  entry(2, 5, "설거지하며 한 곡", "설거지할 때 부르면 접시가 금방 닦여요. 오늘도 한 곡 하고 왔습니다.", "approved", now - 2 * DAY);
  entry(3, 3, "화분에게 불러 주는 노래", "우리 집 화분들은 제 노래를 듣고 컸어요. 새순이 나면 한 번 더 불러 줍니다.", "pending", now - DAY);
  insert(db, "claps", { entry_id: 1, user_id: 3 });
  insert(db, "claps", { entry_id: 1, user_id: 5 });
  addLetters(db); // 위의 정해진 번호와 겹치지 않게 마지막에 넣는다
  addNeighbors(db);
  addTalked(db); // 편지함의 이웃도 댓글을 남기므로 그 뒤에 부른다
  addAudience(db); // 편지함의 이웃도 함께 앉으므로 그 뒤에 부른다
}
