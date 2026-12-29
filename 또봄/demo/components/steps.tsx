const Tick = () => <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.5rem] shrink-0" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.500 4.500 4.500L19 7.500" /></svg>;
// 어디까지 왔는지 보여준다. 마친 단계는 체크, 지금 단계는 크고 노란 동그라미라 색을 구분하기 어려워도 알 수 있다. 누르는 버튼이 아니다.
export const Steps = ({ label, names, step }: { label: string; names: string[]; step: number }) => (
  <div className="-mx-5 -mt-1 border-b border-line bg-white px-5 pt-1.5 pb-2.5">
    <p className="sr-only">{label} · {names.length}단계 중 {step}단계</p>
    <ol aria-label={`${label} 단계`} className="isolate flex">
      {names.map((name, i) => {
        const at = i + 1, done = at < step, now = at === step;
        return (
          <li key={name} aria-current={now ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-1">
            {i ? <span aria-hidden="true" className={`absolute top-[calc(1.3rem-3px)] right-1/2 h-1.5 w-full ${at <= step ? "bg-bark" : "bg-line"}`} /> : null}
            <span className="relative z-[1] flex h-[2.6rem] items-center"><span className={`flex items-center justify-center rounded-full font-extrabold ${now ? "size-[2.6rem] border-4 border-bark bg-sun text-[1.4rem] text-ink" : done ? "size-[2.1rem] bg-bark text-white" : "size-[2.1rem] border-2 border-wheat bg-white text-[1.1rem] text-soft"}`}>{done ? <Tick /> : at}</span></span>
            <span className={`text-[max(19px,min(1.05rem,6vw))] leading-tight ${now ? "font-extrabold text-ink" : "text-soft"}`}>{name}{done ? <span className="sr-only"> 마침</span> : null}</span>
          </li>
        );
      })}
    </ol>
  </div>
);
