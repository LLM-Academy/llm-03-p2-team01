import { AsyncLocalStorage } from "node:async_hooks";
import type { DatabaseSync } from "node:sqlite";

// 실제 사용자를 받는 서버(TTOBOM_REAL=1). 초대 링크로만 들어오고, 가상 회원과 가상 자료를 넣지 않으며, 자료를 모두 Supabase에 둔다(lib/state.ts).
// 시연용 OPEN_DEMO와 함께 켜져 있으면 이쪽을 따른다.
export const real = () => process.env.TTOBOM_REAL === "1";

// 요청 하나가 쓰는 자료. drops는 저장이 끝난 뒤에 지울 파일이다. done은 다시 하게 됐을 때 AI를 또 부르지 않게 첫 결과를 둔다.
export type Work = { db: DatabaseSync; drops: string[]; done: Map<string, Promise<unknown>> };
export const work = new AsyncLocalStorage<Work>();
export function once<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const done = work.getStore()?.done;
  if (!done) return fn();
  if (!done.has(key)) done.set(key, fn());
  return done.get(key) as Promise<T>;
}
