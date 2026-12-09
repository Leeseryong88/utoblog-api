import { Type, type Part } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import {
  asSeconds,
  asText,
  createClient,
  formatTime,
  generateJson,
  imagePart,
} from "../../../lib/gemini";
import { requireGranted } from "../../../lib/access";

export const maxDuration = 90;

const MAX_FRAMES = 40;
const MAX_PICKS = 4;

const pickSchema = {
  type: Type.OBJECT,
  properties: {
    ranking: {
      type: Type.ARRAY,
      items: { type: Type.INTEGER },
      minItems: "1",
      description: "문단에 어울리는 사진 번호. 가장 잘 맞는 것부터 최대 4개",
    },
    matched: {
      type: Type.BOOLEAN,
      description: "문단 내용이 실제로 보이는 사진이 하나라도 있으면 true",
    },
  },
  required: ["ranking", "matched"],
};

export async function POST(request: NextRequest) {
  const blocked = await requireGranted(request);
  if (blocked) return blocked;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "JSON 본문이 필요합니다." }, { status: 400 });
  }

  const frames = Array.isArray(body.frames) ? body.frames.slice(0, MAX_FRAMES) : [];
  const parts: Part[] = [];
  const times: number[] = [];
  frames.forEach((frame: { t?: unknown; image?: unknown }) => {
    const image = imagePart(frame?.image);
    const t = asSeconds(frame?.t);
    if (!image || t === null) return;
    parts.push({ text: `사진 #${times.length} (${formatTime(t)})` }, image);
    times.push(t);
  });
  if (times.length === 0) {
    return NextResponse.json({ detail: "비교할 사진이 없습니다." }, { status: 400 });
  }

  const prompt = `블로그 문단 아래에 넣을 사진을 고릅니다. 아래 사진들은 같은 영상의 연속된 시점에서 뽑았습니다.

글 제목: ${asText(body.title).slice(0, 200) || "없음"}
문단 소제목: ${asText(body.heading).slice(0, 200) || "없음"}
사진 설명(캡션): ${asText(body.caption).slice(0, 300) || "없음"}
문단 본문:
${asText(body.content).slice(0, 1500) || "없음"}

고르는 기준:
1. 사진 설명과 문단이 말하는 대상, 행동, 장소가 화면에 실제로 또렷하게 보이는 사진을 우선합니다.
2. 장면 전환 중이거나 겹쳐 보이는 화면, 흔들려 흐린 화면, 검은 화면, 화면 대부분이 자막이나 로고인 화면은 고르지 않습니다.
3. 여러 장을 고를 때는 서로 다른 순간을 고릅니다.
4. ranking에는 사진 번호(#뒤 숫자, 0부터 ${times.length - 1}까지)를 가장 잘 맞는 것부터 최대 ${MAX_PICKS}개 넣습니다.
5. 문단 내용이 보이는 사진이 없어도 ranking을 비우지 말고, 그나마 가까운 사진을 1개 이상 넣은 뒤 matched를 false로 둡니다.`;

  try {
    const ai = createClient();
    const raw = await generateJson(ai, [{ text: prompt }, ...parts], pickSchema);
    const data = JSON.parse(raw) as { ranking?: unknown; matched?: unknown };
    const ranking = (Array.isArray(data.ranking) ? data.ranking : [])
      .map((value) => Number(value))
      .filter((index, i, list) => Number.isInteger(index) && index >= 0 && index < times.length && list.indexOf(index) === i)
      .slice(0, MAX_PICKS);
    if (ranking.length === 0) throw new Error("AI가 사진을 고르지 못했습니다.");
    return NextResponse.json({
      ranking,
      times: ranking.map((index) => times[index]),
      matched: data.matched !== false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "사진을 고르지 못했습니다.";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}
