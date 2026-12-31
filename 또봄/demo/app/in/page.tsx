"use client";
import { useEffect, useRef, useState } from "react";
import { api, Loading, message, Problem, useAction } from "@/components/ui";

// 초대 링크(/in#…)를 누르면 열리는 화면. #뒤의 값은 서버 기록이나 미리보기에 남지 않는다.
// 이미 회원이면 바로 홈으로 가고, 처음이면 무엇을 보관하는지 알려 드리고 동의를 받은 뒤 봄이와 이야기한다.
type Got = { ready: boolean; agreed: boolean; admin: boolean };
const FACTS = [
  ["무엇을", "별명, 좋아하는 것, 만나고 싶은 친구, 사는 구, 올리신 글·사진·목소리, 친구와 나눈 편지, 인생 이야기, 놀이 점수. 위치는 허용하신 때만"],
  ["왜", "이웃과 이야기를 나누고, 다음에 오셔도 그대로 이어 쓰시게 하려고"],
  ["어디에", "외부 보관 서비스(Supabase)에. 또봄 운영자가 관리해요"],
  ["언제까지", "설정에서 ‘또봄 떠나기’를 누르실 때까지"],
  ["싫으시면", "동의하지 않으셔도 괜찮아요. 다만 또봄을 쓰실 수는 없어요"],
];
const go = (r: Got) => location.replace(r.admin ? "/admin" : r.ready ? "/" : "/onboarding");

export default function In() {
  const token = useRef("");
  const [ask, setAsk] = useState(false);
  const [wrong, setWrong] = useState("");
  const [talk, setTalk] = useState(false); // 카카오톡 안에서 열었는지
  const { busy, error, act } = useAction();
  useEffect(() => {
    token.current = location.hash.slice(1);
    api<Got>("POST", "in", { token: token.current }).then((r) => { if (r.ready || r.agreed) return go(r); setTalk(/KAKAOTALK/i.test(navigator.userAgent)); setAsk(true); }, (e) => setWrong(message(e)));
  }, []);
  if (wrong) return <div className="page"><h1>들어가지 못했어요</h1><Problem text={wrong} /><button className="btn main big" onClick={() => location.reload()}>다시 해 보기</button></div>;
  if (!ask) return <Loading error="" reload={() => {}} />;
  return (
    <div className="page">
      <h1>또봄에 오신 것을 환영해요</h1>
      <p>들어가시기 전에 한 번만 여쭤볼게요. 또봄을 쓰시는 동안 아래 정보를 보관해요.</p>
      <dl className="card gap-3!">{FACTS.map(([k, v]) => <div key={k}><dt className="font-bold text-umber">{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="text-soft">받으신 링크는 내 집 열쇠와 같아요. 다른 분께 보내지 마세요.</p>
      <Problem text={error} />
      <button className="btn main big" disabled={busy} onClick={() => act(async () => go(await api<Got>("POST", "in", { token: token.current, agree: true })))}>동의하고 들어가기</button>
      {/* 카카오톡 안의 창에서는 마이크가 안 되거나 로그인이 따로 남을 수 있다 */}
      {talk ? <a className="btn line" href={`kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`}>인터넷 앱에서 열기</a> : null}
    </div>
  );
}
