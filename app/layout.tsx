import "./globals.css";

export const metadata = {
  title: "유튜브 블로그 메이커 사용설명서",
  description: "유튜브 영상 주소로 블로그 글과 장면 사진을 만드는 프로그램의 사용 방법",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
