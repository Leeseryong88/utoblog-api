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
  const [members, setMembers] = useState<Member[]>([]);
  const [memberCursor, setMemberCursor] = useState<string | null>(null);
  const [memberHistory, setMemberHistory] = useState<Array<string | null>>([null]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersFailed, setMembersFailed] = useState(false);
  const [listMode, setListMode] = useState<"all" | "search">("all");
  const [searching, setSearching] = useState(false);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [grantAmount, setGrantAmount] = useState("100");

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
    void openMembers(null, [null]);
  }

  async function openMembers(after: string | null, history: Array<string | null>) {
    setMembersLoading(true);
    setListMode("all");
    setMembersFailed(false);
    try {
      const token = await user.getIdToken();
      const queryText = after ? `?after=${encodeURIComponent(after)}` : "";
      const response = await fetch(`/api/admin/users${queryText}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await errorDetail(response, "회원 목록을 불러오지 못했습니다."));
      const body = await response.json() as { users?: Member[]; nextCursor?: string | null };
      const users = Array.isArray(body.users) ? body.users : [];
      setMembers(users);
      setMemberCursor(body.nextCursor ?? null);
      setMemberHistory(history);
      setSelectedUid((current) => users.some((item) => item.uid === current) ? current : null);
    } catch (error) {
      setMembersFailed(true);
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "회원 목록을 불러오지 못했습니다.");
    } finally {
      setMembersLoading(false);
    }
  }

  useEffect(() => {
    void openMembers(null, [null]);
    // The queue reload already reloads members. This loads the first page once per sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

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
    setMembersFailed(false);
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/users?q=${encodeURIComponent(keyword)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await errorDetail(response, "사용자를 검색하지 못했습니다."));
      const body = await response.json() as { users?: Member[] };
      const users = Array.isArray(body.users) ? body.users : [];
      setMembers(users);
      setListMode("search");
      setSelectedUid((current) => users.some((item) => item.uid === current) ? current : null);
    } catch (error) {
      setMembersFailed(true);
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "사용자를 검색하지 못했습니다.");
    } finally {
      setSearching(false);
    }
  }

  async function grant(item: Member, fromQueue: boolean) {
    const fieldId = fromQueue ? `queue-credits-${item.uid}` : "selected-credits";
    const parsed = parseCount(fromQueue ? (amounts[fieldId] ?? String(item.requestedCredits || 100)) : grantAmount);
    if (!parsed) {
      setMessageTone("error");
      setMessage("지급 크레딧은 1 이상의 정수로 입력해 주세요.");
      return;
    }
    if (fromQueue && !item.requestedAt) return;
    setBusyUid(item.uid);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(
        item.requestStatus === "pending" && item.requestedAt
          ? `/api/admin/access-requests/${encodeURIComponent(item.uid)}/approve`
          : `/api/admin/users/${encodeURIComponent(item.uid)}/credits`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(item.requestStatus === "pending" && item.requestedAt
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
      if (!response.ok) throw new Error(await errorDetail(response, "크레딧을 지급하지 못했습니다."));
      const saved = await response.json() as { credits?: number };
      const who = item.name || item.email || "사용자";
      const left = typeof saved.credits === "number" ? ` 남은 크레딧은 ${saved.credits.toLocaleString("ko-KR")}입니다.` : "";
      setMessageTone("ok");
      setMessage(`${who} 님에게 ${parsed.toLocaleString("ko-KR")}크레딧을 지급했습니다.${left}`);
      const nextCredits = typeof saved.credits === "number" ? saved.credits : item.credits + parsed;
      const fulfilled = item.requestStatus === "pending" && item.requestedAt;
      const updated = {
        ...item,
        credits: nextCredits,
        requestStatus: fulfilled ? "approved" as const : item.requestStatus,
        requestedAt: fulfilled ? null : item.requestedAt,
        requestedCredits: fulfilled ? null : item.requestedCredits,
      };
      setMembers((current) => current.map((entry) => entry.uid === item.uid ? updated : entry));
      if (fulfilled) {
        setView((current) => current.state === "ready"
          ? { ...current, requests: current.requests.filter((entry) => entry.uid !== item.uid) }
          : current);
      }
    } catch (error) {
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "크레딧을 지급하지 못했습니다.");
    } finally {
      setBusyUid(null);
    }
  }

  const requests = view.state === "ready" ? view.requests : [];
  const selected = members.find((item) => item.uid === selectedUid) ?? null;

  function countField(item: Member, fallback: string, fieldId: string) {
    const value = amounts[fieldId] ?? fallback;
    return (
      <label className="day-field" htmlFor={fieldId}>
        지급 크레딧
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
      {listMode === "search" && (
        <div className="member-actions queue-actions">
          <button className="button button-secondary" type="button" onClick={() => void openMembers(null, [null])} disabled={membersLoading || Boolean(busyUid)}>
            전체 회원 보기
          </button>
        </div>
      )}
      {message && <p className={`notice ${messageTone === "error" ? "notice-error" : "notice-ok"}`} role={messageTone === "error" ? "alert" : "status"}>{message}</p>}
      {membersLoading && <p className="notice" role="status">{listMode === "search" ? "회원을 검색하고 있습니다." : "회원 목록을 불러오고 있습니다."}</p>}
      {!membersLoading && !membersFailed && members.length === 0 && <p className="notice" role="status">{listMode === "search" ? "일치하는 회원이 없습니다." : "가입한 회원이 없습니다."}</p>}
      {members.length > 0 && (
        <ul className="member-list">
          {members.map((item) => {
            const selected = item.uid === selectedUid;
            return (
              <li key={item.uid}>
                <button
                  className={selected ? "member-row is-selected" : "member-row"}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedUid(item.uid);
                    setGrantAmount(String(item.requestedCredits || 100));
                  }}
                >
                  <strong>{item.name || item.email || "이름 없는 계정"}</strong>
                  <span>{item.email || "이메일 없음"}</span>
                  <span>남은 {item.credits.toLocaleString("ko-KR")}크레딧{item.requestStatus === "pending" && item.requestedCredits ? ` · ${item.requestedCredits.toLocaleString("ko-KR")}크레딧 신청` : ""}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {listMode === "all" && (memberHistory.length > 1 || memberCursor) && (
        <div className="member-pager">
          <button
            className="button button-secondary"
            type="button"
            disabled={memberHistory.length <= 1 || membersLoading || Boolean(busyUid)}
            onClick={() => {
              const history = memberHistory.slice(0, -1);
              void openMembers(history.at(-1) ?? null, history);
            }}
          >
            이전
          </button>
          <button
            className="button button-secondary"
            type="button"
            disabled={!memberCursor || membersLoading || Boolean(busyUid)}
            onClick={() => void openMembers(memberCursor, [...memberHistory, memberCursor])}
          >
            다음
          </button>
        </div>
      )}
      {selected && (
        <form className="credit-form" onSubmit={(event) => { event.preventDefault(); void grant(selected, false); }}>
          <p className="request-meta">{selected.name || selected.email || "선택한 회원"}에게 지급합니다.{selected.legacyActive && selected.credits < 1 ? " 이전에 기간으로 이용 중이었습니다." : ""}</p>
          <label className="day-field" htmlFor="selected-credits">
            지급 크레딧
            <input
              id="selected-credits"
              type="number"
              min={1}
              max={100000}
              step={1}
              inputMode="numeric"
              required
              value={grantAmount}
              disabled={Boolean(busyUid)}
              onChange={(event) => setGrantAmount(event.target.value)}
            />
          </label>
          <button className="button button-primary" type="submit" disabled={Boolean(busyUid)}>
            {busyUid === selected.uid ? "지급 중…" : "크레딧 지급"}
          </button>
        </form>
      )}

      <h2 className="queue-title">크레딧 신청</h2>
      <div className="member-actions queue-actions">
        <button className="button button-secondary" type="button" onClick={() => reload()} disabled={view.state === "loading" || Boolean(busyUid)}>
          목록 다시 불러오기
        </button>
      </div>
      {view.state === "loading" && <p className="notice" role="status">신청 목록을 불러오고 있습니다.</p>}
      {view.state === "error" && <p className="notice notice-error" role="alert">{view.message}</p>}
      {view.state === "ready" && requests.length === 0 && <p className="notice" role="status">대기 중인 크레딧 신청이 없습니다.</p>}
      {requests.length > 0 && (
        <ul className="request-list">
          {requests.map((item) => {
            const pending = busyUid === item.uid;
            const fallback = String(item.requestedCredits || 100);
            return (
              <li className="request-item" key={item.uid}>
                <h2>{item.name || item.email || "이름 없는 계정"}</h2>
                <p className="request-meta">{item.email || "이메일 없음"}</p>
                <p className="request-meta">남은 {item.credits.toLocaleString("ko-KR")}크레딧{item.requestedCredits ? ` · ${item.requestedCredits.toLocaleString("ko-KR")}크레딧 신청` : ""}</p>
                <p className="request-meta">
                  {item.requestedAt
                    ? <><time dateTime={item.requestedAt}>{formatWhen(item.requestedAt)}</time> 신청</>
                    : "신청 시각을 확인할 수 없습니다."}
                </p>
                {item.legacyActive && item.credits < 1 && (
                  <p className="request-meta">이전에 기간으로 이용 중이었습니다. 지급한 크레딧부터 글을 쓸 수 있습니다.</p>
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
          <h1>회원 관리</h1>
          <p className="section-lead">가입한 회원을 골라 크레딧을 지급하세요. 새 글은 영상 길이에 따라 20에서 150크레딧이 빠집니다.</p>
          {status === "loading" ? (
            <p className="notice" role="status">로그인 상태를 확인하고 있습니다.</p>
          ) : status === "error" ? (
            <p className="notice notice-error" role="alert">계정을 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.</p>
          ) : !user ? (
            <>
              <p className="notice">관리자 계정으로 로그인한 뒤 회원을 관리할 수 있습니다.</p>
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
            <li>회원 목록에서 이름을 고른 뒤 지급할 크레딧을 입력하세요. 10명씩 넘겨 볼 수 있습니다.</li>
            <li>검색은 이메일, 표시 이름, 사용자 ID와 맞춰 찾습니다.</li>
            <li>대기 중인 신청이 있는 회원에게 지급하면 그 신청도 함께 끝납니다.</li>
          </ol>
        </aside>
      </div>
    </main>
  );
}
