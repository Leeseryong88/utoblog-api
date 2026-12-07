import { timingSafeEqual } from "crypto";
import { GoogleGenAI, Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;

const MODEL = "gemini-3.5-flash-lite";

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

function isYouTubeUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return url.pathname.length > 1;
    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      if (url.pathname === "/watch") return url.searchParams.has("v");
      return url.pathname.startsWith("/shorts/") || url.pathname.startsWith("/live/");
    }
    return false;
  } catch {
    return false;
  }
}

function authorized(request: NextRequest): boolean {
  const secret = process.env.UTOBLOG_API_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asSeconds(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return null;
  return number;
}

function parseBlog(raw: string): BlogPost {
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
  if (
    !asText(data.title) ||
    !asText(data.intro) ||
    !asText(data.intro_caption) ||
    introTimestamp === null ||
    parsedSections.length < 3 ||
    parsedSections.length > 8 ||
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
  return value.replace(/\s+/g, " ").trim().slice(0, 800);
}

async function generateText(
  ai: GoogleGenAI,
  youtubeUrl: string,
  prompt: string,
  responseSchema: object,
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: [
          {
            role: "user",
            parts: [
              { fileData: { fileUri: youtubeUrl, mimeType: "video/mp4" } },
              { text: prompt },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema,
          temperature: 0.4,
        },
      });
      if (!response.text) throw new Error("Gemini 응답이 비어 있습니다.");
      return response.text;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  const message = lastError instanceof Error ? lastError.message : "영상 분석에 실패했습니다.";
  throw new Error(message);
}

async function generateBlog(
  youtubeUrl: string,
  style: string,
  writingRequest: string,
  onProgress: (step: "watch" | "write", message: string) => void,
): Promise<BlogPost> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.");
  }

  const ai = new GoogleGenAI({ apiKey });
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
3. heading과 toc_title은 블로그 소제목처럼 씁니다. 기본은 4~6개 섹션입니다. 작성 요청이 더 짧게 또는 더 잘게 나누라고 하면 3~8개 안에서 그 구성을 따릅니다.
4. 사진 배치도 작성 요청을 따릅니다. intro_timestamp_seconds는 글 맨 위에 놓을 대표 장면이고, 각 timestamp_seconds는 그 문단이 설명하는 바로 그 장면입니다. 요청이 없으면 결과가 보이는 영상을 맨 위에 두고, 나머지 사진은 이야기 순서대로 서로 다른 시점에 배치합니다.
5. 모든 시간은 영상에 실제로 있는 초입니다. 작성 요청과 충돌하면 사실 관계는 영상을 따르고, 순서와 강조와 말투는 요청을 따릅니다.`;

  const raw = await generateText(ai, youtubeUrl, prompt, blogSchema);
  return parseBlog(raw);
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

  let body: { youtube_url?: unknown; style?: unknown; writing_request?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "JSON 본문이 필요합니다." }, { status: 400 });
  }

  const youtubeUrl = asText(body.youtube_url);
  const style = asText(body.style) || "친절한 가이드/튜토리얼형";
  const writingRequest = clipRequest(asText(body.writing_request));
  if (!isYouTubeUrl(youtubeUrl)) {
    return NextResponse.json({ detail: "유튜브 주소 형식을 확인해주세요." }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };
      try {
        const blog = await generateBlog(youtubeUrl, style, writingRequest, (step, message) => {
          send({ type: "progress", step, message });
        });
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
