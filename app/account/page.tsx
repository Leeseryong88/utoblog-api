"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signOut, type User } from "firebase/auth";
import { useAuthSession } from "../../components/AuthSession";
import { DownloadButton } from "../../components/DownloadButton";
import { clientAuth } from "../../lib/firebase-client";
import type { PassStatus } from "../../lib/access";

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Seoul",
});

type StatusView = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; pass: PassStatus };

async function errorDetail(response: Response, fallback: string) {
  const body = await response.json().catch(() => null);
  return typeof body?.detail === "string" ? body.detail : fallback;
}

async function fetchStatus(user: User, signal?: AbortSignal, credits?: number): Promise<PassStatus> {
  const token = await user.getIdToken();
  const response = await fetch(credits ? "/api/pass/request" : "/api/pass", {
    method: credits ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(credits ? { "Content-Type": "application/json" } : {}),
    },
    body: credits ? JSON.stringify({ credits }) : undefined,
    cache: "no-store",
    signal,
  });
  if (response.status === 401) throw new Error("로그인이 만료되었습니다. 로그아웃한 뒤 다시 로그인해 주세요.");
  if (!response.ok) {
    throw new Error(await errorDetail(
      response,
      credits ? "크레딧 신청 결과를 확인하지 못했습니다. 상태를 다시 확인해 주세요." : "이용 상태를 불러오지 못했습니다. 다시 시도해 주세요.",
    ));
  }
  return response.json();
}

function AccessStatus({ user }: { user: User }) {
  const [view, setView] = useState<StatusView>({ state: "loading" });
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState<"applying" | "signing-out" | null>(null);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);
  const [requestCount, setRequestCount] = useState("100");

  useEffect(() => {
    const request = new AbortController();
    fetchStatus(user, request.signal)
      .then((pass) => setView({ state: "ready", pass }))
      .catch((error: unknown) => {
        if (!request.signal.aborted) {
          setView({ state: "error", message: error instanceof Error ? error.message : "이용 상태를 불러오지 못했습니다." });
        }
      });
    return () => request.abort();
  }, [user, refresh]);

  function reload() {
    setView({ state: "loading" });
    setRefresh((current) => current + 1);
  }

  async function apply() {
    const credits = Number(requestCount);
    if (!Number.isInteger(credits) || credits < 20 || credits > 100000) {
      setMessageError(true);
      setMessage("신청 크레딧은 20 이상 100000 이하의 정수로 입력해 주세요.");
      return;
    }
    setBusy("applying");
    setMessage("");
    try {
      const pass = await fetchStatus(user, undefined, credits);
      setView({ state: "ready", pass });
      setMessageError(false);
      setMessage("크레딧 신청을 접수했습니다.");
    } catch (error) {
      setMessageError(true);
      setMessage(error instanceof Error ? error.message : "크레딧 신청 결과를 확인하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }

  async function logout() {
    setBusy("signing-out");
    setMessageError(false);
    setMessage("");
    try {
      await signOut(clientAuth());
    } catch {
      setMessageError(true);
      setMessage("로그아웃에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(null);
    }
  }

  const pass = view.state === "ready" ? view.pass : null;
  const pending = pass?.requestStatus === "pending";
  const mayApply = pass?.registered && !pending;
  const heading = !pass ? "" : pass.credits > 0
    ? `남은 ${pass.credits.toLocaleString("ko-KR")}크레딧`
    : pending ? "크레딧 신청 대기 중" : "크레딧이 없습니다";

  return (
    <>
      <div className="identity">
        <div>
          <span>로그인한 계정</span>
          <strong>{pass?.name || user.displayName || "Google 계정"}</strong>
          {user.email && <span>{user.email}</span>}
        </div>
        <button className="text-button" type="button" disabled={Boolean(busy)} onClick={logout}>{busy === "signing-out" ? "로그아웃 중…" : "로그아웃"}</button>
      </div>
      {message && <p className={`notice ${messageError ? "notice-error" : "notice-ok"}`} role={messageError ? "alert" : "status"}>{message}</p>}

      {view.state === "loading" && <p className="notice" role="status">이용 상태를 확인하고 있습니다.</p>}
      {view.state === "error" && <p className="notice notice-error" role="alert">{view.message}</p>}
      {pass && !pass.registered && (
        <div className="status-card">
          <h2>가입을 완료해 주세요</h2>
          <p>표시 이름과 필수 동의를 등록하면 크레딧을 신청하고 설치 파일을 받을 수 있어요.</p>
          <div className="member-actions"><Link className="button button-accent" href="/signup">회원가입 완료하기</Link></div>
        </div>
      )}
      {pass?.registered && (
        <div className={`status-card ${pass.credits > 0 ? "status-active" : pending ? "status-pending" : ""}`} role="status">
          <h2>{heading}</h2>
          <p>새 글이 완성되면 영상 길이에 따라 20에서 150크레딧이 빠집니다. 구간은 <Link href="/guide#credits">사용 가이드</Link>에 있습니다. 문단을 다시 쓰거나 사진을 고치는 데는 크레딧이 들지 않습니다.</p>
          {pass.credits > 0 ? (
            <p>Windows 앱에서 위 계정으로 새 글을 만들 수 있습니다.</p>
          ) : pending ? (
            <p>
              {pass.requestedCredits ? `${pass.requestedCredits.toLocaleString("ko-KR")}크레딧 ` : ""}신청이 접수되었습니다. 관리자가 지급하면 남은 크레딧이 늘어납니다.
              {pass.requestedAt && <> 신청일 <time dateTime={pass.requestedAt}>{dateFormat.format(new Date(pass.requestedAt))}</time></>}
            </p>
          ) : (
            <p>크레딧을 신청하면 관리자가 확인한 뒤 지급합니다.</p>
          )}
          {pass.credits > 0 && pending && (
            <p>
              {pass.requestedCredits ? `${pass.requestedCredits.toLocaleString("ko-KR")}크레딧 ` : ""}추가 신청이 대기 중입니다.
              {pass.requestedAt && <> 신청일 <time dateTime={pass.requestedAt}>{dateFormat.format(new Date(pass.requestedAt))}</time></>}
            </p>
          )}
        </div>
      )}

      <div className="account-tools">
        {pass?.registered && <DownloadButton className="button button-secondary" />}
        {mayApply && (
          <form className="credit-form" onSubmit={(event) => { event.preventDefault(); void apply(); }}>
            <label className="day-field" htmlFor="request-credits">
              신청 크레딧
              <input
                id="request-credits"
                type="number"
                min={20}
                max={100000}
                step={1}
                inputMode="numeric"
                required
                value={requestCount}
                disabled={Boolean(busy)}
                onChange={(event) => setRequestCount(event.target.value)}
              />
            </label>
            <button className="button button-primary" type="submit" disabled={Boolean(busy)}>
              {busy === "applying" ? "신청 중…" : "크레딧 신청하기"}
            </button>
          </form>
        )}
        {(pass?.registered || view.state === "error") && (
          <button className="button button-secondary" type="button" onClick={reload} disabled={Boolean(busy)}>상태 다시 확인</button>
        )}
        {pass && pass.credits > 0 && <Link className="button button-primary" href="/guide#start">첫 글 만들기 안내</Link>}
      </div>
    </>
  );
}

export default function AccountPage() {
  const { status, user, admin } = useAuthSession();

  return (
    <main className="wrap member-main" id="main-content" tabIndex={-1}>
      <Link className="back-link" href="/guide#account"><span aria-hidden="true">←</span> 시작 안내</Link>
      <div className="member-layout">
        <section className="member-card">
          <h1>내 이용 상태</h1>
          {admin && <p className="section-lead"><Link href="/admin">회원 관리</Link></p>}
          {status === "loading" ? (
            <p className="notice" role="status">로그인 상태를 확인하고 있습니다.</p>
          ) : status === "error" ? (
            <p className="notice notice-error" role="alert">계정을 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.</p>
          ) : user ? (
            <AccessStatus key={user.uid} user={user} />
          ) : (
            <>
              <p className="section-lead">Google로 로그인하면 남은 크레딧을 보거나 크레딧을 신청할 수 있습니다.</p>
              <div className="member-actions">
                <Link className="button button-accent" href="/login">로그인</Link>
                <Link className="button button-paper" href="/signup">회원가입</Link>
              </div>
            </>
          )}
        </section>

        <aside className="member-guide">
          <h2>크레딧 신청 안내</h2>
          <ol className="instruction-list">
            <li>앱에서 사용할 Google 계정으로 필요한 크레딧을 신청하세요.</li>
            <li>관리자가 지급하면 이 화면에 남은 크레딧이 표시됩니다. 영상 길이별 소모량은 <Link href="/guide#credits">사용 가이드</Link>에 있습니다.</li>
            <li>Windows 앱에서 같은 계정으로 로그인하세요. 크레딧이 반영되지 않으면 <strong>다시 확인</strong>을 누르세요.</li>
          </ol>
          <Link href="/guide#faq">자주 묻는 질문 <span aria-hidden="true">↗</span></Link>
        </aside>
      </div>
    </main>
  );
}
