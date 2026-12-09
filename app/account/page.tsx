"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { clientAuth } from "../../lib/firebase-client";

type Pass = { active: boolean; expiresAt: string | null; email: string; name: string };

function formatExpiry(value: string | null): string {
  if (!value) return "없음";
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function AccountPage() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [pass, setPass] = useState<Pass | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadPass(current: User) {
    const token = await current.getIdToken();
    const response = await fetch("/api/pass", { headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "이용권을 확인하지 못했습니다.");
    setPass(data);
  }

  useEffect(() => {
    return onAuthStateChanged(clientAuth(), (current) => {
      setUser(current);
      if (!current) {
        setPass(null);
        return;
      }
      loadPass(current).catch((error: Error) => setMessage(error.message));
    });
  }, []);

  async function grant() {
    if (!user) return;
    setBusy(true);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/pass/grant", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "이용권을 적용하지 못했습니다.");
      setPass(data);
      setMessage("30일 이용권을 적용했습니다. 결제는 아직 연결하지 않았습니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "이용권을 적용하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  if (user === undefined) {
    return <main className="wrap"><section className="hero"><p className="lead">계정을 확인하고 있습니다.</p></section></main>;
  }

  if (!user) {
    return (
      <main className="wrap">
        <section className="hero">
          <h1>로그인이 필요합니다</h1>
          <p className="lead">이용권을 확인하려면 구글 계정으로 로그인하세요.</p>
          <a className="primary" href="/login">구글로 로그인</a>
        </section>
      </main>
    );
  }

  return (
    <main className="wrap">
      <section className="hero">
        <p className="eyebrow">내 이용권</p>
        <h1>{pass?.active ? "이용할 수 있습니다" : "이용권이 없습니다"}</h1>
        <p className="lead">
          {user.displayName || user.email} 계정입니다.
          {pass?.active ? ` 이용권은 ${formatExpiry(pass.expiresAt)}까지입니다.` : " 결제하기를 누르면 30일 이용권이 바로 적용됩니다."}
        </p>
        <div className="actions">
          <button className="primary" type="button" onClick={grant} disabled={busy}>결제하기</button>
          <button className="secondary" type="button" onClick={() => signOut(clientAuth())}>로그아웃</button>
          <a className="secondary" href="/">설명서</a>
        </div>
        {message ? <p className="note">{message}</p> : null}
      </section>
    </main>
  );
}
