import { Type, type Part } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import {
  asSeconds,
  asText,
  createClient,
  formatTime,
  generateText,
  imagePart,
  isYouTubeUrl,
} from "../../../lib/gemini";
import { chargeCredit, creditCost, openWriter } from "../../../lib/access";

const MAX_MOMENTS = 15;

type Moment = { timestampSeconds: number; note: string; image: Part | null };

export const maxDuration = 300;

const blogSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "블로그 전체 제목" },
    intro: { type: Type.STRING, description: "글 도입부 내용" },
    intro_caption: { type: Type.STRING, description: "대표 이미지 캡션" },
    intro_timestamp_seconds: {
      type: Type.NUMBER,
      description: "대표 이미지로 적합한 영상 시간(초)",
    },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          toc_title: { type: Type.STRING, description: "목차에 들어갈 짧은 제목" },
          heading: { type: Type.STRING, description: "본문 소제목" },
          content: { type: Type.STRING, description: "섹션 본문" },
          image_caption: { type: Type.STRING, description: "장면 이미지 캡션" },
          timestamp_seconds: { type: Type.NUMBER, description: "해당 장면의 영상 시간(초)" },
        },
        required: ["toc_title", "heading", "content", "image_caption", "timestamp_seconds"],
      },
    },
  },
  required: ["title", "intro", "intro_caption", "intro_timestamp_seconds", "sections"],
};

type BlogSection = {
  toc_title: string;
  heading: string;
  content: string;
  image_caption: string;
  timestamp_seconds: number;
};

type BlogPost = {
  title: string;
  intro: string;
  intro_caption: string;
  intro_timestamp_seconds: number;
  sections: BlogSection[];
};

function parseBlog(raw: string, expectedSections?: number): BlogPost {
  const data = JSON.parse(raw) as Partial<BlogPost>;
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const parsedSections = sections.map((section) => ({
    toc_title: asText(section?.toc_title),
    heading: asText(section?.heading),
    content: asText(section?.content),
    image_caption: asText(section?.image_caption),
    timestamp_seconds: asSeconds(section?.timestamp_seconds),
  }));

  const introTimestamp = asSeconds(data.intro_timestamp_seconds);
  const badCount = expectedSections
    ? parsedSections.length !== expectedSections
    : parsedSections.length < 3 || parsedSections.length > 8;
  if (
    !asText(data.title) ||
    !asText(data.intro) ||
    !asText(data.intro_caption) ||
    introTimestamp === null ||
    badCount ||
    parsedSections.some((section) =>
      !section.toc_title ||
      !section.heading ||
      !section.content ||
      !section.image_caption ||
      section.timestamp_seconds === null
    )
  ) {
    throw new Error("Gemini 응답 형식이 올바르지 않습니다.");
  }

  return {
    title: asText(data.title),
    intro: asText(data.intro),
    intro_caption: asText(data.intro_caption),
    intro_timestamp_seconds: introTimestamp,
    sections: parsedSections.map((section) => ({
      toc_title: section.toc_title,
      heading: section.heading,
      content: section.content,
      image_caption: section.image_caption,
      timestamp_seconds: section.timestamp_seconds as number,
    })),
  };
}

const briefingSchema = {
  type: Type.OBJECT,
  properties: {
    subject: { type: Type.STRING, description: "이 영상이 무엇을 보여 주는지 한 문단" },
    audience_value: { type: Type.STRING, description: "누가 보면 무엇을 얻게 되는지" },
    story_arc: { type: Type.STRING, description: "처음-중간-끝의 흐름" },
    concrete_details: { type: Type.STRING, description: "이름, 숫자, 재료, 순서, 주장 같은 세부 사실" },
    moments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timestamp_seconds: { type: Type.NUMBER, description: "그 장면의 시간(초)" },
          what_happens: { type: Type.STRING, description: "그 순간에 실제로 보이는 것" },
          why_it_matters: { type: Type.STRING, description: "글에서 이 장면이 필요한 이유" },
        },
        required: ["timestamp_seconds", "what_happens", "why_it_matters"],
      },
    },
  },
  required: ["subject", "audience_value", "story_arc", "concrete_details", "moments"],
};

function clipRequest(value: string): string {
  return value.replace(/[ \t]+/g, " ").trim().slice(0, 2000);
}

function readMoments(value: unknown): Moment[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_MOMENTS)
    .map((item) => ({
      timestampSeconds: asSeconds(item?.timestamp_seconds),
      note: asText(item?.note).slice(0, 300),
      image: imagePart(item?.image),
    }))
    .filter((item): item is Moment => item.timestampSeconds !== null)
    .sort((a, b) => a.timestampSeconds - b.timestampSeconds);
}

function pickedScenePrompt(moments: Moment[], cover: Moment | null): string {
  const list = moments
    .map((m, i) => `- 장면 #${i + 1} (${formatTime(m.timestampSeconds)}, ${m.timestampSeconds}초)${m.note ? ` 메모: ${m.note}` : ""}`)
    .join("\n");
  return `사용자가 영상에서 직접 고른 장면 ${moments.length}개와 그 순간의 사진을 함께 보냅니다.
${list}
${cover ? `대표 사진: ${formatTime(cover.timestampSeconds)} (${cover.timestampSeconds}초)${cover.note ? ` 메모: ${cover.note}` : ""}` : "대표 사진: 따로 고르지 않음"}

사진 배치 규칙:
1. sections는 정확히 ${moments.length}개입니다. i번째 섹션은 장면 #i의 사진 바로 위에 놓이는 문단이며, 순서를 바꾸거나 합치거나 빼지 않습니다.
2. 각 섹션은 그 사진에 실제로 보이는 것과 그 시점 앞뒤로 영상에서 일어나는 일을 중심으로 씁니다. 사진에 없는 것을 사진 설명처럼 쓰지 않습니다.
3. 각 timestamp_seconds에는 그 장면의 시간을 그대로 씁니다. image_caption은 그 사진을 보고 쓴 짧은 설명입니다.
4. 메모가 있는 장면은 메모 내용을 본문에 꼭 반영합니다.
5. ${cover ? "intro_timestamp_seconds에는 대표 사진 시간을 그대로 쓰고, intro_caption은 대표 사진 설명입니다." : "intro_timestamp_seconds에는 장면 #1의 시간을 쓰고, intro_caption은 글 전체를 대표하는 짧은 문구로 씁니다."}`;
}

async function generateBlog(
  youtubeUrl: string,
  style: string,
  writingRequest: string,
  onProgress: (step: "watch" | "write", message: string) => void,
  moments: Moment[] = [],
  cover: Moment | null = null,
): Promise<BlogPost> {
  const ai = createClient();
  const requestLine = writingRequest
    ? writingRequest
    : "별도 요청 없음. 영상 자체의 이야기에 맞춰 읽고 싶은 블로그 글로 쓴다.";

  onProgress("watch", "영상에 접속해 처음부터 끝까지 보고 있습니다");
  let briefing = "";
  try {
    briefing = await generateText(
      ai,
      youtubeUrl,
      `영상을 끝까지 보고, 글을 쓰기 전에 사실만 정리하세요. 장면 시간을 지어내지 마세요.
전체 주제, 시청자가 얻는 것, 처음-중간-끝 흐름, 구체적인 세부 사실, 그리고 글에 쓸 만한 장면 6~10개를 시간 순서대로 적으세요.`,
      briefingSchema,
    );
  } catch {
    briefing = "";
  }

  onProgress("write", "파악한 흐름으로 문단과 사진 위치를 정하고 있습니다");

  const prompt = `당신은 한국어 블로그 에디터입니다. 이미 영상을 파악한 기록을 바탕으로, 사람이 발행한 블로그 글처럼 쓰세요. 메모, 개조식, 시간 나열은 피합니다.

- 문체: ${style}
- 작성 요청: ${requestLine}
- 영상 파악 기록:
${briefing || "기록 없음. 영상을 직접 보고 전체 주제와 세부 사실을 파악한 뒤 쓰세요."}

글 규칙:
1. intro는 빈 줄로 구분된 두 문단입니다. 첫 문단은 독자가 이 글을 읽을 이유를, 둘째 문단은 영상 전체에서 가져갈 내용을 풀어 씁니다.
2. 각 section.content는 빈 줄로 구분된 2~3문단입니다. 파악 기록의 세부 사실을 문장 안에 녹이고, 그 장면 사진이 왜 여기 있는지 본문과 이어지게 씁니다.
3. heading과 toc_title은 블로그 소제목처럼 씁니다.
${moments.length > 0 ? pickedScenePrompt(moments, cover) : `4. 기본은 4~6개 섹션입니다. 작성 요청이 더 짧게 또는 더 잘게 나누라고 하면 3~8개 안에서 그 구성을 따릅니다.
5. 사진 배치도 작성 요청을 따릅니다. intro_timestamp_seconds는 글 맨 위에 놓을 대표 장면이고, 각 timestamp_seconds는 그 문단이 설명하는 바로 그 장면입니다. 요청이 없으면 결과가 보이는 영상을 맨 위에 두고, 나머지 사진은 이야기 순서대로 서로 다른 시점에 배치합니다.
6. 모든 시간은 영상에 실제로 있는 초입니다. 작성 요청과 충돌하면 사실 관계는 영상을 따르고, 순서와 강조와 말투는 요청을 따릅니다.
7. 작성 요청에 "꼭 넣을 장면"으로 MM:SS 시간이 적혀 있으면, 각 장면을 다루는 섹션을 반드시 두고 그 섹션의 timestamp_seconds를 그 시간에 맞춥니다. 장면 옆 메모가 있으면 그 내용을 본문에 반영합니다.`}`;

  const imageParts: Part[] = [];
  if (cover?.image) imageParts.push({ text: "대표 사진" }, cover.image);
  moments.forEach((m, i) => {
    if (m.image) imageParts.push({ text: `장면 #${i + 1} 사진 (${formatTime(m.timestampSeconds)})` }, m.image);
  });

  const raw = await generateText(ai, youtubeUrl, prompt, blogSchema, undefined, imageParts);
  return parseBlog(raw, moments.length || undefined);
}

export async function POST(request: NextRequest) {
  let body: {
    youtube_url?: unknown;
    style?: unknown;
    writing_request?: unknown;
    duration_seconds?: unknown;
    moments?: unknown;
    cover?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "JSON 본문이 필요합니다." }, { status: 400 });
  }

  const youtubeUrl = asText(body.youtube_url);
  const style = asText(body.style) || "친절한 가이드/튜토리얼형";
  const writingRequest = clipRequest(asText(body.writing_request));
  const duration = asSeconds(body.duration_seconds);
  if (!isYouTubeUrl(youtubeUrl)) {
    return NextResponse.json({ detail: "유튜브 주소 형식을 확인해주세요." }, { status: 400 });
  }
  if (duration === null || duration <= 0) {
    return NextResponse.json({ detail: "영상 길이를 확인해 주세요." }, { status: 400 });
  }
  const cost = creditCost(duration);
  const writer = await openWriter(request, cost);
  if (writer instanceof NextResponse) return writer;
  const moments = readMoments(body.moments);
  const cover = readMoments(body.cover ? [body.cover] : [])[0] ?? null;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };
      try {
        const blog = await generateBlog(
          youtubeUrl,
          style,
          writingRequest,
          (step, message) => send({ type: "progress", step, message }),
          moments,
          cover,
        );
        await chargeCredit(writer.idToken, writer.user, cost);
        send({ type: "result", blog });
      } catch (error) {
        const message = error instanceof Error ? error.message : "영상 분석에 실패했습니다.";
        send({ type: "error", detail: message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
