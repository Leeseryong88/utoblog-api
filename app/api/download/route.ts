import { NextRequest, NextResponse } from "next/server";
import { lookupUser, passStatus, readUserToken } from "../../../lib/access";

const INSTALLER_URL =
  "https://github.com/Leeseryong88/utoblog-api/releases/download/v1.0.0/UtoblogMakerSetup-1.0.0.exe";

export async function GET(request: NextRequest) {
  try {
    const idToken = readUserToken(request);
    const user = idToken ? await lookupUser(idToken) : null;
    if (!user) {
      return NextResponse.json({ detail: "로그인한 회원만 설치 파일을 받을 수 있습니다." }, { status: 401 });
    }
    if (!(await passStatus(idToken, user)).registered) {
      return NextResponse.json(
        { code: "registration_required", detail: "설치 파일을 받으려면 먼저 회원가입을 완료해 주세요." },
        { status: 403 },
      );
    }
    return NextResponse.json(
      { url: INSTALLER_URL, filename: "UtoblogMakerSetup-1.0.0.exe" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ detail: "설치 파일을 준비하지 못했습니다. 다시 시도해 주세요." }, { status: 502 });
  }
}
