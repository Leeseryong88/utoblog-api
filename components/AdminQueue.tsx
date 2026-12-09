"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { useAuthSession } from "./AuthSession";

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Seoul",
});

type AccessRequest = {
  uid: string;
  email: string;
  name: string;
  requestedAt: string | null;
};

type QueuePage = {
  requests: AccessRequest[];
  nextCursor: string | null;
};

type QueueView =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; requests: AccessRequest[]; nextCursor: string | null };

async function errorDetail(response: Response, fallback: string) {
  const body = await response.json().catch(() => null);
  return typeof body?.detail === "string" ? body.detail : fallback;
}

async function loadQueue(user: User, after: string | null, signal?: AbortSignal): Promise<QueuePage> {
  const token = await user.getIdToken();
  const query = after ? `?after=${encodeURIComponent(after)}` : "";
  const response = await fetch(`/api/admin/access-requests${query}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal,
  });
  if (response.status === 401) throw new Error("로그인이 만료되었습니다. 다시 로그인해 주세요.");
  if (response.status === 403) throw new Error("이 계정에는 관리자 권한이 없습니다.");
  if (!response.ok) throw new Error(await errorDetail(response, "신청 목록을 불러오지 못했습니다."));
  return response.json();
}

function formatWhen(value: string | null) {
  if (!value) return "신청 시각 없음";
  const time = Date.parse(value);
  if (Number.isNaN(time)) return "신청 시각 없음";
  return dateFormat.format(new Date(time));
}

function Queue({ user }: { user: User }) {
  const [view, setView] = useState<QueueView>({ state: "loading" });
  const [refresh, setRefresh] = useState(0);
  const [days, setDays] = useState<Record<string, string>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"ok" | "error">("ok");

  useEffect(() => {
    const request = new AbortController();
    loadQueue(user, null, request.signal)
      .then((page) => setView({ state: "ready", requests: page.requests, nextCursor: page.nextCursor }))
      .catch((error: unknown) => {
        if (!request.signal.aborted) {
          setView({ state: "error", message: error instanceof Error ? error.message : "신청 목록을 불러오지 못했습니다." });
        }
      });
    return () => request.abort();
  }, [user, refresh]);

  function reload(keepMessage = false) {
    if (!keepMessage) setMessage("");
    setView({ state: "loading" });
    setRefresh((current) => current + 1);
  }

  async function loadMore() {
    if (view.state !== "ready" || !view.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setMessage("");
    try {
      const page = await loadQueue(user, view.nextCursor);
      setView((current) => {
        if (current.state !== "ready") return current;
        const seen = new Set(current.requests.map((item) => item.uid));
        return {
          state: "ready",
          requests: [...current.requests, ...page.requests.filter((item) => !seen.has(item.uid))],
          nextCursor: page.nextCursor,
        };
      });
    } catch (error) {
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "다음 신청을 불러오지 못했습니다.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function approve(item: AccessRequest) {
    if (!item.requestedAt) return;
    const parsed = Number(days[item.uid] ?? "30");
    if (!Number.isInteger(parsed) || parsed < 1) {
      setMessageTone("error");
      setMessage("이용 일수는 1 이상의 정수로 입력해 주세요.");
      return;
    }
    setBusyUid(item.uid);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/access-requests/${encodeURIComponent(item.uid)}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ requestedAt: item.requestedAt, days: parsed }),
      });
      if (response.status === 409) {
        setMessageTone("error");
        setMessage(await errorDetail(response, "신청이 변경되었습니다. 목록을 다시 확인합니다."));
        reload(true);
        return;
      }
      if (!response.ok) throw new Error(await errorDetail(response, "승인을 저장하지 못했습니다."));
      const saved = await response.json() as { expiresAt?: string | null };
      const who = item.name || item.email || "신청자";
      const until = saved.expiresAt ? `${formatWhen(saved.expiresAt)}까지` : "이용 기간이 저장되었습니다.";
      setMessageTone("ok");
      setMessage(`${who} 님에게 ${parsed}일 이용을 승인했습니다. ${until}`);
      setView((current) => current.state === "ready"
        ? { ...current, requests: current.requests.filter((entry) => entry.uid !== item.uid) }
        : current);
    } catch (error) {
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "승인을 저장하지 못했습니다.");
    } finally {
      setBusyUid(null);
    }
  }

  const requests = view.state === "ready" ? view.requests : [];

  return (
    <>
      <div className="member-actions queue-actions">
        <button className="button button-secondary" type="button" onClick={() => reload()} disabled={view.state === "loading" || Boolean(busyUid)}>
          목록 다시 불러오기
        </button>
      </div>
      {message && <p className={`notice ${messageTone === "error" ? "notice-error" : "notice-ok"}`} role={messageTone === "error" ? "alert" : "status"}>{message}</p>}
      {view.state === "loading" && <p className="notice" role="status">승인 대기 목록을 불러오고 있습니다.</p>}
      {view.state === "error" && <p className="notice notice-error" role="alert">{view.message}</p>}
      {view.state === "ready" && requests.length === 0 && <p className="notice" role="status">승인 대기 중인 신청이 없습니다.</p>}
      {requests.length > 0 && (
        <ul className="request-list">
          {requests.map((item) => {
            const value = days[item.uid] ?? "30";
            const pending = busyUid === item.uid;
            return (
              <li className="request-item" key={item.uid}>
                <h2>{item.name || item.email || "이름 없는 계정"}</h2>
                <p className="request-meta">{item.email || "이메일 없음"}</p>
                <p className="request-meta">
                  {item.requestedAt
                    ? <><time dateTime={item.requestedAt}>{formatWhen(item.requestedAt)}</time> 신청</>
                    : "신청 시각을 확인할 수 없습니다."}
                </p>
                {item.requestedAt ? (
                  <form className="approve-row" onSubmit={(event) => { event.preventDefault(); void approve(item); }}>
                    <label className="day-field" htmlFor={`days-${item.uid}`}>
                      이용 일수
                      <input
                        id={`days-${item.uid}`}
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        required
                        value={value}
                        disabled={Boolean(busyUid)}
                        onChange={(event) => setDays((current) => ({ ...current, [item.uid]: event.target.value }))}
                      />
                    </label>
                    <button className="button button-primary" type="submit" disabled={Boolean(busyUid)}>
                      {pending ? "승인 중…" : "승인"}
                    </button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {view.state === "ready" && view.nextCursor && (
        <div className="member-actions">
          <button className="button button-secondary" type="button" onClick={() => void loadMore()} disabled={loadingMore || Boolean(busyUid)}>
            {loadingMore ? "불러오는 중…" : "다음 신청 보기"}
          </button>
        </div>
      )}
    </>
  );
}

export function AdminQueue() {
  const { status, user, admin } = useAuthSession();

  return (
    <main className="wrap member-main" id="main-content" tabIndex={-1}>
      <Link className="back-link" href="/account"><span aria-hidden="true">←</span> 내 이용 상태</Link>
      <div className="member-layout">
        <section className="member-card">
          <h1>승인 대기</h1>
          <p className="section-lead">신청한 계정에 이용 일수를 입력하고 승인하세요. 기간은 승인한 시각부터 계산됩니다.</p>
          {status === "loading" ? (
            <p className="notice" role="status">로그인 상태를 확인하고 있습니다.</p>
          ) : status === "error" ? (
            <p className="notice notice-error" role="alert">계정을 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.</p>
          ) : !user ? (
            <>
              <p className="notice">관리자 계정으로 로그인한 뒤 신청 목록을 볼 수 있습니다.</p>
              <div className="member-actions"><Link className="button button-primary" href="/login">로그인 / 가입</Link></div>
            </>
          ) : !admin ? (
            <p className="notice notice-error" role="alert">이 계정에는 관리자 권한이 없습니다. 권한이 방금 부여되었다면 로그아웃한 뒤 다시 로그인해 주세요.</p>
          ) : (
            <Queue key={user.uid} user={user} />
          )}
        </section>
        <aside className="member-guide">
          <h2>승인할 때</h2>
          <ol className="instruction-list">
            <li>1일은 24시간입니다. 화면에 보이는 시각은 한국 시간입니다.</li>
            <li>이미 처리된 신청은 목록에서 빠집니다. 다시 신청하면 새 항목으로 나타납니다.</li>
            <li>승인한 계정은 Windows 앱에서 같은 Google 계정으로 로그인하면 글을 만들 수 있습니다.</li>
          </ol>
        </aside>
      </div>
    </main>
  );
}
