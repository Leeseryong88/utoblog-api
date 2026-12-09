import Link from "next/link";
import { AccountLink } from "../components/AccountLink";
import { AdminLink } from "../components/AdminLink";
import { AuthSession } from "../components/AuthSession";
import { DownloadButton } from "../components/DownloadButton";
import "./globals.css";

export const metadata = {
  title: "유튜브 블로그 메이커",
  description: "유튜브 영상으로 블로그 글과 장면 사진을 만드는 Windows 앱의 사용 안내와 이용 신청",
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
                <Link className="guide-link" href="/#start">사용 안내</Link>
                <AdminLink />
                <DownloadButton className="button button-header" label="다운로드" loggedOutLabel="다운로드" loadingLabel="다운로드" />
                <AccountLink className="button button-header" />
              </nav>
            </div>
          </header>
          {children}
          <footer className="wrap site-footer">
            <Link href="/">유튜브 블로그 메이커</Link>
            <Link href="/#faq">자주 묻는 질문</Link>
          </footer>
        </AuthSession>
      </body>
    </html>
  );
}
