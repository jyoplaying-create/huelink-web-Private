import type { Metadata } from "next";
import { Noto_Sans_KR, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Noto_Sans_KR({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "HUELINK · NCS ⇆ Munsell Converter",
  description:
    "삼화페인트 950칩 실측값 기반 NCS·먼셀·HEX·RGB 무료 변환기. 한국 디자이너를 위한 색채 코드 도구.",
  keywords: ["NCS", "먼셀", "Munsell", "색채변환", "색채심의", "삼화페인트", "공동주택"],
  authors: [{ name: "HUELINK" }],
  openGraph: {
    title: "HUELINK · NCS ⇆ Munsell Converter",
    description: "삼화페인트 950칩 기반 무료 색채 코드 변환기",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${sans.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-display font-sans">
        {children}
      </body>
    </html>
  );
}
