export const metadata = {
  title: "utoblog API",
  description: "유튜브 영상을 블로그 구조로 바꾸는 API",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
