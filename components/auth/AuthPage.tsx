"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GoogleAuthProvider, signInWithPopup, type User } from "firebase/auth";
import { useAuthSession } from "../AuthSession";
import { clientAuth } from "../../lib/firebase-client";
import type { RegistrationInput } from "../../lib/registration";
import { SignupDialog } from "./SignupDialog";
import styles from "./auth.module.css";

type Destination = { kind: "web" } | { kind: "desktop"; port: number } | { kind: "invalid" };
type Progress = "google" | "checking" | "saving" | "redirecting";

function getDestination(): Destination {
  const port = new URLSearchParams(window.location.search).get("desktop_port");
  if (port === null) return { kind: "web" };
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) return { kind: "invalid" };
  return { kind: "desktop", port: Number(port) };
}

function googleError(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? error.code : "";
  switch (code) {
    case "auth/popup-blocked":
      return "Google 로그인 창이 차단됐어요. 브라우저에서 팝업을 허용하고 다시 시도해 주세요.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google 로그인 창이 닫혔어요. 준비되면 다시 시도해 주세요.";
    case "auth/network-request-failed":
      return "인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
    case "auth/unauthorized-domain":
    case "auth/operation-not-allowed":
      return "이 주소에서 Google 로그인을 사용할 수 없어요. 앱에서 연결 중이라면 앱의 로그인 버튼으로 다시 시작해 주세요.";
    case "auth/user-disabled":
      return "이 Google 계정으로 로그인할 수 없어요. 다른 계정을 선택해 주세요.";
    default:
      return "Google 로그인에 실패했어요. 다시 시도하거나 다른 계정을 선택해 주세요.";
  }
}

async function chooseGoogleAccount() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const { user } = await signInWithPopup(clientAuth(), provider);
    return user;
  } catch (error) {
    throw new Error(googleError(error));
  }
}

async function memberRequest(account: User, input?: RegistrationInput) {
  const token = await account.getIdToken();
  const response = await fetch(input ? "/api/membership" : "/api/pass", {
    method: input ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(input && { "Content-Type": "application/json" }),
    },
    body: input ? JSON.stringify(input) : undefined,
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || typeof payload?.registered !== "boolean") {
    throw new Error(typeof payload?.detail === "string" ? payload.detail : "계정 상태를 확인하지 못했어요. 다시 시도해 주세요.");
  }
  return payload.registered as boolean;
}

const progressCopy: Record<Progress, string> = {
  google: "열린 Google 창에서 계정을 선택해 주세요.",
  checking: "가입 상태를 확인하고 있습니다.",
  saving: "가입 정보를 저장하고 있습니다.",
  redirecting: "계정을 연결하고 있습니다.",
};

export function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const { status, user } = useAuthSession();
  const [destination, setDestination] = useState<Destination | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const [registration, setRegistration] = useState<{ account: User | null } | null>(null);
  const [signupError, setSignupError] = useState("");

  useEffect(() => setDestination(getDestination()), []);

  const isSignup = mode === "signup";
  const isDesktop = destination?.kind === "desktop";
  const checking = status === "loading" || !destination;
  const busy = Boolean(progress);
  const portQuery = isDesktop ? `?desktop_port=${destination.port}` : "";

  function forward(account: User) {
    if (!destination || destination.kind === "invalid") return;
    if (clientAuth().currentUser?.uid !== account.uid) {
      throw new Error("로그인한 계정이 변경됐어요. 사용할 계정으로 다시 시작해 주세요.");
    }
    setProgress("redirecting");
    if (destination.kind === "desktop") {
      const callback = new URL(`http://127.0.0.1:${destination.port}/auth/done`);
      callback.hash = new URLSearchParams({ refreshToken: account.refreshToken }).toString();
      window.location.assign(callback);
    } else {
      window.location.replace("/account");
    }
  }

  async function identify(selectGoogle: boolean) {
    setError("");
    setSignupError("");
    if (!selectGoogle && !user) {
      setRegistration({ account: null });
      return;
    }

    setProgress(selectGoogle ? "google" : "checking");
    try {
      const account = selectGoogle ? await chooseGoogleAccount() : user;
      if (!account) return;
      setProgress("checking");
      if (await memberRequest(account)) {
        forward(account);
        return;
      }
      setRegistration({ account });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "계정을 확인하지 못했어요. 다시 시도해 주세요.");
    }
    setProgress(null);
  }

  async function submitSignup(input: RegistrationInput) {
    setSignupError("");
    let account = registration?.account;
    try {
      if (!account || clientAuth().currentUser?.uid !== account.uid) {
        setProgress("google");
        account = await chooseGoogleAccount();
        setRegistration({ account });
      }
      setProgress("saving");
      await memberRequest(account, input);
      forward(account);
    } catch (caught) {
      setSignupError(caught instanceof Error ? caught.message : "회원가입을 완료하지 못했어요. 다시 시도해 주세요.");
      setProgress(null);
    }
  }

  return (
    <main className={styles.page} id="main-content" tabIndex={-1}>
      <div className={`wrap ${styles.inner}`}>
        <Link className="back-link" href="/"><span aria-hidden="true">←</span> 서비스 소개</Link>
        <div className={styles.layout}>
          <section className={styles.formCard} aria-labelledby="auth-title">
            <h1 id="auth-title">{isSignup ? "회원가입" : isDesktop ? "앱에 계정 연결" : "로그인"}</h1>
            <p className={styles.lead}>
              {isSignup
                ? "표시 이름과 필수 항목을 확인하고 Google 계정으로 가입하세요."
                : isDesktop
                  ? "크레딧 신청에 사용할 Google 계정을 Windows 앱에 연결하세요."
                  : "Google 계정으로 로그인하고 이용 상태를 확인하세요."}
            </p>

            {destination?.kind === "invalid" ? (
              <p className={styles.error} role="alert">앱 연결 정보가 올바르지 않아요. Windows 앱에서 로그인 버튼을 다시 눌러 주세요.</p>
            ) : status === "error" ? (
              <>
                <p className={styles.error} role="alert">로그인을 불러오지 못했어요. 새로고침하고 다시 시도해 주세요.</p>
                <button className={styles.fullButton + " button button-paper"} type="button" onClick={() => window.location.reload()}>새로고침</button>
              </>
            ) : (
              <>
                {user && (
                  <div className={styles.identity}>
                    <span>연결할 Google 계정</span>
                    <strong>{user.email || user.displayName || "Google 계정"}</strong>
                  </div>
                )}
                <div className={styles.controls}>
                  {(isSignup || user) && (
                    <button className="button button-accent" type="button" disabled={checking || busy} onClick={() => void identify(false)}>
                      {isSignup ? "가입 시작하기" : isDesktop ? "이 계정으로 앱 연결" : "이 계정으로 계속"}
                    </button>
                  )}
                  {(!isSignup || user) && (
                    <button className={`button ${user ? "button-paper" : "button-accent"}`} type="button" disabled={checking || busy} onClick={() => void identify(true)}>
                      {user ? "다른 Google 계정 사용" : "Google로 로그인"}
                    </button>
                  )}
                </div>
                <p className={styles.status} role="status">
                  {registration ? "" : checking ? "로그인 상태를 확인하고 있습니다." : progress ? progressCopy[progress] : ""}
                </p>
                {error && <p className={styles.error} role="alert">{error}</p>}
                <p className={styles.switchMode}>
                  {isSignup ? "이미 가입하셨나요?" : "처음 오셨나요?"}{" "}
                  <Link href={`${isSignup ? "/login" : "/signup"}${portQuery}`}>{isSignup ? "로그인" : "회원가입"}</Link>
                </p>
              </>
            )}
            <Link className={styles.help} href="/guide#faq">도움말 보기 <span aria-hidden="true">↗</span></Link>
          </section>
          <aside className={styles.preview}>
            <div className={styles.previewCopy}>
              <h2>{isDesktop ? "같은 계정으로 앱에서 이어서" : "유튜브 영상 한 편, 블로그 글 한 편."}</h2>
              <p>{isDesktop ? "연결이 완료되면 이 창을 닫고 앱으로 돌아가세요." : "가입한 뒤 크레딧을 신청하면, 지급 후 Windows 앱에서 첫 글을 만들 수 있어요."}</p>
            </div>
            <Image
              src="/illustrations/product-hero.webp"
              alt=""
              width={1440}
              height={1080}
              sizes="(max-width: 740px) calc(100vw - 32px), 535px"
            />
          </aside>
        </div>
      </div>
      {registration && (
        <SignupDialog
          email={registration.account?.email}
          suggestedName={registration.account?.displayName}
          progress={progress ? progressCopy[progress] : ""}
          error={signupError}
          onClose={() => setRegistration(null)}
          onSubmit={submitSignup}
        />
      )}
    </main>
  );
}
