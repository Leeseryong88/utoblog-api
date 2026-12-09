import { NextRequest, NextResponse } from "next/server";
import { isUserId, lookupUser, pendingRequests, readUserToken } from "../../../../lib/access";

export async function GET(request: NextRequest) {
  try {
    const idToken = readUserToken(request);
    const user = idToken ? await lookupUser(idToken) : null;
    if (!user) return NextResponse.json({ detail: "로그인이 필요합니다." }, { status: 401 });
    if (!user.admin) return NextResponse.json({ detail: "관리자 권한이 필요합니다." }, { status: 403 });

    const cursor = request.nextUrl.searchParams.get("after");
    if (cursor !== null && !isUserId(cursor)) return NextResponse.json({ detail: "유효한 목록 위치가 필요합니다." }, { status: 400 });
    return NextResponse.json(await pendingRequests(idToken, cursor), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ detail: "신청 목록을 불러오지 못했습니다." }, { status: 502 });
  }
}
