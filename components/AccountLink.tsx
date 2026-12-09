"use client";

import Link from "next/link";
import { useAuthSession } from "./AuthSession";

export function AccountLink({
  className,
  signedOutLabel = "로그인",
  signedOutHref = "/login",
  hideWhenSignedIn = false,
}: {
  className?: string;
  signedOutLabel?: string;
  signedOutHref?: string;
  hideWhenSignedIn?: boolean;
}) {
  const { user } = useAuthSession();
  if (user && hideWhenSignedIn) return null;
  return <Link className={className} href={user ? "/account" : signedOutHref}>{user ? "내 이용 상태" : signedOutLabel}</Link>;
}
