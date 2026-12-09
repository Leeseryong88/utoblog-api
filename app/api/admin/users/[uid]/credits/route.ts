import { NextRequest, NextResponse } from "next/server";
import { AccessError, grantCredits, isUserId, lookupUser, readUserToken } from "../../../../../../lib/access";

export async function POST(request: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    const idToken = readUserToken(request);
    const user = idToken ? await lookupUser(idToken) : null;
    if (!user) return NextResponse.json({ detail: "로그인이 필요합니다." }, { status: 401 });
    if (!user.admin) return NextResponse.json({ detail: "관리자 권한이 필요합니다." }, { status: 403 });

    const { uid } = await params;
    const input = await request.json().catch(() => null);
    if (!isUserId(uid) || typeof input?.credits !== "number") {
      return NextResponse.json({ detail: "사용자와 추가할 크레딧을 확인해 주세요." }, { status: 400 });
    }
    return NextResponse.json(await grantCredits(idToken, user, uid, input.credits, null));
  } catch (error) {
    if (error instanceof AccessError) return NextResponse.json({ detail: error.message }, { status: error.status });
    return NextResponse.json({ detail: "크레딧을 추가하지 못했습니다. 다시 시도해 주세요." }, { status: 502 });
  }
}
