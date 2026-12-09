"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GoogleAuthProvider, signInWithPopup, type User } from "firebase/auth";
import { useAuthSession } from "../../components/AuthSession";
import { clientAuth } from "../../lib/firebase-client";

type Destination = { kind: "web" } | { kind: "desktop"; port: number } | { kind: "invalid" };

function getDestination(): Destination {
  const port = new URLSearchParams(window.location.search).get("desktop_port");
  if (port === null) return { kind: "web" };
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) return { kind: "invalid" };
  return { kind: "desktop", port: Number(port) };
}

function loginError(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? error.code : "";
  switch (code) {
    case "auth/popup-blocked":
      return "브라우저에서 팝업을 허용한 뒤 다시 눌러 주세요.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "로그인 창이 닫혔습니다. 버튼을 눌러 다시 시도해 주세요.";
    case "auth/network-request-failed":
      return "인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
    case "auth/unauthorized-domain":
    case "auth/operation-not-allowed":
      return "이 주소에서 Google 로그인을 사용할 수 없습니다. 앱을 사용 중이면 앱에서 로그인을 다시 시작해 주세요.";
    case "auth/user-disabled":
      return "이 계정은 현재 사용할 수 없습니다. 다른 Google 계정을 선택해 주세요.";
    default:
      return "Google 로그인에 실패했습니다. 다시 시도하거나 다른 계정을 선택해 주세요.";
  }
}

export default function LoginPage() {
  const { status, user } = useAuthSession();
  const [destination, setDestination] = useState<Destination | null>(null);
  const [progress, setProgress] = useState<"popup" | "connecting" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setDestination(getDestination());
  }, []);

  function continueWith(account: User) {
    if (!destination || destination.kind === "invalid") return;
    setError("");
    setProgress("connecting");
    if (destination.kind === "desktop") {
      const callback = new URL(`http://127.0.0.1:${destination.port}/auth/done`);
      callback.hash = new URLSearchParams({ refreshToken: account.refreshToken }).toString();
      window.location.assign(callback);
    } else {
      window.location.replace("/account");
    }
  }

  async function login() {
    setError("");
    setProgress("popup");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      const credential = await signInWithPopup(clientAuth(), provider);
      continueWith(credential.user);
    } catch (error) {
      setError(loginError(error));
      setProgress(null);
    }
  }

  const isDesktop = destination?.kind === "desktop";
  const checking = status === "loading" || !destination;
  const invalid = destination?.kind === "invalid";

  return (
    <main className="wrap member-main" id="main-content" tabIndex={-1}>
      <Link className="back-link" href="/#account"><span aria-hidden="true">←</span> 시작 안내</Link>
      <div className="member-layout">
        <section className="member-card">
          <h1>{isDesktop ? "앱에 계정 연결" : "로그인 / 가입"}</h1>
          <p className="section-lead">Google 계정으로 시작하세요. 첫 로그인과 함께 회원가입이 완료됩니다.</p>

          {invalid ? (
            <p className="notice notice-error" role="alert">앱에서 연결 정보를 받지 못했습니다. 앱을 열고 로그인 버튼을 다시 눌러 주세요.</p>
          ) : status === "error" ? (
            <>
              <p className="notice notice-error" role="alert">로그인 기능을 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.</p>
              <button className="button button-primary" type="button" onClick={() => window.location.reload()}>새로고침</button>
            </>
          ) : (
            <>
              {user && (
                <div className="identity">
                  <div><span>연결할 계정</span><strong>{user.email || user.displayName || "Google 계정"}</strong></div>
                </div>
              )}
              <div className="member-actions">
                {user && (
                  <button className="button button-primary" type="button" disabled={checking || Boolean(progress)} onClick={() => continueWith(user)}>
                    {isDesktop ? "이 계정으로 앱 연결" : "이 계정으로 계속"}
                  </button>
                )}
                <button className={`button ${user ? "button-secondary" : "button-primary"}`} type="button" onClick={login} disabled={checking || Boolean(progress)}>
                  {user ? "다른 Google 계정으로 계속" : "Google로 시작하기"}
                </button>
              </div>
              <p className="form-status" role="status">
                {checking ? "로그인 상태를 확인하고 있습니다." : progress === "popup" ? "열린 Google 창에서 계정을 선택해 주세요." : progress === "connecting" ? "계정을 연결하고 있습니다." : ""}
              </p>
              {error && <p className="notice notice-error" role="alert">{error}</p>}
            </>
          )}
        </section>

        <aside className="member-guide">
          <h2>로그인 후에 할 일</h2>
          {isDesktop ? (
            <ol className="instruction-list">
              <li>이용 신청에 사용할 Google 계정을 선택하세요.</li>
              <li>연결 완료 안내가 나오면 브라우저 창을 닫고 앱으로 돌아가세요.</li>
              <li>이용 승인이 필요하면 앱에 표시된 안내를 따라 주세요.</li>
            </ol>
          ) : (
            <ol className="instruction-list">
              <li>내 이용 상태 화면에서 이용을 신청하세요.</li>
              <li>승인 후 Windows 앱에서 같은 계정으로 로그인하세요.</li>
              <li>앱에서 <strong>새 글쓰기</strong>를 눌러 첫 글을 만드세요.</li>
            </ol>
          )}
          <Link href="/#faq">로그인에 도움이 필요하세요? <span aria-hidden="true">↗</span></Link>
        </aside>
      </div>
    </main>
  );
}
