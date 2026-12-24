import { bandOf, yearsOf } from "./choose.ts";

// 가입 질문에 말로 하신 대답을 알아듣는다. 정해 둔 말만 찾고 AI를 쓰지 않는다.
export function nickOf(said: string): string {
  let t = said.replace(/[.,!?~]/g, " ").replace(/\s+/g, " ").trim();
  t = t.replace(/^(?:음|어|저기)\s+/, "").replace(/^(?:(?:제|내|저의|나의)\s*)?(?:별명은|이름은|저는|나는|전|난)\s+/, "").replace(/^그냥\s+/, "");
  const cut = /^(.+?)(이?)(?:라고|라꼬|라 ?카)(?:\s|불|해|하|$).*$/.exec(t);
  if (cut) t = cut[2] && cut[1].length > 1 ? cut[1] : cut[1] + cut[2];
  else t = t.replace(/(?:으로|로)\s*(?:불러|해|할게|부탁|하).*$/, "").replace(/\s*(?:이에요|이예요|예요|에요|입니다|이라예|라예|이야|불러.*)$/, "");
  return t.replace(/\s/g, "").slice(0, 10);
}

// yes가 null이면 알아듣지 못한 것이다. 예순다섯, 예순여섯은 세는나이일 수 있어 다시 여쭌다.
export function over65Of(said: string, year = new Date().getFullYear()): { yes: boolean | null; age: string } {
  const t = said.replace(/[.,!?]/g, " ").replace(/\s+/g, " ").trim();
  const born = /(?<!\d)(?:19)?([2-9]\d)\s*년\s*생/.exec(t);
  const years = yearsOf(t);
  const age = bandOf(years);
  if (/안 ?(?:넘|됐|되|돼)|아직|못 ?(?:넘|됐|되)|(?:^|\s)아니/.test(t)) return { yes: false, age: "" };
  if (/넘|이상|지났|지난/.test(t)) return { yes: true, age: years > 66 ? age : "" };
  if (born) {
    const gap = year - 1900 - Number(born[1]);
    return gap > 65 ? { yes: true, age: "" } : { yes: gap < 65 ? false : null, age: "" };
  }
  if (years) return years > 66 ? { yes: true, age } : { yes: years < 65 ? false : null, age: "" };
  return { yes: /(?:^|\s)(?:네|예|응|어|그래|그럼|맞|하모|당연|됐)/.test(t) ? true : null, age: "" };
}
