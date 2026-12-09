"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuthSession } from "./AuthSession";

export function DownloadButton({
  className,
  loggedOutClassName,
  tone = "dark",
  label = "Windows 설치 파일",
  loggedOutLabel = "로그인 후 설치 파일 받기",
  loadingLabel = "설치 파일 확인 중…",
}: {
  className: string;
  loggedOutClassName?: string;
  tone?: "light" | "dark";
  label?: string;
  loggedOutLabel?: string;
  loadingLabel?: string;
}) {
  const { status, user } = useAuthSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/download", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const body = await response.json().catch(() => null);
      if (response.status === 403 && body?.code === "registration_required") {
        window.location.assign("/signup");
        return;
      }
      if (!response.ok || typeof body?.url !== "string") {
        throw new Error(typeof body?.detail === "string" ? body.detail : "설치 파일을 준비하지 못했습니다. 다시 시도해 주세요.");
      }
      window.location.assign(body.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "설치 파일을 받지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  if (status === "loading") {
    return <button className={className} type="button" disabled>{loadingLabel}</button>;
  }

  if (!user) {
    return <Link className={loggedOutClassName ?? className} href="/login">{loggedOutLabel}</Link>;
  }

  return (
    <span className="download-control">
      <button className={className} type="button" onClick={() => void download()} disabled={busy}>
        {busy ? "설치 파일 준비 중…" : label}
      </button>
      {error && <span className={tone === "light" ? "download-note download-note-light" : "download-note"} role="alert">{error}</span>}
    </span>
  );
}
