import { NextRequest, NextResponse } from "next/server";
import { authorized } from "./gemini";
import { firebaseApiKey, firebaseProjectId } from "./firebase-config";

const PASS_MS = 30 * 24 * 60 * 60 * 1000;

export type FirebaseUser = { uid: string; email: string; name: string };

export type PassStatus = {
  active: boolean;
  expiresAt: string | null;
  email: string;
  name: string;
  uid: string;
};

type FirestoreValue = {
  stringValue?: string;
  timestampValue?: string;
  nullValue?: null;
};

type FirestoreFields = Record<string, FirestoreValue>;

function userDoc(uid: string): string {
  return `https://firestore.googleapis.com/v1/projects/${firebaseProjectId()}/databases/(default)/documents/users/${encodeURIComponent(uid)}`;
}

export function readUserToken(request: NextRequest): string {
  const direct = request.headers.get("x-firebase-token")?.trim() ?? "";
  if (direct) return direct;
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return token.split(".").length === 3 ? token : "";
}

export async function lookupUser(idToken: string): Promise<FirebaseUser | null> {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseApiKey()}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    },
  );
  const data = await response.json().catch(() => ({}));
  const user = data.users?.[0];
  if (!response.ok || !user?.localId) return null;
  return {
    uid: String(user.localId),
    email: typeof user.email === "string" ? user.email : "",
    name: typeof user.displayName === "string" ? user.displayName : "",
  };
}

function expiresFrom(fields: FirestoreFields | undefined): string | null {
  const value = fields?.passExpiresAt?.timestampValue;
  return value || null;
}

async function readUserDoc(idToken: string, uid: string): Promise<{ exists: boolean; fields: FirestoreFields | null }> {
  const response = await fetch(userDoc(uid), {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (response.status === 404) return { exists: false, fields: null };
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || "이용권 정보를 읽지 못했습니다.");
  }
  const data = await response.json();
  return { exists: true, fields: (data.fields ?? {}) as FirestoreFields };
}

export async function passStatus(idToken: string, user: FirebaseUser): Promise<PassStatus> {
  const doc = await readUserDoc(idToken, user.uid);
  const expiresAt = expiresFrom(doc.fields ?? undefined);
  const active = Boolean(expiresAt && Date.parse(expiresAt) > Date.now());
  return {
    active,
    expiresAt,
    email: doc.fields?.email?.stringValue || user.email,
    name: doc.fields?.displayName?.stringValue || user.name,
    uid: user.uid,
  };
}

function fieldsBody(user: FirebaseUser, expiresAt: string | null): { fields: FirestoreFields } {
  return {
    fields: {
      email: { stringValue: user.email },
      displayName: { stringValue: user.name },
      updatedAt: { timestampValue: new Date().toISOString() },
      passExpiresAt: expiresAt ? { timestampValue: expiresAt } : { nullValue: null },
    },
  };
}

export async function grantPass(idToken: string, user: FirebaseUser): Promise<PassStatus> {
  const doc = await readUserDoc(idToken, user.uid);
  const currentExpiry = expiresFrom(doc.fields ?? undefined);
  const base = currentExpiry && Date.parse(currentExpiry) > Date.now() ? Date.parse(currentExpiry) : Date.now();
  const expiresAt = new Date(base + PASS_MS).toISOString();
  const mask = ["email", "displayName", "updatedAt", "passExpiresAt"]
    .map((field) => `updateMask.fieldPaths=${field}`)
    .join("&");
  const response = await fetch(
    doc.exists
      ? `${userDoc(user.uid)}?${mask}`
      : `https://firestore.googleapis.com/v1/projects/${firebaseProjectId()}/databases/(default)/documents/users?documentId=${encodeURIComponent(user.uid)}`,
    {
      method: doc.exists ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(fieldsBody(user, expiresAt)),
    },
  );
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || "이용권을 저장하지 못했습니다.");
  }
  return passStatus(idToken, user);
}

export async function refreshFirebaseToken(refreshToken: string) {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  const response = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${firebaseApiKey()}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id_token) return null;
  return {
    idToken: String(data.id_token),
    refreshToken: String(data.refresh_token || refreshToken),
    expiresIn: Number(data.expires_in || 3600),
  };
}

export async function requireWriter(request: NextRequest): Promise<NextResponse | null> {
  if (!process.env.UTOBLOG_API_SECRET) {
    return NextResponse.json(
      { detail: "UTOBLOG_API_SECRET 환경 변수가 설정되지 않았습니다." },
      { status: 500 },
    );
  }
  if (!authorized(request)) {
    return NextResponse.json({ detail: "인증에 실패했습니다." }, { status: 401 });
  }
  const idToken = readUserToken(request);
  if (!idToken) {
    return NextResponse.json({ detail: "로그인이 필요합니다." }, { status: 401 });
  }
  const user = await lookupUser(idToken);
  if (!user) {
    return NextResponse.json({ detail: "로그인이 만료되었습니다. 다시 로그인해 주세요." }, { status: 401 });
  }
  try {
    const pass = await passStatus(idToken, user);
    if (!pass.active) {
      return NextResponse.json(
        { detail: "이용권이 없습니다. 사이트에서 30일 이용권을 받은 뒤 다시 시도해 주세요." },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json({ detail: "이용권을 확인하지 못했습니다." }, { status: 502 });
  }
  return null;
}
