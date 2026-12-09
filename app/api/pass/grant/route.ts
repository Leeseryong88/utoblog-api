import { NextRequest, NextResponse } from "next/server";
import { grantPass, lookupUser, readUserToken } from "../../../../lib/access";

export async function POST(request: NextRequest) {
  const idToken = readUserToken(request);
  const user = idToken ? await lookupUser(idToken) : null;
  if (!user) {
    return NextResponse.json({ detail: "로그인이 필요합니다." }, { status: 401 });
  }
  try {
    return NextResponse.json(await grantPass(idToken, user));
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 400) : "이용권을 적용하지 못했습니다.";
    return NextResponse.json({ detail }, { status: 502 });
  }
}
