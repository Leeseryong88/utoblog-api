"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  DISPLAY_NAME_LIMIT,
  PRIVACY_VERSION,
  TERMS_VERSION,
  type RegistrationInput,
  validDisplayName,
} from "../../lib/registration";
import { PrivacyCopy, TermsCopy } from "./RegistrationPolicy";
import styles from "./auth.module.css";

export function SignupDialog({
  email,
  suggestedName,
  progress,
  error,
  onClose,
  onSubmit,
}: {
  email?: string | null;
  suggestedName?: string | null;
  progress: string;
  error: string;
  onClose: () => void;
  onSubmit: (input: RegistrationInput) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState("");
  const busy = Boolean(progress);

  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    const trigger = document.activeElement;
    modal.showModal();
    title.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      modal.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get("displayName") ?? "").trim();
    if (!validDisplayName(displayName)) {
      setNameError(`표시 이름을 1~${DISPLAY_NAME_LIMIT}자로 입력해 주세요.`);
      nameField.current?.focus();
      return;
    }
    if (!form.has("terms") || !form.has("privacy")) return;
    setNameError("");
    void onSubmit({ displayName, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION });
  }

  return (
    <dialog
      className={styles.dialog}
      ref={dialog}
      aria-labelledby="signup-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className={styles.dialogHeader}>
        <h2 id="signup-dialog-title" ref={title} tabIndex={-1}>회원가입</h2>
        <button className={styles.close} type="button" aria-label="회원가입 닫기" disabled={busy} onClick={onClose}>×</button>
      </div>
      <form className={styles.dialogForm} onSubmit={submit}>
        <p className={styles.lead}>서비스에서 표시할 이름을 정하고 필수 항목을 확인해 주세요.</p>
        {email && <div className={styles.identity}><span>Google 계정</span><strong>{email}</strong></div>}
        <div className={styles.nameField}>
          <label htmlFor="signup-name">표시 이름</label>
          <input
            id="signup-name"
            ref={nameField}
            name="displayName"
            type="text"
            autoComplete="nickname"
            placeholder="이름 또는 닉네임"
            defaultValue={suggestedName?.trim().slice(0, DISPLAY_NAME_LIMIT)}
            maxLength={DISPLAY_NAME_LIMIT}
            required
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "signup-name-error" : undefined}
            onChange={() => setNameError("")}
            readOnly={busy}
          />
          {nameError && <p className={styles.fieldError} id="signup-name-error" role="alert">{nameError}</p>}
        </div>
        <fieldset className={styles.consents} disabled={busy}>
          <legend>약관 및 개인정보 동의</legend>
          <div className={styles.consent}>
            <label><input name="terms" type="checkbox" required /><span>서비스 이용약관에 동의합니다 <strong>필수</strong></span></label>
            <details><summary>이용약관 보기</summary><TermsCopy /></details>
          </div>
          <div className={styles.consent}>
            <label><input name="privacy" type="checkbox" required /><span>개인정보 수집·이용에 동의합니다 <strong>필수</strong></span></label>
            <details>
              <summary>개인정보 안내 보기</summary>
              <PrivacyCopy />
              <Link href="/policies#privacy" target="_blank" rel="noopener noreferrer">외부 서비스 처리와 권리 행사 안내</Link>
            </details>
          </div>
        </fieldset>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={`button button-accent ${styles.fullButton}`} type="submit" disabled={busy}>
          {email ? "가입 완료" : "Google로 가입하기"}
        </button>
        <p className={styles.status} role="status">{progress}</p>
      </form>
    </dialog>
  );
}
