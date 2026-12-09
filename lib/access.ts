import { NextRequest, NextResponse } from "next/server";
import { authorized } from "./gemini";
import { firebaseApiKey, firebaseProjectId } from "./firebase-config";
import type { RegistrationInput } from "./registration";

const MAX_REQUEST = 100000;
const MAX_GRANT = 100000;
const MAX_BALANCE = 1000000;
const CREDIT_COSTS = [20, 30, 50, 70, 100, 150] as const;
const MIN_CREDIT = CREDIT_COSTS[0];

export function creditCost(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new AccessError(400, "영상 길이를 확인해 주세요.");
  }
  if (durationSeconds < 2 * 60) return 20;
  if (durationSeconds < 5 * 60) return 30;
  if (durationSeconds < 10 * 60) return 50;
  if (durationSeconds < 20 * 60) return 70;
  if (durationSeconds < 40 * 60) return 100;
  return 150;
}

function isCreditCost(value: number): boolean {
  return CREDIT_COSTS.some((cost) => cost === value);
}

export type FirebaseUser = { uid: string; email: string; name: string; admin: boolean; verifiedGoogle: boolean };

export type PassStatus = {
  registered: boolean;
  active: boolean;
  credits: number;
  /** 이전 앱이 기간 만료로 오해하지 않도록 항상 null입니다. */
  expiresAt: null;
  requestStatus: "pending" | "approved" | null;
  requestedAt: string | null;
  requestedCredits: number | null;
  approvedAt: string | null;
  email: string;
  name: string;
  uid: string;
};

export type MemberCredit = {
  uid: string;
  email: string;
  name: string;
  credits: number;
  requestStatus: "pending" | "approved" | null;
  requestedAt: string | null;
  requestedCredits: number | null;
  legacyActive: boolean;
};

type FirestoreValue = {
  stringValue?: string;
  timestampValue?: string;
  integerValue?: string;
  nullValue?: null;
};

type FirestoreFields = Record<string, FirestoreValue>;
type FirestoreUserDoc = { fields?: FirestoreFields; updateTime: string };
type FirestoreQueryDoc = FirestoreUserDoc & { name: string };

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

function readInt(value: FirestoreValue | undefined): number {
  if (!value || value.integerValue === undefined) return 0;
  const parsed = Number(value.integerValue);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
}

function hasCredits(fields: FirestoreFields | undefined): boolean {
  return fields?.credits?.integerValue !== undefined;
}

function legacyActive(fields: FirestoreFields | undefined): boolean {
  const expiresAt = fields?.passExpiresAt?.timestampValue;
  return Boolean(expiresAt && Date.parse(expiresAt) > Date.now());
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
  const requestStatus = fields?.requestStatus?.stringValue;
  const pending = requestStatus === "pending";
  const credits = readInt(fields?.credits);
  const requestedCredits = fields?.requestedCredits?.integerValue !== undefined
    ? readInt(fields.requestedCredits)
    : null;
  return {
    registered: Boolean(fields),
    active: credits > 0,
    credits,
    expiresAt: null,
    requestStatus: requestStatus === "approved" || pending ? requestStatus : null,
    requestedAt: fields?.requestedAt?.timestampValue ?? null,
    requestedCredits: pending ? requestedCredits : null,
    approvedAt: fields?.approvedAt?.timestampValue ?? null,
    email: fields?.email?.stringValue || user.email,
    name: fields?.displayName?.stringValue || user.name,
    uid: user.uid,
  };
}

function memberFrom(uid: string, fields: FirestoreFields | undefined): MemberCredit {
  const status = statusFrom(fields, { uid, email: "", name: "" });
  return {
    uid,
    email: status.email,
    name: status.name,
    credits: status.credits,
    requestStatus: status.requestStatus,
    requestedAt: status.requestStatus === "pending" ? status.requestedAt : null,
    requestedCredits: status.requestedCredits,
    legacyActive: legacyActive(fields),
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
    console.error("firestore write failed", response.status, body?.error?.status, body?.error?.message);
    throw new AccessError(response.status === 403 ? 403 : 502, "이용 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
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

function validCount(value: number, max: number): boolean {
  return Number.isSafeInteger(value) && value >= 1 && value <= max;
}

export async function requestAccess(idToken: string, user: FirebaseUser, credits: number): Promise<PassStatus> {
  if (!validCount(credits, MAX_REQUEST)) {
    throw new AccessError(400, "신청 크레딧은 20 이상 100000 이하의 정수로 입력해 주세요.");
  }
  if (credits < MIN_CREDIT) {
    throw new AccessError(400, "가장 짧은 영상도 20크레딧이 필요해서, 20 이상으로 신청해 주세요.");
  }
  const doc = await readUserDoc(idToken, user.uid);
  if (!doc) throw new AccessError(403, "크레딧을 신청하려면 먼저 회원가입을 완료해 주세요.");
  const current = statusFrom(doc.fields, user);
  if (current.requestStatus === "pending") return current;
  const now = new Date().toISOString();
  const updated = await writeUserDoc(idToken, user.uid, doc, {
    updatedAt: { timestampValue: now },
    requestStatus: { stringValue: "pending" },
    requestedAt: { timestampValue: now },
    requestedCredits: { integerValue: String(credits) },
  });
  return statusFrom(updated, user);
}

export async function grantCredits(
  idToken: string,
  approver: FirebaseUser,
  uid: string,
  amount: number,
  requestedAt: string | null,
): Promise<PassStatus> {
  if (!validCount(amount, MAX_GRANT)) {
    throw new AccessError(400, "추가할 크레딧은 1 이상 100000 이하의 정수로 입력해 주세요.");
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const doc = await readUserDoc(idToken, uid);
    if (!doc) throw new AccessError(404, "등록된 사용자를 찾지 못했습니다.");
    const current = statusFrom(doc.fields, { uid, email: "", name: "" });
    if (requestedAt !== null && (current.requestStatus !== "pending" || current.requestedAt !== requestedAt)) {
      throw new AccessError(409, "승인 대기 중인 신청이 변경되었습니다. 신청 목록을 다시 확인해 주세요.");
    }
    if (current.credits > MAX_BALANCE - amount) {
      throw new AccessError(400, "남은 크레딧이 너무 많아 더 추가할 수 없습니다.");
    }
    const now = new Date().toISOString();
    const fields: FirestoreFields = {
      credits: { integerValue: String(current.credits + amount) },
      updatedAt: { timestampValue: now },
      approvedAt: { timestampValue: now },
      approvedBy: { stringValue: approver.uid },
      grantedCredits: { integerValue: String(amount) },
    };
    if (requestedAt !== null) fields.requestStatus = { stringValue: "approved" };
    try {
      const updated = await writeUserDoc(idToken, uid, doc, fields);
      return statusFrom(updated, { uid, email: current.email, name: current.name });
    } catch (error) {
      if (error instanceof AccessError && error.status === 409 && attempt < 2) continue;
      throw error;
    }
  }
  throw new AccessError(409, "크레딧을 저장하지 못했습니다. 다시 시도해 주세요.");
}

export async function chargeCredit(idToken: string, user: FirebaseUser, amount: number): Promise<number> {
  if (!isCreditCost(amount)) throw new AccessError(400, "차감할 크레딧을 확인해 주세요.");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const doc = await readUserDoc(idToken, user.uid);
    const credits = readInt(doc?.fields?.credits);
    if (!doc || credits < amount) {
      throw new AccessError(403, `이 영상은 ${amount.toLocaleString("ko-KR")}크레딧이 필요합니다. 남은 크레딧은 ${credits.toLocaleString("ko-KR")}입니다.`);
    }
    try {
      const updated = await writeUserDoc(idToken, user.uid, doc, {
        credits: { integerValue: String(credits - amount) },
        updatedAt: { timestampValue: new Date().toISOString() },
      });
      return readInt(updated.credits);
    } catch (error) {
      if (error instanceof AccessError && error.status === 409 && attempt < 2) continue;
      throw error;
    }
  }
  throw new AccessError(409, "크레딧을 차감하지 못했습니다. 다시 시도해 주세요.");
}

export function isUserId(value: string) {
  return value.length >= 1 && value.length <= 128 && !value.includes("/") && value !== "." && value !== "..";
}

async function runUserQuery(idToken: string, structuredQuery: object): Promise<FirestoreQueryDoc[]> {
  const response = await fetch(`${documentsUrl()}:runQuery`, {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    console.error("firestore query failed", response.status, body?.error?.status, body?.error?.message);
    throw new AccessError(502, "회원 정보를 불러오지 못했습니다.");
  }
  const rows = (await response.json()) as { document?: FirestoreQueryDoc }[];
  return rows.flatMap(({ document }) => document ? [document] : []);
}

export async function searchUsers(idToken: string, rawQuery: string) {
  const query = rawQuery.trim();
  if (query.length < 2 || query.length > 120) {
    throw new AccessError(400, "검색어는 2자 이상 120자 이하로 입력해 주세요.");
  }

  const found = new Map<string, MemberCredit>();
  const add = (uid: string, fields: FirestoreFields | undefined) => {
    if (!found.has(uid)) found.set(uid, memberFrom(uid, fields));
  };

  if (isUserId(query) && !query.includes("@")) {
    const doc = await readUserDoc(idToken, query);
    if (doc) add(query, doc.fields);
  }

  const emails = new Set([query]);
  if (query.includes("@")) emails.add(query.toLowerCase());
  for (const email of emails) {
    const documents = await runUserQuery(idToken, {
      from: [{ collectionId: "users" }],
      where: { fieldFilter: { field: { fieldPath: "email" }, op: "EQUAL", value: { stringValue: email } } },
      limit: 10,
    });
    for (const document of documents) add(document.name.split("/").pop()!, document.fields);
  }

  try {
    const documents = await runUserQuery(idToken, {
      from: [{ collectionId: "users" }],
      where: {
        compositeFilter: {
          op: "AND",
          filters: [
            { fieldFilter: { field: { fieldPath: "displayName" }, op: "GREATER_THAN_OR_EQUAL", value: { stringValue: query } } },
            { fieldFilter: { field: { fieldPath: "displayName" }, op: "LESS_THAN", value: { stringValue: `${query}\uf8ff` } } },
          ],
        },
      },
      orderBy: [{ field: { fieldPath: "displayName" }, direction: "ASCENDING" }],
      limit: 10,
    });
    for (const document of documents) add(document.name.split("/").pop()!, document.fields);
  } catch (error) {
    console.error("displayName search skipped", error);
  }

  return { users: [...found.values()].slice(0, 20) };
}

export async function listMembers(idToken: string, pageToken: string | null) {
  const pageSize = 10;
  const url = new URL(`${documentsUrl()}/users`);
  url.searchParams.set("pageSize", String(pageSize));
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    console.error("firestore list failed", response.status, body?.error?.status, body?.error?.message);
    throw new AccessError(502, "회원 정보를 불러오지 못했습니다.");
  }
  const data = await response.json() as { documents?: FirestoreQueryDoc[]; nextPageToken?: string };
  const documents = Array.isArray(data.documents) ? data.documents : [];
  return {
    users: documents.map((document) => memberFrom(document.name.split("/").pop()!, document.fields)),
    nextCursor: data.nextPageToken || null,
  };
}

export async function pendingRequests(idToken: string, after: string | null) {
  const pageSize = 50;
  const documents = await runUserQuery(idToken, {
    from: [{ collectionId: "users" }],
    where: { fieldFilter: { field: { fieldPath: "requestStatus" }, op: "EQUAL", value: { stringValue: "pending" } } },
    orderBy: [{ field: { fieldPath: "__name__" }, direction: "ASCENDING" }],
    limit: pageSize + 1,
    ...(after && { startAt: { values: [{ referenceValue: `${documentsPath()}/users/${after}` }], before: false } }),
  }).catch(() => {
    throw new Error("신청 목록을 읽지 못했습니다.");
  });
  const pending = documents.map((document) => memberFrom(document.name.split("/").pop()!, document.fields));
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

type WriterSession = { idToken: string; user: FirebaseUser };

async function authenticate(request: NextRequest): Promise<WriterSession | NextResponse> {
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
  return { idToken, user };
}

export async function openWriter(request: NextRequest, minimum: number = MIN_CREDIT): Promise<WriterSession | NextResponse> {
  const session = await authenticate(request);
  if (session instanceof NextResponse) return session;
  try {
    const doc = await readUserDoc(session.idToken, session.user.uid);
    const credits = readInt(doc?.fields?.credits);
    if (credits < minimum) {
      return NextResponse.json(
        { detail: `이 영상은 ${minimum.toLocaleString("ko-KR")}크레딧이 필요합니다. 남은 크레딧은 ${credits.toLocaleString("ko-KR")}입니다.` },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json({ detail: "크레딧을 확인하지 못했습니다." }, { status: 502 });
  }
  return session;
}

export async function requireGranted(request: NextRequest): Promise<NextResponse | null> {
  const session = await authenticate(request);
  if (session instanceof NextResponse) return session;
  try {
    const doc = await readUserDoc(session.idToken, session.user.uid);
    if (!doc) {
      return NextResponse.json({ detail: "회원가입 후 크레딧을 신청해 주세요." }, { status: 403 });
    }
    if (readInt(doc.fields?.credits) < 1 && !hasCredits(doc.fields)) {
      return NextResponse.json(
        { detail: "남은 크레딧이 없습니다. 사이트에서 크레딧을 신청해 주세요." },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json({ detail: "크레딧을 확인하지 못했습니다." }, { status: 502 });
  }
  return null;
}
