import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page">
      <h1>없는 화면이에요</h1>
      <p>주소가 바뀌었거나 지워진 화면이에요. 아래 버튼을 누르면 홈으로 가요.</p>
      <Link href="/" className="btn main big">홈으로 가기</Link>
    </div>
  );
}
