// 첫 운영자 초대 링크를 만든다. 회원의 링크는 운영자가 운영 화면에서 만든다.
// 쓰는 법: npm run invite -- "운영자 이름" [사이트 주소]
import { addInvite } from "../lib/invites.ts";
import { work } from "../lib/real.ts";
import { transact } from "../lib/state.ts";

const [label, site = "https://busan-ttobom.vercel.app"] = process.argv.slice(2);
if (!label?.trim()) { console.error('운영자 이름을 적어 주세요. 예: npm run invite -- "또봄 운영자"'); process.exit(1); }
const { token } = await transact(async () => addInvite(work.getStore().db, label.trim().slice(0, 20), "admin"));
console.log(`운영자 링크(본인만 쓰고 남에게 보내지 마세요):\n${site.replace(/\/+$/, "")}/in#${token}`);
