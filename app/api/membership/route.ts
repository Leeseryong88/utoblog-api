import { NextRequest, NextResponse } from "next/server";
import { AccessError, lookupUser, readUserToken, registerMember } from "../../../lib/access";
import { registrationInput } from "../../../lib/registration";

export async function POST(request: NextRequest) {
  try {
    const idToken = readUserToken(request);
    const user = idToken ? await lookupUser(idToken) : null;
    if (!user) return NextResponse.json({ detail: "Google 계정으로 다시 로그인해 주세요." }, { status: 401 });

    const input = registrationInput(await request.json().catch(() => null));
    if (!input) {
      return NextResponse.json({ detail: "표시 이름과 필수 동의 항목을 확인해 주세요." }, { status: 400 });
    }

    await registerMember(idToken, user, input);
    return NextResponse.json({ registered: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AccessError) return NextResponse.json({ detail: error.message }, { status: error.status });
    return NextResponse.json({ detail: "가입 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 502 });
  }
}
