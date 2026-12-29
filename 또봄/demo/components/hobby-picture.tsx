// 예시 이웃의 취미 이야기에 붙는 그림. 직접 그렸으며 실제 사진이 아니다.
export default function HobbyPicture({ art }: { art: string }) {
  return (
    <svg viewBox="0 0 200 120" className="w-full" aria-hidden="true">
      <rect width="200" height="120" fill="#fff1c4" />
      {art === "flower" ? (
        <>
          <path d="M0 92h200v28H0z" fill="#c9a26b" /><path d="M24 0h70v70H24zM106 0h70v70h-70z" fill="#cfe6ea" /><path d="M20 70h160v7H20z" fill="#89734c" />
          {[["#d9502a", 52], ["#a8516a", 100], ["#ffbc00", 148]].map(([c, x]) => (
            <g key={c} transform={`translate(${x} 0)`}>
              <path d="M0 80V44M0 66q-13-3-15-15 14 1 15 15M0 60q12-3 14-14-13 1-14 14" fill="#4d7f58" stroke="#4d7f58" strokeWidth="3" />
              {[0, 72, 144, 216, 288].map((r) => <circle key={r} r="7" cx="0" cy="-9" transform={`translate(0 38) rotate(${r})`} fill={c as string} />)}<circle cy="38" r="5" fill="#fff" />
              <path d="M-17 78h34l-5 26h-24z" fill="#b5653c" /><path d="M-19 75h38v8h-38z" fill="#944f2d" />
            </g>
          ))}
        </>
      ) : (
        <>
          <path d="M0 78h200v42H0z" fill="#cbb58c" /><path d="M42 14h116l18 88H24z" fill="#d9a55b" stroke="#89734c" strokeWidth="3" />
          <path d="M39 32h122M36 50h128M32 68h136M28 86h144M61 14 49 102M80 14l-6 88M100 14v88M120 14l6 88M139 14l12 88" stroke="#89734c" strokeWidth="1.5" />
          {[[100, 32, "#bf3f17"], [77, 50, "#2f7d5b"], [126, 68, "#bf3f17"], [54, 86, "#2f7d5b"], [100, 86, "#2f7d5b"]].map(([x, y, c]) => <g key={`${x}${y}`}><ellipse cx={x} cy={Number(y) + 3} rx="12" ry="9" fill="#89734c" /><ellipse cx={x} cy={y} rx="12" ry="9" fill="#fff8e6" stroke={c as string} strokeWidth="2.5" /><path d={`M${Number(x) - 5} ${y}h10M${x} ${Number(y) - 4}v8`} stroke={c as string} strokeWidth="2" /></g>)}
        </>
      )}
    </svg>
  );
}
