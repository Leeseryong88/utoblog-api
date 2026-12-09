"use client";

import Link from "next/link";
import { useAuthSession } from "./AuthSession";

export function AccountLink({ className }: { className?: string }) {
  const { user } = useAuthSession();
  return <Link className={className} href={user ? "/account" : "/login"}>{user ? "내 이용 상태" : "로그인 / 가입"}</Link>;
}
