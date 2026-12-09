"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { clientAuth } from "../lib/firebase-client";

type AuthState =
  | { status: "loading" | "error"; user: null }
  | { status: "ready"; user: User | null };

const AuthContext = createContext<AuthState>({ status: "loading", user: null });

export function AuthSession({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  useEffect(() => {
    try {
      return onAuthStateChanged(clientAuth(), (user) => setState({ status: "ready", user }));
    } catch {
      setState({ status: "error", user: null });
    }
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuthSession() {
  return useContext(AuthContext);
}
