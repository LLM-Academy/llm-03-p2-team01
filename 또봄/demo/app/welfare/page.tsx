import { redirect } from "next/navigation";

// 복지 소식은 편지함의 알리미로 옮겼다. 예전 주소로 들어와도 볼 수 있게 한다.
export default function OldWelfarePage() {
  redirect("/letters/welfare");
}
