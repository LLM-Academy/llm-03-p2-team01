import type { Metadata, Viewport } from "next";
import Shell from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = { title: "또봄", description: "만 65세 이상 어르신이 목소리로 이야기를 나누는 부산 이웃 서비스", icons: { icon: "/icon.png", apple: "/app-icon-192.png" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#faf8f3" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
