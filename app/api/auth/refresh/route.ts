import { NextRequest, NextResponse } from "next/server";
import { authorized } from "../../../../lib/gemini";
import { lookupUser, refreshFirebaseToken } from "../../../../lib/access";

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ detail: "인증에 실패했습니다." }, { status: 401 });
  }
  let refreshToken = "";
  try {
    const body = await request.json();
    refreshToken = typeof body.refreshToken === "string" ? body.refreshToken : "";
  } catch {
    refreshToken = "";
  }
  if (refreshToken.length < 20) {
    return NextResponse.json({ detail: "로그인 정보가 올바르지 않습니다." }, { status: 400 });
  }
  const refreshed = await refreshFirebaseToken(refreshToken);
  if (!refreshed) {
    return NextResponse.json({ detail: "로그인이 만료되었습니다. 다시 로그인해 주세요." }, { status: 401 });
  }
  const user = await lookupUser(refreshed.idToken);
  return NextResponse.json({
    idToken: refreshed.idToken,
    refreshToken: refreshed.refreshToken,
    expiresIn: refreshed.expiresIn,
    email: user?.email ?? "",
    name: user?.name ?? "",
    uid: user?.uid ?? "",
  });
}
