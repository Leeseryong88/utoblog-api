"use client";

import Link from "next/link";
import { useAuthSession } from "./AuthSession";

export function AdminLink() {
  const { admin } = useAuthSession();
  if (!admin) return null;
  return <Link className="admin-link" href="/admin">횟수 관리</Link>;
}
