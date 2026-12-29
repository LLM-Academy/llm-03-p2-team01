// 가입 질문에 말로 하신 대답을 알아듣는다. 정해 둔 말만 찾고 AI를 쓰지 않는다.
export function nickOf(said: string): string {
  let t = said.replace(/[.,!?~]/g, " ").replace(/\s+/g, " ").trim();
  t = t.replace(/^(?:음|어|저기)\s+/, "").replace(/^(?:(?:제|내|저의|나의)\s*)?(?:별명은|이름은|저는|나는|전|난)\s+/, "").replace(/^그냥\s+/, "");
  const cut = /^(.+?)(이?)(?:라고|라꼬|라 ?카)(?:\s|불|해|하|$).*$/.exec(t);
  if (cut) t = cut[2] && cut[1].length > 1 ? cut[1] : cut[1] + cut[2];
  else t = t.replace(/(?:으로|로)\s*(?:불러|해|할게|부탁|하).*$/, "").replace(/\s*(?:이에요|이예요|예요|에요|입니다|이라예|라예|이야|불러.*)$/, "");
  return t.replace(/\s/g, "").slice(0, 10);
}
