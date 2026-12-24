import { Listen } from "@/components/ui";
import { SCAMS } from "@/lib/scams";

export default function ScamPage() {
  return (
    <div className="page">
      <h1>사기 조심</h1>
      <p>돈이나 개인정보를 달라고 하면 먼저 끊고 물어보세요. 이미 돈을 보내셨다면 바로 전화하세요.</p>
      <div className="flex flex-wrap gap-3">
        <a className="btn main" href="tel:112">경찰 112</a>
        <a className="btn line" href="tel:1332">금융감독원 1332</a>
      </div>
      <section>
        {SCAMS.map((s) => (
          <article key={s.kind} className="item">
            <h2>{s.kind}</h2>
            <p>{s.text}</p>
            <Listen text={`${s.kind}. ${s.text}`} />
          </article>
        ))}
      </section>
      <p className="text-[.95rem] text-soft">금융위원회·금융감독원 안내와 정책브리핑을 바탕으로 쉽게 고쳐 썼어요. 2026년 12월 24일에 확인했어요.</p>
    </div>
  );
}
