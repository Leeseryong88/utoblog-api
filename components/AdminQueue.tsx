"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import { useAuthSession } from "./AuthSession";

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Seoul",
});

type Member = {
  uid: string;
  email: string;
  name: string;
  credits: number;
  requestStatus: "pending" | "approved" | null;
  requestedAt: string | null;
  requestedCredits: number | null;
  legacyActive?: boolean;
};

type QueuePage = {
  requests: Member[];
  nextCursor: string | null;
};

type QueueView =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; requests: Member[]; nextCursor: string | null };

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

function parseCount(value: string) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

function Queue({ user }: { user: User }) {
  const [view, setView] = useState<QueueView>({ state: "loading" });
  const [refresh, setRefresh] = useState(0);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"ok" | "error">("ok");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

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

  async function search(event: FormEvent) {
    event.preventDefault();
    const keyword = query.trim();
    if (keyword.length < 2) {
      setMessageTone("error");
      setMessage("검색어는 2자 이상 입력해 주세요.");
      return;
    }
    setSearching(true);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/users?q=${encodeURIComponent(keyword)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await errorDetail(response, "사용자를 검색하지 못했습니다."));
      const body = await response.json() as { users?: Member[] };
      setResults(Array.isArray(body.users) ? body.users : []);
      setSearched(true);
    } catch (error) {
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "사용자를 검색하지 못했습니다.");
    } finally {
      setSearching(false);
    }
  }

  async function grant(item: Member, fromQueue: boolean) {
    const fieldId = fromQueue ? `queue-credits-${item.uid}` : `search-credits-${item.uid}`;
    const parsed = parseCount(amounts[fieldId] ?? (fromQueue ? String(item.requestedCredits || 100) : "100"));
    if (!parsed) {
      setMessageTone("error");
      setMessage("횟수는 1 이상의 정수로 입력해 주세요.");
      return;
    }
    if (fromQueue && !item.requestedAt) return;
    setBusyUid(item.uid);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(
        fromQueue
          ? `/api/admin/access-requests/${encodeURIComponent(item.uid)}/approve`
          : `/api/admin/users/${encodeURIComponent(item.uid)}/credits`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(fromQueue
            ? { requestedAt: item.requestedAt, credits: parsed }
            : { credits: parsed }),
        },
      );
      if (response.status === 409) {
        setMessageTone("error");
        setMessage(await errorDetail(response, "신청이 변경되었습니다. 목록을 다시 확인합니다."));
        reload(true);
        return;
      }
      if (!response.ok) throw new Error(await errorDetail(response, "횟수를 지급하지 못했습니다."));
      const saved = await response.json() as { credits?: number };
      const who = item.name || item.email || "사용자";
      const left = typeof saved.credits === "number" ? ` 남은 횟수는 ${saved.credits}회입니다.` : "";
      setMessageTone("ok");
      setMessage(`${who} 님에게 ${parsed}회를 지급했습니다.${left}`);
      if (fromQueue) {
        setView((current) => current.state === "ready"
          ? { ...current, requests: current.requests.filter((entry) => entry.uid !== item.uid) }
          : current);
        setResults((current) => current.map((entry) => entry.uid === item.uid
          ? { ...entry, credits: typeof saved.credits === "number" ? saved.credits : entry.credits + parsed, requestStatus: "approved", requestedAt: null, requestedCredits: null }
          : entry));
      } else {
        setResults((current) => current.map((entry) => entry.uid === item.uid
          ? { ...entry, credits: typeof saved.credits === "number" ? saved.credits : entry.credits + parsed }
          : entry));
      }
    } catch (error) {
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "횟수를 지급하지 못했습니다.");
    } finally {
      setBusyUid(null);
    }
  }

  const requests = view.state === "ready" ? view.requests : [];

  function countField(item: Member, fallback: string, fieldId: string) {
    const value = amounts[fieldId] ?? fallback;
    return (
      <label className="day-field" htmlFor={fieldId}>
        지급 횟수
        <input
          id={fieldId}
          type="number"
          min={1}
          max={100000}
          step={1}
          inputMode="numeric"
          required
          value={value}
          disabled={Boolean(busyUid)}
          onChange={(event) => setAmounts((current) => ({ ...current, [fieldId]: event.target.value }))}
        />
      </label>
    );
  }

  return (
    <>
      <form className="search-row" onSubmit={(event) => { void search(event); }}>
        <label className="search-field" htmlFor="member-search">
          사용자 검색
          <input
            id="member-search"
            type="search"
            value={query}
            placeholder="이메일, 표시 이름, 사용자 ID"
            disabled={Boolean(busyUid)}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button className="button button-secondary" type="submit" disabled={searching || Boolean(busyUid)}>
          {searching ? "검색 중…" : "검색"}
        </button>
      </form>
      {message && <p className={`notice ${messageTone === "error" ? "notice-error" : "notice-ok"}`} role={messageTone === "error" ? "alert" : "status"}>{message}</p>}
      {searched && results.length === 0 && <p className="notice" role="status">일치하는 사용자가 없습니다.</p>}
      {results.length > 0 && (
        <ul className="request-list">
          {results.map((item) => {
            const pending = busyUid === item.uid;
            return (
              <li className="request-item" key={item.uid}>
                <h2>{item.name || item.email || "이름 없는 계정"}</h2>
                <p className="request-meta">{item.email || "이메일 없음"}</p>
                <p className="request-meta">남은 횟수 {item.credits}회</p>
                {item.requestStatus === "pending" && (
                  <p className="request-meta">
                    횟수 신청이 대기 중입니다.
                    {item.requestedCredits ? ` 신청 ${item.requestedCredits}회.` : ""}
                    {" "}아래 신청 목록에서 지급하면 대기가 함께 끝납니다.
                  </p>
                )}
                {item.legacyActive && item.credits < 1 && (
                  <p className="request-meta">이전에 기간으로 이용 중이었습니다. 글을 쓰려면 횟수를 지급해야 합니다.</p>
                )}
                <form className="approve-row" onSubmit={(event) => { event.preventDefault(); void grant(item, false); }}>
                  {countField(item, "100", `search-credits-${item.uid}`)}
                  <button className="button button-primary" type="submit" disabled={Boolean(busyUid)}>
                    {pending ? "지급 중…" : "횟수 추가"}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="queue-title">횟수 신청</h2>
      <div className="member-actions queue-actions">
        <button className="button button-secondary" type="button" onClick={() => reload()} disabled={view.state === "loading" || Boolean(busyUid)}>
          목록 다시 불러오기
        </button>
      </div>
      {view.state === "loading" && <p className="notice" role="status">신청 목록을 불러오고 있습니다.</p>}
      {view.state === "error" && <p className="notice notice-error" role="alert">{view.message}</p>}
      {view.state === "ready" && requests.length === 0 && <p className="notice" role="status">대기 중인 횟수 신청이 없습니다.</p>}
      {requests.length > 0 && (
        <ul className="request-list">
          {requests.map((item) => {
            const pending = busyUid === item.uid;
            const fallback = String(item.requestedCredits || 100);
            return (
              <li className="request-item" key={item.uid}>
                <h2>{item.name || item.email || "이름 없는 계정"}</h2>
                <p className="request-meta">{item.email || "이메일 없음"}</p>
                <p className="request-meta">남은 횟수 {item.credits}회{item.requestedCredits ? ` · ${item.requestedCredits}회 신청` : ""}</p>
                <p className="request-meta">
                  {item.requestedAt
                    ? <><time dateTime={item.requestedAt}>{formatWhen(item.requestedAt)}</time> 신청</>
                    : "신청 시각을 확인할 수 없습니다."}
                </p>
                {item.legacyActive && item.credits < 1 && (
                  <p className="request-meta">이전에 기간으로 이용 중이었습니다. 지급한 횟수부터 글을 쓸 수 있습니다.</p>
                )}
                {item.requestedAt ? (
                  <form className="approve-row" onSubmit={(event) => { event.preventDefault(); void grant(item, true); }}>
                    {countField(item, fallback, `queue-credits-${item.uid}`)}
                    <button className="button button-primary" type="submit" disabled={Boolean(busyUid)}>
                      {pending ? "지급 중…" : "지급"}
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
          <h1>사용 횟수</h1>
          <p className="section-lead">사용자를 찾아 크레딧을 더하거나, 신청한 크레딧을 지급하세요. 새 글은 영상 길이에 따라 20에서 150크레딧이 빠집니다.</p>
          {status === "loading" ? (
            <p className="notice" role="status">로그인 상태를 확인하고 있습니다.</p>
          ) : status === "error" ? (
            <p className="notice notice-error" role="alert">계정을 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.</p>
          ) : !user ? (
            <>
              <p className="notice">관리자 계정으로 로그인한 뒤 횟수를 관리할 수 있습니다.</p>
              <div className="member-actions"><Link className="button button-primary" href="/login">로그인</Link></div>
            </>
          ) : !admin ? (
            <p className="notice notice-error" role="alert">이 계정에는 관리자 권한이 없습니다. 권한이 방금 부여되었다면 로그아웃한 뒤 다시 로그인해 주세요.</p>
          ) : (
            <Queue key={user.uid} user={user} />
          )}
        </section>
        <aside className="member-guide">
          <h2>지급할 때</h2>
          <ol className="instruction-list">
            <li>검색은 이메일, 표시 이름, 사용자 ID와 맞춰 찾습니다.</li>
            <li>신청 목록에서 지급하면 대기 상태가 끝납니다. 검색에서 추가하면 대기 중인 신청은 그대로 남습니다.</li>
            <li>이전에 기간으로 쓰던 계정도 횟수를 받아야 새 글을 쓸 수 있습니다.</li>
          </ol>
        </aside>
      </div>
    </main>
  );
}
