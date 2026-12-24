import type { Metadata, Viewport } from "next";
import Shell from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = { title: "온기마실", description: "만 65세 이상 어르신이 목소리로 고민을 나누는 부산 사랑방", icons: "/icon.svg" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0c4a60" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
