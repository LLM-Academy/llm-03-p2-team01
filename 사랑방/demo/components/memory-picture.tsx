// 직접 그린 그림이다. 실제 사진이 아니다.
const Sky = ({ id, a, b }: { id: string; a: string; b: string }) => <><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs><rect width="200" height="120" fill={`url(#${id})`} /></>;

export default function MemoryPicture({ id, className = "" }: { id: number; className?: string }) {
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {id === 101 ? (
        <>
          <Sky id="m1" a="#8cc3d6" b="#f6dfb8" />
          <path d="M0 74q50-26 96-8 50-24 104 0v20H0z" fill="#4d7f78" />
          <rect y="84" width="200" height="36" fill="#1b6f86" />
          <path d="M0 72h84v9H0zM150 72h50v9h-50z" fill="#5b6b72" /><path d="M16 81h9v26h-9zM70 81h11v28H70zM153 81h11v28h-11z" fill="#3c4a50" />
          <path d="M82 72 126 24l7 6-44 51z" fill="#c3203a" /><path d="M126 24l7 6-3 4-7-6z" fill="#8e1529" />
          <path d="M98 98h40l-6 11h-28z" fill="#f7f1e3" /><path d="M112 88h12v10h-12z" fill="#e8a93a" /><path d="M118 74v14" stroke="#3c4a50" strokeWidth="2" />
          <path d="M8 114h34M150 113h40M70 116h18" stroke="#8cc3d6" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : id === 102 ? (
        <>
          <Sky id="m2" a="#f3cf9a" b="#fbeed3" />
          <path d="M0 40h38v52H0zM42 30h34v62H42zM150 36h50v56h-50z" fill="#c98f6b" /><path d="M8 50h9v11H8zM22 50h9v11h-9zM50 42h8v11h-8zM62 42h8v11h-8zM160 48h10v11h-10zM178 48h10v11h-10z" fill="#7a4d38" />
          <rect y="92" width="200" height="28" fill="#8b8279" /><path d="M0 102h200M0 110h200" stroke="#5d564f" strokeWidth="2" />
          <path d="M0 14h200" stroke="#3c4a50" strokeWidth="1.5" /><path d="M100 38 112 14" stroke="#3c4a50" strokeWidth="2.5" />
          <path d="M54 42q46-10 92 0v8H54z" fill="#08303f" /><rect x="52" y="48" width="96" height="46" rx="4" fill="#2f7d5b" /><path d="M52 74h96v7H52z" fill="#f3e6c8" />
          <path d="M60 54h14v16H60zM79 54h14v16H79zM98 54h14v16H98zM117 54h10v32h-10zM132 54h10v16h-10z" fill="#ffe9a8" />
          <circle cx="72" cy="98" r="7" fill="#263238" /><circle cx="128" cy="98" r="7" fill="#263238" />
        </>
      ) : (
        <>
          <Sky id="m3" a="#6db9d8" b="#d8f0f2" />
          <circle cx="160" cy="24" r="12" fill="#ffd257" /><path d="M0 58q28-30 62-8l10 10H0z" fill="#3f7a5c" />
          <rect y="58" width="200" height="34" fill="#1f83a0" /><path d="M0 88q50-12 100-3t100-5v40H0z" fill="#f0d9a4" /><path d="M0 88q50-12 100-3t100-5" fill="none" stroke="#fff" strokeWidth="4" />
          <path d="M48 112 62 78M120 114l-9-32" stroke="#6b4b32" strokeWidth="3" /><path d="M38 84q22-22 48 5z" fill="#c3203a" /><path d="M54 77l8 6 10-3q-9-6-18-3z" fill="#fff" /><path d="M88 90q18-24 46-8z" fill="#e8a93a" />
          <path d="M150 100h26l-3 6h-20z" fill="#2f8f9d" /><circle cx="152" cy="70" r="5" fill="#fff" /><path d="M110 70h22l-4 6h-14z" fill="#f7f1e3" /><path d="M121 50v20l-10-3z" fill="#fff" />
        </>
      )}
    </svg>
  );
}
