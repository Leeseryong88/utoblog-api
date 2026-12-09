import { NextRequest, NextResponse } from "next/server";
import { authorized } from "./gemini";
import { firebaseApiKey, firebaseProjectId } from "./firebase-config";
import type { RegistrationInput } from "./registration";

const DAY_MS = 24 * 60 * 60 * 1000;
const FIRESTORE_TIME_LIMIT = Date.UTC(10000, 0, 1);

export type FirebaseUser = { uid: string; email: string; name: string; admin: boolean; verifiedGoogle: boolean };

export type PassStatus = {
  registered: boolean;
  active: boolean;
  expiresAt: string | null;
  requestStatus: "pending" | "approved" | null;
  requestedAt: string | null;
  approvedAt: string | null;
  email: string;
  name: string;
  uid: string;
};

type FirestoreValue = {
  stringValue?: string;
  timestampValue?: string;
  integerValue?: string;
  nullValue?: null;
};

type FirestoreFields = Record<string, FirestoreValue>;
type FirestoreUserDoc = { fields?: FirestoreFields; updateTime: string };

export class AccessError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function documentsPath() {
  return `projects/${firebaseProjectId()}/databases/(default)/documents`;
}

function documentsUrl() {
  return `https://firestore.googleapis.com/v1/${documentsPath()}`;
}

function userDoc(uid: string): string {
  return `${documentsUrl()}/users/${encodeURIComponent(uid)}`;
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
  // Read claims only after Identity Toolkit verifies this token.
  const claims = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
  return {
    uid: String(user.localId),
    email: typeof user.email === "string" ? user.email : "",
    name: typeof user.displayName === "string" ? user.displayName : "",
    admin: claims.admin === true,
    verifiedGoogle: user.emailVerified === true && claims.firebase?.sign_in_provider === "google.com",
  };
}

async function readUserDoc(idToken: string, uid: string): Promise<FirestoreUserDoc | null> {
  const response = await fetch(userDoc(uid), {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("이용 상태를 읽지 못했습니다.");
  return response.json();
}

function statusFrom(fields: FirestoreFields | undefined, user: Pick<FirebaseUser, "uid" | "email" | "name">): PassStatus {
  const expiresAt = fields?.passExpiresAt?.timestampValue ?? null;
  const requestStatus = fields?.requestStatus?.stringValue;
  return {
    registered: Boolean(fields),
    active: Boolean(expiresAt && Date.parse(expiresAt) > Date.now()),
    expiresAt,
    requestStatus: requestStatus === "approved" || requestStatus === "pending" ? requestStatus : null,
    requestedAt: fields?.requestedAt?.timestampValue ?? null,
    approvedAt: fields?.approvedAt?.timestampValue ?? null,
    email: fields?.email?.stringValue || user.email,
    name: fields?.displayName?.stringValue || user.name,
    uid: user.uid,
  };
}

export async function passStatus(idToken: string, user: FirebaseUser): Promise<PassStatus> {
  return statusFrom((await readUserDoc(idToken, user.uid))?.fields, user);
}

async function writeUserDoc(
  idToken: string,
  uid: string,
  doc: FirestoreUserDoc | null,
  fields: FirestoreFields,
  useRegistrationTimestamp = false,
) {
  const response = await fetch(`${documentsUrl()}:commit`, {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      writes: [{
        update: { name: `${documentsPath()}/users/${uid}`, fields },
        updateMask: { fieldPaths: Object.keys(fields) },
        currentDocument: doc ? { updateTime: doc.updateTime } : { exists: false },
        ...(useRegistrationTimestamp && {
          updateTransforms: [{ fieldPath: "registeredAt", setToServerValue: "REQUEST_TIME" }],
        }),
      }],
    }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    // Rules may reject a stale write before Firestore reports its failed precondition.
    const changed = response.status === 403
      && (await readUserDoc(idToken, uid))?.updateTime !== doc?.updateTime;
    if (changed || response.status === 409 || body?.error?.status === "FAILED_PRECONDITION") {
      throw new AccessError(409, "이용 상태가 변경되었습니다. 현재 상태를 다시 확인해 주세요.");
    }
    throw new Error("이용 정보를 저장하지 못했습니다.");
  }
  return { ...doc?.fields, ...fields };
}

export async function registerMember(idToken: string, user: FirebaseUser, input: RegistrationInput) {
  // Older access documents already represent an existing member.
  if (await readUserDoc(idToken, user.uid)) return;
  if (!user.verifiedGoogle || !user.email) {
    throw new AccessError(403, "이메일이 확인된 Google 계정으로 다시 로그인해 주세요.");
  }

  try {
    await writeUserDoc(idToken, user.uid, null, {
      email: { stringValue: user.email },
      displayName: { stringValue: input.displayName },
      termsVersion: { stringValue: input.termsVersion },
      privacyVersion: { stringValue: input.privacyVersion },
    }, true);
  } catch (error) {
    if (!(error instanceof AccessError) || error.status !== 409 || !await readUserDoc(idToken, user.uid)) throw error;
  }
}

export async function requestAccess(idToken: string, user: FirebaseUser): Promise<PassStatus> {
  const doc = await readUserDoc(idToken, user.uid);
  if (!doc) throw new AccessError(403, "이용을 신청하려면 먼저 회원가입을 완료해 주세요.");
  const current = statusFrom(doc.fields, user);
  if (current.active || current.requestStatus === "pending") return current;
  const now = new Date().toISOString().replace(".000Z", "Z");
  const updated = await writeUserDoc(idToken, user.uid, doc, {
    email: { stringValue: user.email },
    displayName: { stringValue: doc.fields?.registeredAt ? current.name : user.name },
    updatedAt: { timestampValue: now },
    requestStatus: { stringValue: "pending" },
    requestedAt: { timestampValue: now },
  });
  return statusFrom(updated, user);
}

export async function approveAccess(idToken: string, approver: FirebaseUser, uid: string, requestedAt: string, days: number) {
  const now = Date.now();
  const expiryTime = now + days * DAY_MS;
  if (!Number.isSafeInteger(days) || days <= 0 || expiryTime >= FIRESTORE_TIME_LIMIT) {
    throw new AccessError(400, "이용 기간을 유효한 일수로 입력해 주세요.");
  }

  const doc = await readUserDoc(idToken, uid);
  const current = statusFrom(doc?.fields, { uid, email: "", name: "" });
  if (current.requestStatus !== "pending" || current.requestedAt !== requestedAt) {
    throw new AccessError(409, "승인 대기 중인 신청이 변경되었습니다. 신청 목록을 다시 확인해 주세요.");
  }
  const approvedAt = new Date(now).toISOString();
  const updated = await writeUserDoc(idToken, uid, doc, {
    requestStatus: { stringValue: "approved" },
    updatedAt: { timestampValue: approvedAt },
    approvedAt: { timestampValue: approvedAt },
    approvedBy: { stringValue: approver.uid },
    approvedDays: { integerValue: String(days) },
    passExpiresAt: { timestampValue: new Date(expiryTime).toISOString() },
  });
  return statusFrom(updated, { uid, email: "", name: "" });
}

export function isUserId(value: string) {
  return value.length >= 1 && value.length <= 128 && !value.includes("/") && value !== "." && value !== "..";
}

export async function pendingRequests(idToken: string, after: string | null) {
  const pageSize = 50;
  const response = await fetch(`${documentsUrl()}:runQuery`, {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "users" }],
        where: { fieldFilter: { field: { fieldPath: "requestStatus" }, op: "EQUAL", value: { stringValue: "pending" } } },
        orderBy: [{ field: { fieldPath: "__name__" }, direction: "ASCENDING" }],
        limit: pageSize + 1,
        ...(after && { startAt: { values: [{ referenceValue: `${documentsPath()}/users/${after}` }], before: false } }),
      },
    }),
  });
  if (!response.ok) throw new Error("신청 목록을 읽지 못했습니다.");
  const rows = (await response.json()) as { document?: FirestoreUserDoc & { name: string } }[];
  const pending = rows.flatMap(({ document }) => {
    if (!document) return [];
    const uid = document.name.split("/").pop()!;
    const { email, name, requestedAt } = statusFrom(document.fields, { uid, email: "", name: "" });
    return [{ uid, email, name, requestedAt }];
  });
  const requests = pending.slice(0, pageSize);
  return { requests, nextCursor: pending.length > pageSize ? requests[pageSize - 1].uid : null };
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
        { detail: "현재 이용할 수 없습니다. 사이트에서 신청 상태와 이용 기간을 확인해 주세요." },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json({ detail: "이용권을 확인하지 못했습니다." }, { status: 502 });
  }
  return null;
}
