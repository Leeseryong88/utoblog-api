import { NextRequest, NextResponse } from "next/server";
import { AccessError, lookupUser, readUserToken, searchUsers } from "../../../../lib/access";

export async function GET(request: NextRequest) {
  try {
    const idToken = readUserToken(request);
    const user = idToken ? await lookupUser(idToken) : null;
    if (!user) return NextResponse.json({ detail: "로그인이 필요합니다." }, { status: 401 });
    if (!user.admin) return NextResponse.json({ detail: "관리자 권한이 필요합니다." }, { status: 403 });

    const query = request.nextUrl.searchParams.get("q") ?? "";
    return NextResponse.json(await searchUsers(idToken, query), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AccessError) return NextResponse.json({ detail: error.message }, { status: error.status });
    return NextResponse.json({ detail: "사용자를 검색하지 못했습니다." }, { status: 502 });
  }
}
