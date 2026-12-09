import type { Metadata } from "next";
import Link from "next/link";
import { PrivacyCopy, PrivacyOperationsCopy, TermsCopy } from "../../components/auth/RegistrationPolicy";
import { PRIVACY_VERSION, TERMS_VERSION } from "../../lib/registration";
import styles from "../../components/auth/auth.module.css";

export const metadata: Metadata = { title: "약관 및 개인정보 안내 | 유튜브 블로그 메이커" };

export default function PoliciesPage() {
  return (
    <main className={styles.page} id="main-content" tabIndex={-1}>
      <div className={`wrap ${styles.policyPage}`}>
        <Link className="back-link" href="/"><span aria-hidden="true">←</span> 서비스 소개</Link>
        <article className={styles.formCard}>
          <h1>약관 및 개인정보 안내</h1>
          <section id="terms">
            <h2>서비스 이용약관</h2>
            <p className={styles.lead}>버전 {TERMS_VERSION} · 게시일부터 적용</p>
            <TermsCopy />
          </section>
          <section id="privacy">
            <h2>개인정보 수집·이용 안내</h2>
            <p className={styles.lead}>버전 {PRIVACY_VERSION} · 게시일부터 적용</p>
            <PrivacyCopy />
            <PrivacyOperationsCopy />
          </section>
        </article>
      </div>
    </main>
  );
}
