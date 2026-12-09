import { NextRequest, NextResponse } from "next/server";
import { lookupUser, passStatus, readUserToken } from "../../../lib/access";

export async function GET(request: NextRequest) {
  const idToken = readUserToken(request);
  const user = idToken ? await lookupUser(idToken) : null;
  if (!user) {
    return NextResponse.json({ detail: "로그인이 필요합니다." }, { status: 401 });
  }
  try {
    return NextResponse.json(await passStatus(idToken, user));
  } catch {
    return NextResponse.json({ detail: "이용권을 확인하지 못했습니다." }, { status: 502 });
  }
}
