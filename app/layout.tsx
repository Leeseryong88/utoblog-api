import Link from "next/link";
import { AccountLink } from "../components/AccountLink";
import { AdminLink } from "../components/AdminLink";
import { AuthSession } from "../components/AuthSession";
import "./globals.css";

export const metadata = {
  title: "유튜브 블로그 메이커",
  description: "유튜브 링크로 AI 글 초안과 장면 사진을 만들고, 앱에서 다듬어 네이버 블로그에 붙여넣으세요.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <AuthSession>
          <a className="skip-link" href="#main-content">본문으로 건너뛰기</a>
          <header className="site-header">
            <div className="wrap header-inner">
              <Link className="brand" href="/">
                <span className="brand-mark" aria-hidden="true"><span /></span>
                유튜브 블로그 메이커
              </Link>
              <nav className="header-nav" aria-label="주 메뉴">
                <Link className="header-link" href="/#features">주요 기능</Link>
                <Link className="header-link" href="/#sample">샘플 글</Link>
                <Link className="header-link" href="/guide">사용 가이드</Link>
                <AdminLink />
              </nav>
              <div className="header-account">
                <AccountLink className="header-link header-login" signedOutLabel="로그인" hideWhenSignedIn />
                <AccountLink className="button button-accent" signedOutLabel="회원가입" signedOutHref="/signup" />
              </div>
            </div>
          </header>
          {children}
          <footer className="wrap site-footer">
            <Link href="/">유튜브 블로그 메이커</Link>
            <nav aria-label="하단 메뉴">
              <Link href="/policies">약관 및 개인정보 안내</Link>
              <Link href="/guide">사용 가이드</Link>
              <Link href="/#faq">자주 묻는 질문</Link>
              <Link href="/#account">Windows 앱 다운로드</Link>
            </nav>
          </footer>
        </AuthSession>
      </body>
    </html>
  );
}
