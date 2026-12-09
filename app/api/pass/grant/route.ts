import { NextResponse } from "next/server";

export function POST() {
  return NextResponse.json({ detail: "내 이용 상태에서 이용을 신청해 주세요." }, { status: 410 });
}
