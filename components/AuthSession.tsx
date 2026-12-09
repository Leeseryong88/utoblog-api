"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { clientAuth } from "../lib/firebase-client";

type AuthState =
  | { status: "loading" | "error"; user: null; admin: false }
  | { status: "ready"; user: User | null; admin: boolean };

const AuthContext = createContext<AuthState>({ status: "loading", user: null, admin: false });

export function AuthSession({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null, admin: false });

  useEffect(() => {
    let request = 0;
    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(clientAuth(), (user) => {
        const current = ++request;
        if (!user) {
          setState({ status: "ready", user: null, admin: false });
          return;
        }
        user.getIdTokenResult(true).then(
          (result) => {
            if (current === request) setState({ status: "ready", user, admin: result.claims.admin === true });
          },
          () => user.getIdTokenResult().then(
            (result) => {
              if (current === request) setState({ status: "ready", user, admin: result.claims.admin === true });
            },
            () => {
              if (current === request) setState({ status: "ready", user, admin: false });
            },
          ),
        );
      });
    } catch {
      setState({ status: "error", user: null, admin: false });
    }
    return () => {
      request += 1;
      unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuthSession() {
  return useContext(AuthContext);
}
