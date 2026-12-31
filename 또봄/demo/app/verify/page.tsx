"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useMe } from "@/components/shell";
import { kmName, START_KM } from "@/lib/near";
import { api, Listen, Problem, useAction, useBackClose } from "@/components/ui";
import { draw, hideBack, paint, sampleCard } from "@/lib/idcard";

const HOW = "주민등록증 앞면에서 주민번호 뒷자리 일곱 숫자를 손가락으로 가리고 찍어 주세요. 가리지 못하셔도 보내기 전에 까맣게 지워 드려요.";

function Check({ id, on, label, onClick }: { id: string; on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" id={id} aria-pressed={on} onClick={onClick} className={`flex items-center gap-3 rounded-3xl border-2 p-4 text-left font-bold ${on ? "border-bark bg-butter text-umber" : "border-line bg-white"}`}>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0"><circle cx="17" cy="17" r="15" fill={on ? "#60584c" : "#fff"} stroke={on ? "#60584c" : "#89734c"} strokeWidth="2.5" /><path d="m10.5 17.5 4.5 4.5 8.5-9" fill="none" stroke={on ? "#fff" : "#89734c"} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className="min-w-0">{label}</span>
    </button>
  );
}

// 뒷자리를 손가락으로 가린 모습
const Guide = () => (
  <svg viewBox="0 0 320 202" className="w-full rounded-2xl" role="img" aria-label="주민등록증의 주민번호 뒷자리를 손가락으로 가린 그림">
    <rect x="2" y="2" width="316" height="198" rx="14" fill="#fff" stroke="#89734c" strokeWidth="3" />
    <text x="22" y="38" fontSize="19" fontWeight="800" fill="#2a2620">주민등록증</text>
    <text x="22" y="76" fontSize="19" fontWeight="700" fill="#2a2620">홍견본</text>
    <text x="22" y="108" fontSize="19" fill="#2a2620">520101-</text>
    <path d="M22 134h140M22 152h110" stroke="#d8cfbf" strokeWidth="8" strokeLinecap="round" />
    <rect x="232" y="40" width="66" height="84" rx="6" fill="#ffefc0" /><circle cx="265" cy="72" r="14" fill="#89734c" /><path d="M241 124c0-20 11-30 24-30s24 10 24 30z" fill="#89734c" />
    <path d="M96 101a13 13 0 0 1 13-13h68c10 0 16 6 20 14l34 98H150l-14-86h-27a13 13 0 0 1-13-13z" fill="#f3c9a5" stroke="#89734c" strokeWidth="3" strokeLinejoin="round" />
    <path d="M100 96c0-4 4-6 9-6h8v20h-8c-6 0-9-3-9-7z" fill="#fbe3d0" />
  </svg>
);

function Camera({ onShot, onClose }: { onShot: (c: HTMLCanvasElement) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let stream: MediaStream | undefined;
    let gone = false;
    (navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } }) ?? Promise.reject()).then((s) => {
      if (gone) return s.getTracks().forEach((t) => t.stop());
      stream = s;
      if (video.current) video.current.srcObject = s;
    }).catch(() => { if (!gone) setError("카메라를 쓸 수 없어요. 카메라를 허용하시거나, 사진첩에서 골라 주세요."); });
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return (
    <>
      <p className="text-center font-bold">신분증이 네모 안에 꽉 차게 맞춰 주세요. 뒷자리는 손가락으로 가려 주세요.</p>
      <video ref={video} autoPlay playsInline muted onLoadedData={() => setReady(true)} className="aspect-[1.585] w-full rounded-2xl border-4 border-sun bg-umber object-cover" />
      <Problem text={error} />
      <button className="btn main big" disabled={!ready} onClick={() => { const v = video.current!; onShot(draw(v, v.videoWidth, v.videoHeight, true)); }}>사진 찍기</button>
      <button className="btn plain" onClick={onClose}>그만두기</button>
    </>
  );
}

export default function Verify() {
  const { me, open, refresh } = useMe();
  const router = useRouter();
  const [agreed, setAgreed] = useState({ share: false, card: false, meet: false });
  const [stage, setStage] = useState<"start" | "camera" | "hiding" | "look">("start");
  const [shot, setShot] = useState<{ card: HTMLCanvasElement; found: boolean; sample: boolean }>();
  const [marks, setMarks] = useState(0);
  const [stop, setStop] = useState("");
  const { busy, error, act } = useAction();
  const view = useRef<HTMLCanvasElement>(null);
  const turn = useRef(0); // 그만둔 뒤 늦게 끝난 사진은 버린다
  const reset = () => { turn.current++; setStage("start"); setShot(undefined); };
  const dismiss = useBackClose(stage !== "start", reset);
  useEffect(() => {
    const c = view.current;
    if (!c || !shot) return;
    c.width = shot.card.width; c.height = shot.card.height;
    c.getContext("2d")!.drawImage(shot.card, 0, 0);
  }, [shot, marks, stage]);

  const take = async (card: HTMLCanvasElement, sample = false) => {
    const mine = ++turn.current;
    setStop("");
    setStage("hiding");
    const found = await hideBack(card).catch(() => 0);
    if (mine !== turn.current) return;
    setShot({ card, found: found > 0, sample });
    setMarks(0);
    setStage("look");
  };
  const choose = async (f: File) => {
    const img = await createImageBitmap(f).catch(() => null);
    if (!img) return setStop("이 사진은 열 수 없어요. 다른 사진을 골라 주세요.");
    const card = draw(img, img.width, img.height, false);
    img.close();
    take(card);
  };
  const mark = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!shot) return;
    const r = e.currentTarget.getBoundingClientRect();
    const { width: w, height: h } = shot.card;
    paint(shot.card, { x: ((e.clientX - r.left) / r.width) * w - w * 0.09, y: ((e.clientY - r.top) / r.height) * h - h * 0.05, w: w * 0.18, h: h * 0.1 });
    setMarks((n) => n + 1);
  };
  const send = () => act(async () => {
    if (!shot) return;
    if (shot.sample) await api("POST", "me/id-sample", {});
    else {
      const blob = await new Promise<Blob | null>((yes) => shot.card.toBlob(yes, "image/jpeg", 0.85));
      const res = blob && (await fetch("/api/photo?for=id", { method: "POST", body: blob }).catch(() => null));
      if (!res || !res.ok) throw new Error((res && (await res.json().catch(() => null))?.error) ?? "사진을 보내지 못했어요. 다시 눌러 주세요.");
    }
    refresh();
    dismiss();
  });
  const leave = () => {
    const back = new URLSearchParams(location.search).get("back") ?? "/";
    router.replace(/^\/(?![/\\])/.test(back) ? back : "/");
  };

  if (stage === "start" && (me.verified || me.idState === "pending")) {
    return (
      <div className="page">
        <h1>{me.idOff ? "시연에서는 건너뛰어요" : me.noId ? "동의해 주셔서 고마워요" : me.verified ? "본인 확인을 마쳤어요" : "신분증을 확인하고 있어요"}</h1>
        <p role="status">{me.idOff ? "발표용 데모에서는 본인 확인 없이 모든 기능을 쓰실 수 있어요." : me.verified ? "이제 이웃에게 이야기를 남기고 친구가 되실 수 있어요." : "운영자가 확인하면 바로 쓰실 수 있어요. 그동안 이웃 이야기를 들어 보세요."}</p>
        <button className="btn main big" onClick={leave}>{me.verified ? "이어서 하기" : "돌아가기"}</button>
      </div>
    );
  }
  return (
    <div className="page">
      <h1>{me.noId ? "이웃과 만나기 전에" : "본인 확인"}</h1>
      {stage === "camera" ? <Camera onShot={(c) => take(c)} onClose={dismiss} /> : stage === "hiding" ? (
        <p role="status" className="flex items-center justify-center gap-3 rounded-3xl bg-butter p-5 font-bold"><span className="pulse size-4 rounded-full bg-bark" />주민번호 뒷자리를 가리고 있어요</p>
      ) : stage === "look" && shot ? (
        <>
          <p className="font-bold">{shot.found ? "뒷자리를 까맣게 가렸어요. 일곱 숫자가 모두 가려졌는지 꼭 봐 주세요. 보이는 숫자가 있으면 그 자리를 눌러 주세요." : "번호를 찾지 못했어요. 사진에서 주민번호 뒷자리를 눌러 까맣게 가려 주세요."}</p>
          <canvas ref={view} role="img" aria-label="뒷자리를 가린 신분증 사진" onPointerDown={mark} className="w-full rounded-2xl border-2 border-line" />
          <Problem text={error} />
          <button className="btn main big" disabled={busy || !(shot.found || marks)} onClick={send}>뒷자리가 안 보여요, 보내기</button>
          <button className="btn line" disabled={busy} onClick={dismiss}>다시 찍기</button>
        </>
      ) : !me.agreed ? (
        <>
          <p>이웃과 이야기하기 전에 한 번만 여쭤볼게요.</p>
          <Check id="share" on={agreed.share} label="내 별명과 내가 올린 이야기, 목소리, 사진을 보관하고 이웃에게 보여주는 데 동의해요." onClick={() => setAgreed({ ...agreed, share: !agreed.share })} />
          {me.noId ? null : <Check id="card" on={agreed.card} label="뒷자리를 가린 신분증 사진을 운영자가 확인하고 보관하는 데 동의해요. 언제든 지울 수 있어요." onClick={() => setAgreed({ ...agreed, card: !agreed.card })} />}
          <p className="font-bold">아래는 고르지 않아도 돼요</p>
          <Check id="meet" on={agreed.meet} label="내 근처, 나와 비슷한 이웃을 서로 소개 받을래요." onClick={() => setAgreed({ ...agreed, meet: !agreed.meet })} />
          <p className="-mt-3 px-4 text-soft">이웃에게 내 별명과 관심사, 올린 사진이 보여요. 위치를 허용하셨으면 “{kmName(START_KM)}” 같은 거리도 보여요.</p>
          <Problem text={stop || error} />
          <button className="btn main big" disabled={busy} onClick={() => { if (!agreed.share || !(agreed.card || me.noId)) return setStop(me.noId ? "첫 번째에 동의하셔야 이웃과 이야기하실 수 있어요." : "위의 두 가지에 동의하셔야 이웃과 이야기하실 수 있어요."); setStop(""); act(async () => { await api("POST", "me/agree", agreed); refresh(); }); }}>동의하고 계속하기</button>
        </>
      ) : (
        <>
          {me.idState === "retry" ? <p role="alert" className="rounded-xl bg-honey px-4 py-3 font-bold">사진이 잘 보이지 않았어요. 다시 한 번 찍어 주세요.</p> : null}
          <Guide />
          <p>{HOW}</p>
          <Listen text={HOW} label="안내 듣기" />
          <Problem text={stop} />
          {open ? <p className="rounded-2xl bg-butter px-4 py-3 font-bold text-umber">누구나 보는 시연용이라 실제 신분증은 받지 않아요. 견본으로 해 보세요.</p> : (
            <>
              <button className="btn main big" onClick={() => { setStop(""); setStage("camera"); }}>신분증 찍기</button>
              <label className="btn line cursor-pointer has-focus-visible:outline-4 has-focus-visible:outline-coral">사진첩에서 고르기
                <input id="id-photo" type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) choose(f); }} />
              </label>
            </>
          )}
          <button className={`btn ${open ? "main" : "plain"}`} onClick={() => take(sampleCard(), true)}>견본 신분증으로 해 보기 (시연용)</button>
        </>
      )}
    </div>
  );
}
