import { useRouter } from "next/navigation";
import { startTransition, useEffect, useLayoutEffect, useState } from "react";

// 홈에서 휴대폰 뒤로 가기를 누르면 앱이 꺼지게 한다(사용자가 2026-12-31에 요청).
// 웹은 앱을 직접 끌 수 없고, 앞에 남은 기록이 없을 때 휴대폰이 앱을 닫는다. 그래서 홈에 오면 맨 처음 기록으로 돌아가 그 자리를 홈으로 바꾼다.
const GOING = "ttobom_home"; // 맨 처음 기록으로 가는 중. 새로고침을 거쳐 갈 수도 있어 탭에 적어 둔다
const going = () => { try { return !!sessionStorage.getItem(GOING); } catch { return false; } };
const arrived = () => { try { sessionStorage.removeItem(GOING); } catch {} };

// 돌아갈 맨 처음 기록. 홈 앞에 남은 기록이 없으면 undefined.
// 발표자료(/presentation)는 이 코드가 없는 화면이라 그 앞까지는 가지 않는다.
function start() {
  const nav = window.navigation;
  const at = nav?.currentEntry?.index ?? 0; // 이 기능이 없는 브라우저에서는 예전처럼 앞 화면으로 간다
  if (at < 1) return;
  const before = nav.entries().slice(0, at);
  return before[before.findLastIndex((e) => !e.url || new URL(e.url).pathname.startsWith("/presentation")) + 1];
}

// 기록을 비우는 동안 true. 그동안 홈을 그리지 않아야 홈의 팝업이 남기는 기록과 섞이지 않는다.
export function useHomeFirst(path: string) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [moving, setMoving] = useState(false);
  if (ready && !moving && path !== "/") setReady(false);

  useEffect(() => {
    const pop = () => {
      if (!going()) return;
      arrived();
      // Next.js가 뒤로 간 화면을 먼저 되돌린 다음에 홈으로 바꾼다
      setTimeout(() => startTransition(() => {
        if (location.pathname !== "/") router.replace("/");
        setReady(true);
        setMoving(false);
      }));
    };
    // 뒤로 가기로 예전 화면이 그대로 되살아난 경우
    const show = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      if (going()) { arrived(); location.replace("/"); } else setMoving(false);
    };
    addEventListener("popstate", pop);
    addEventListener("pageshow", show);
    return () => { removeEventListener("popstate", pop); removeEventListener("pageshow", show); };
  }, [router]);

  // 새로고침을 거쳐 맨 처음 기록에 왔다
  useEffect(() => {
    if (!going() || start()) return;
    arrived();
    if (location.pathname !== "/") location.replace("/");
  }, []);

  useLayoutEffect(() => {
    if (path !== "/" || ready || moving) return;
    const first = start();
    // 기록의 위치는 화면이 바뀐 뒤에만 알 수 있어 여기서 읽고 바로 반영한다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!first) return setReady(true);
    try { sessionStorage.setItem(GOING, "1"); } catch { return setReady(true); }
    setMoving(true);
    // 두 번 불려도 같은 기록으로 가게 칸 수(history.go)가 아니라 기록을 정해 간다. 화면이 바뀌면 약속은 취소되므로 오류로 보지 않는다
    const { committed, finished } = window.navigation.traverseTo(first.key);
    committed?.catch(() => {});
    finished?.catch(() => {});
  }, [path, ready, moving]);

  return moving || (path === "/" && !ready);
}
