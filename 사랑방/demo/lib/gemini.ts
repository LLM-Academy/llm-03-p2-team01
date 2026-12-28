import type { Line } from "./options.ts";

// Gemini 호출. AI는 모두 여기를 거친다: 말동무(lib/buddy.ts), 가입 때 말씀 나누기(lib/sort.ts), 글 정리(lib/tidy.ts), 고민방 댓글(lib/comment.ts).
// 2026-12-24에 시험했을 때 1~2초 안에 대답한 모델이다. 바꾸려면 GEMINI_MODEL을 넣는다.
const MODEL = "gemini-3.5-flash-lite";
type Reply = { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] };

// 정해 둔 모양(schema)의 답을 받는다. 키가 없거나 실패하면 null이다. 말씀하신 내용은 기록에 남기지 않는다.
export async function gemini(system: string, lines: Line[], schema: object): Promise<Record<string, unknown> | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const signal = AbortSignal.timeout(20_000);
    // 자동 검사는 GEMINI_BASE_URL로 가짜 서버에 보낸다.
    const url = `${process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com"}/v1beta/models/${process.env.GEMINI_MODEL || MODEL}:generateContent`;
    const send = () => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: lines.map((l) => ({ role: l.me ? "user" : "model", parts: [{ text: l.text }] })),
        generationConfig: { maxOutputTokens: 4000, thinkingConfig: { thinkingLevel: "LOW" }, responseMimeType: "application/json", responseJsonSchema: schema },
      }),
    });
    let res = await send();
    // 잠깐 바쁠 때(429, 5xx)는 조금 쉬었다가 두 번까지 다시 보낸다. 2026-12-24 시험에서 503이 가끔 왔다.
    for (const wait of [500, 1500]) {
      if (res.status !== 429 && res.status < 500) break;
      await new Promise((r) => setTimeout(r, wait));
      res = await send();
    }
    if (!res.ok) {
      console.error("Gemini 실패:", res.status);
      return null;
    }
    // 안전 기준에 걸리거나 말이 잘리면 STOP이 아니다.
    const c = ((await res.json()) as Reply).candidates?.[0];
    if (c?.finishReason !== "STOP") return null;
    const out: unknown = JSON.parse((c.content?.parts ?? []).map((x) => (x.thought ? "" : (x.text ?? ""))).join(""));
    return out && typeof out === "object" ? (out as Record<string, unknown>) : null;
  } catch (e) {
    console.error("Gemini 실패:", e instanceof Error ? e.name : "알 수 없음");
    return null;
  }
}
