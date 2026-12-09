"use client";

import { useEffect, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from "firebase/auth";
import { clientAuth } from "../../lib/firebase-client";

function desktopPort(): string | null {
  const port = new URLSearchParams(window.location.search).get("desktop_port");
  return port && /^\d{2,5}$/.test(port) ? port : null;
}

async function continueAfterLogin(user: User) {
  const port = desktopPort();
  if (port) {
    const refreshToken = user.refreshToken;
    window.location.href = `http://127.0.0.1:${port}/auth/done#refreshToken=${encodeURIComponent(refreshToken)}`;
    return;
  }
  window.location.href = "/account";
}

export default function LoginPage() {
  const [message, setMessage] = useState("구글 계정으로 로그인합니다.");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(clientAuth(), (user) => {
      if (user) void continueAfterLogin(user);
    });
  }, []);

  async function login() {
    setBusy(true);
    setMessage("구글 로그인 창을 열고 있습니다.");
    try {
      const credential = await signInWithPopup(clientAuth(), new GoogleAuthProvider());
      await continueAfterLogin(credential.user);
    } catch (error) {
      setBusy(false);
      const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
      if (code === "auth/popup-blocked") {
        setMessage("브라우저가 로그인 창을 막았습니다. 팝업을 허용한 뒤 다시 눌러 주세요.");
      } else if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setMessage("로그인 창이 닫혔습니다. 다시 시도해 주세요.");
      } else if (code === "auth/unauthorized-domain") {
        setMessage("이 주소에서는 구글 로그인을 사용할 수 없습니다.");
      } else {
        setMessage(error instanceof Error ? error.message : "로그인하지 못했습니다.");
      }
    }
  }

  return (
    <main className="wrap">
      <section className="hero">
        <p className="eyebrow">로그인</p>
        <h1>구글 계정으로 시작</h1>
        <p className="lead">{message}</p>
        <button className="primary" type="button" onClick={login} disabled={busy}>
          구글로 로그인
        </button>
      </section>
    </main>
  );
}
