// 가입 질문에 말로 하신 대답을 알아듣는다. 정해 둔 말만 찾고 AI를 쓰지 않는다.
export function nickOf(said: string): string {
  let t = said.replace(/[.,!?~]/g, " ").replace(/\s+/g, " ").trim();
  // "네, 있어요. 다들 순이라고 불러요"의 앞부분을 뗀다
  t = t.replace(/^(?:(?:음|어|저기|네|예|응|그럼요?|있어요|있습니다|있지요?|평소에는?|보통|다들|다|모두|(?:동네 )?사람들[이은]|친구들[이은]|남들[이은]|동네에서는?)\s+)+/, "").replace(/^(?:(?:제|내|저의|나의)\s*)?(?:별명은|이름은|저는|나는|전|난)\s+/, "").replace(/^그냥\s+/, "");
  const cut = /^(.+?)(이?)(?:라고|라꼬|라 ?카)(?:\s|불|해|하|$).*$/.exec(t);
  if (cut) t = cut[2] && cut[1].length > 1 ? cut[1] : cut[1] + cut[2];
  else t = t.replace(/(?:으로|로)\s*(?:불러|불려|불리|불립|해|할게|부탁|하).*$/, "").replace(/\s*(?:이에요|이예요|예요|에요|입니다|이라예|라예|이야|불러.*)$/, "");
  return t.replace(/\s/g, "").slice(0, 10);
}

// 별명이 있는지만 답하셨을 때. 이름까지 말씀하셨으면 null이다.
export function nickAnswer(said: string): "yes" | "no" | null {
  const t = said.replace(/[.,!?~]/g, " ").replace(/\s+/g, " ").trim();
  if (/라고|라꼬|불러|불려/.test(t)) return null;
  if (/없|모르|^(?:아니|아뇨|글쎄)/.test(t)) return "no";
  return /^(?:(?:네|예|응|그럼요?|물론이?지?요?|있어요|있습니다|있지요?|있죠|있는데요?|있긴 해요|별명이?)(?:\s+|$))+$/.test(t) ? "yes" : null;
}

const AGES: [RegExp, boolean][] = [
  [/(?:일흔|여든|아흔|칠십|팔십|구십|백\s*(?:살|세))/, true],
  [/(?:예순|육십)\s*(?:다섯|여섯|일곱|여덟|아홉|오|육|칠|팔|구)/, true],
  [/(?:예순|육십)\s*(?:하나|한|둘|두|셋|세|넷|네|일|이|삼|사|살|입|정도|쯤|$)/, false],
  [/(?:쉰|오십|마흔|사십|서른|삼십|스물|이십)/, false],
];
// 만 65세 이상인지. 네·아니요, 나이, 태어난 해로 답하셔도 알아듣는다. 분명하지 않으면 null이라 다시 여쭙는다.
export function over65Of(said: string, year: number): boolean | null {
  const t = said.replace(/[.,!?~]/g, " ").replace(/\s+/g, " ").trim();
  if (/(?:안|못)\s*(?:넘|되|된|됐|돼|지나|지났)|미만|아직이|이상이?\s*(?:아니|아닙|안)/.test(t)) return false;
  if (/넘|지났|이상이|이상입/.test(t)) return true;
  if (/아니|아뇨|아닙/.test(t)) return false;
  const born = /(\d{4}|\d{2})\s*년\s*생/.exec(t);
  if (born) { const age = year - (born[1].length === 2 ? 1900 + +born[1] : +born[1]); return age === 65 ? null : age > 65; } // 생일이 지났는지 알 수 없다
  // "예순여덟"을 "60여 달"이나 "688"처럼 잘못 받아 적을 때가 있다. 어르신을 돌려보내지 않게 다시 여쭙는다
  const age = /(?<!\d)(\d{2,3})(?!\d|\s*여)/.exec(t);
  if (age && +age[1] <= 120) return +age[1] >= 65;
  for (const [word, yes] of AGES) if (word.test(t)) return yes;
  return /^(?:네|예|응|그래|그럼|맞|당연|물론)/.test(t) ? true : null;
}

// 보관해도 되는지. 분명히 좋다고 하실 때만 true다. "네?"처럼 되묻거나 분명하지 않으면 null이다.
export function storeOf(said: string): boolean | null {
  if (/\?\s*$/.test(said)) return null;
  const t = said.replace(/[.,!~]/g, " ").replace(/\s+/g, " ").trim();
  if (/아니|아뇨|아닙|싫|(?:^|\s)안\s*(?:돼|되|됩|할|해|하)|않|말아|말고|하지\s*마|지\s*마세요|됐어|됐습|동의\s*(?:안|못)|남기지|필요\s*없/.test(t)) return false;
  if (/모르|글쎄|나중|생각/.test(t)) return null;
  return /^(?:네|예|응|그래|그럼|그러|그렇게|좋아|좋습|동의|맡아|보관해|해\s*(?:주|도)|돼요|됩니다|당연|물론)/.test(t) ? true : null;
}

// 가입 대화에서 질문의 답이 아닌 부탁. 다시 들려 달라거나, 가입하지 않고 둘러보겠다는 말씀이다.
export function wants(said: string): "again" | "browse" | null {
  if (said.length > 25) return null; // 긴 말씀은 이야기 중에 나온 낱말로 본다
  if (/다시\s*(?:한\s*번\s*)?(?:말|들려|얘기|이야기|물어|읽)|뭐라(?:고|꼬)|못\s*들었|안\s*들려/.test(said)) return "again";
  return /둘러\s*(?:보|볼|봐)|가입.*(?:안|않|싫)/.test(said) ? "browse" : null;
}
// "별명이 틀렸어요"처럼 앞에서 적은 것을 고치자고 하시면 그 질문의 차례를 준다.
const PARTS: [RegExp, number][] = [[/친구/, 4], [/별명|이름/, 1], [/좋아하는|취미/, 2], [/사는|동네|주소|지역/, 3], [/나이/, 0]];
export function fixOf(said: string): number | null {
  if (said.length > 25 || !/아니[에예야라]|아닌데|아닙|안\s*맞|틀[리렸린]|고치|고칠|고쳐|바꾸|바꿔|바꿀|잘못/.test(said)) return null;
  return PARTS.find(([re]) => re.test(said))?.[1] ?? null;
}
