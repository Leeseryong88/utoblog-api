"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { clientAuth } from "../lib/firebase-client";

export function AccountLink() {
  const [label, setLabel] = useState("로그인");
  const [href, setHref] = useState("/login");

  useEffect(() => {
    return onAuthStateChanged(clientAuth(), (user: User | null) => {
      if (!user) {
        setLabel("로그인");
        setHref("/login");
        return;
      }
      setLabel(user.displayName || user.email || "내 이용권");
      setHref("/account");
    });
  }, []);

  return <a href={href}>{label}</a>;
}
