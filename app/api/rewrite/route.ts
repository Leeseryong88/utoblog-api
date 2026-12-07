import { Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import {
  asSeconds,
  asText,
  authorized,
  createClient,
  generateText,
  isYouTubeUrl,
} from "../../../lib/gemini";

export const maxDuration = 120;

const CLIP_BEFORE_SECONDS = 15;
const CLIP_AFTER_SECONDS = 45;

const sectionSchema = {
  type: Type.OBJECT,
  properties: {
    toc_title: { type: Type.STRING, description: "목차에 들어갈 짧은 제목" },
    heading: { type: Type.STRING, description: "본문 소제목" },
    content: { type: Type.STRING, description: "본문. 빈 줄로 구분된 2~3문단" },
    image_caption: { type: Type.STRING, description: "장면 이미지 캡션" },
    timestamp_seconds: { type: Type.NUMBER, description: "사진으로 쓸 장면의 원본 영상 기준 시간(초)" },
  },
  required: ["toc_title", "heading", "content", "image_caption", "timestamp_seconds"],
};

type OutlineItem = { heading: string; content: string };

function readOutline(value: unknown): OutlineItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).map((item) => ({
    heading: asText(item?.heading).slice(0, 120),
    content: asText(item?.content).slice(0, 600),
  }));
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export async function POST(request: NextRequest) {
  if (!process.env.UTOBLOG_API_SECRET) {
    return NextResponse.json(
      { detail: "UTOBLOG_API_SECRET 환경 변수가 설정되지 않았습니다." },
      { status: 500 },
    );
  }
  if (!authorized(request)) {
    return NextResponse.json({ detail: "인증에 실패했습니다." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "JSON 본문이 필요합니다." }, { status: 400 });
  }

  const youtubeUrl = asText(body.youtube_url);
  if (!isYouTubeUrl(youtubeUrl)) {
    return NextResponse.json({ detail: "유튜브 주소 형식을 확인해주세요." }, { status: 400 });
  }

  const kind = body.kind === "intro" ? "intro" : "section";
  const mode = body.mode === "new" ? "new" : "rewrite";
  const style = asText(body.style) || "친절한 가이드/튜토리얼형";
  const writingRequest = asText(body.writing_request).slice(0, 2000);
  const instruction = asText(body.instruction).slice(0, 1000);
  const note = asText(body.note).slice(0, 500);
  const title = asText(body.title).slice(0, 200);
  const heading = asText(body.heading).slice(0, 200);
  const content = asText(body.content).slice(0, 4000);
  const timestamp = asSeconds(body.timestamp_seconds);
  const outline = readOutline(body.outline);

  const clip =
    timestamp === null
      ? undefined
      : {
          startSeconds: Math.max(0, timestamp - CLIP_BEFORE_SECONDS),
          endSeconds: timestamp + CLIP_AFTER_SECONDS,
        };

  const outlineText = outline.length
    ? outline.map((item, index) => `${index + 1}. ${item.heading}\n${item.content}`).join("\n\n")
    : "없음";

  const task =
    kind === "intro"
      ? `글의 도입부를 다시 씁니다. 빈 줄로 구분된 두 문단으로, 첫 문단은 독자가 읽을 이유를, 둘째 문단은 영상 전체에서 가져갈 내용을 풀어 씁니다. heading과 toc_title에는 "소개"를 넣습니다.`
      : mode === "new"
        ? `영상의 ${timestamp === null ? "해당" : formatTime(timestamp)} 장면을 다루는 새 섹션을 씁니다. 기존 섹션과 내용이 겹치지 않게, 이 장면에서 실제로 보이고 들리는 것을 중심으로 2~3문단을 씁니다.`
        : `아래 "고칠 섹션"을 다시 씁니다. 사실은 영상에서 확인합니다.`;

  const prompt = `당신은 한국어 블로그 에디터입니다. 사람이 발행한 블로그 글처럼 자연스럽게 쓰세요. 메모, 개조식, 시간 나열은 피합니다.

할 일: ${task}

- 문체: ${style}
- 처음 글을 쓸 때 받은 요청: ${writingRequest || "없음"}
- 이번 요청: ${instruction || "없음"}
${note ? `- 사용자가 이 장면에 남긴 메모: ${note}\n` : ""}${timestamp !== null ? `- 기준 장면: 원본 영상 ${formatTime(timestamp)} (${timestamp}초). 함께 보내는 영상은 이 부근만 잘라낸 구간입니다.\n` : ""}
글 제목: ${title || "없음"}

현재 글의 흐름:
${outlineText}

${kind === "intro" || mode === "rewrite" ? `고칠 ${kind === "intro" ? "도입부" : "섹션"}:\n${heading ? `${heading}\n` : ""}${content || "(비어 있음)"}\n` : ""}
규칙:
1. "이번 요청"이 길이, 말투, 구성을 말하면 그것을 가장 먼저 따릅니다. 예를 들어 "더 짧게"면 고칠 글보다 확실히 짧게, "더 자세하게"면 확실히 길게 씁니다. 요청이 없으면 2~3문단으로 씁니다. 문단은 빈 줄로 구분합니다.
2. timestamp_seconds는 잘라낸 구간 기준이 아니라 원본 영상 전체 기준 초입니다. 기준 장면이 있으면 그 시간 근처에서 사진으로 가장 좋은 순간을 고릅니다.
3. 영상에 없는 사실을 지어내지 않습니다.`;

  try {
    const ai = createClient();
    const raw = await generateText(ai, youtubeUrl, prompt, sectionSchema, clip);
    const data = JSON.parse(raw) as Record<string, unknown>;
    const result = {
      toc_title: asText(data.toc_title),
      heading: asText(data.heading),
      content: asText(data.content),
      image_caption: asText(data.image_caption),
      timestamp_seconds: asSeconds(data.timestamp_seconds) ?? timestamp ?? 0,
    };
    if (!result.content) throw new Error("Gemini 응답 형식이 올바르지 않습니다.");
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "글을 다시 쓰지 못했습니다.";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}
