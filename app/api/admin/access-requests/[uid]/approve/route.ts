import { NextRequest, NextResponse } from "next/server";
import { AccessError, approveAccess, isUserId, lookupUser, readUserToken } from "../../../../../../lib/access";

export async function POST(request: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    const idToken = readUserToken(request);
    const user = idToken ? await lookupUser(idToken) : null;
    if (!user) return NextResponse.json({ detail: "로그인이 필요합니다." }, { status: 401 });
    if (!user.admin) return NextResponse.json({ detail: "관리자 권한이 필요합니다." }, { status: 403 });

    const { uid } = await params;
    const input = await request.json().catch(() => null);
    if (!isUserId(uid) || typeof input?.requestedAt !== "string" || typeof input?.days !== "number") {
      return NextResponse.json({ detail: "승인할 신청과 이용 일수를 확인해 주세요." }, { status: 400 });
    }
    return NextResponse.json(await approveAccess(idToken, user, uid, input.requestedAt, input.days));
  } catch (error) {
    if (error instanceof AccessError) return NextResponse.json({ detail: error.message }, { status: error.status });
    return NextResponse.json({ detail: "승인을 저장하지 못했습니다. 신청 목록을 다시 확인해 주세요." }, { status: 502 });
  }
}
