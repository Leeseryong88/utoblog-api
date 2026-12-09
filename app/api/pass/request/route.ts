import { NextRequest, NextResponse } from "next/server";
import { AccessError, lookupUser, readUserToken, requestAccess } from "../../../../lib/access";

export async function POST(request: NextRequest) {
  try {
    const idToken = readUserToken(request);
    const user = idToken ? await lookupUser(idToken) : null;
    if (!user) return NextResponse.json({ detail: "다시 로그인해 주세요." }, { status: 401 });
    return NextResponse.json(await requestAccess(idToken, user));
  } catch (error) {
    if (error instanceof AccessError) return NextResponse.json({ detail: error.message }, { status: error.status });
    return NextResponse.json({ detail: "이용 신청을 저장하지 못했습니다. 상태를 다시 확인해 주세요." }, { status: 502 });
  }
}
