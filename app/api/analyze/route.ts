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
    parsedSections.length < 4 ||
    parsedSections.length > 6 ||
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

async function generateBlog(youtubeUrl: string, style: string): Promise<BlogPost> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `당신은 전문 블로그 에디터입니다. 제공된 유튜브 영상을 분석해 독자가 읽기 좋은 블로그 글로 재구성해주세요.

- 작성 문체/스타일: ${style}

규칙:
1. 도입부(intro)에는 영상의 핵심 내용을 소개하고, 글 상단에 들어갈 대표 이미지(intro_timestamp_seconds)와 캡션(intro_caption)을 정하세요.
2. 본문은 흐름에 맞게 4~6개의 섹션(sections)으로 나누세요.
3. timestamp_seconds와 intro_timestamp_seconds는 영상 안에 실제로 있는 장면의 시간(초)이어야 하며, 0 이상이어야 합니다.
4. 본문은 한국어로 자연스럽고 가독성 있게 작성하세요.`;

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
          responseSchema: blogSchema,
          temperature: 0.4,
        },
      });
      if (!response.text) throw new Error("Gemini 응답이 비어 있습니다.");
      return parseBlog(response.text);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  const message = lastError instanceof Error ? lastError.message : "영상 분석에 실패했습니다.";
  throw new Error(message);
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

  let body: { youtube_url?: unknown; style?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "JSON 본문이 필요합니다." }, { status: 400 });
  }

  const youtubeUrl = asText(body.youtube_url);
  const style = asText(body.style) || "친절한 가이드/튜토리얼형";
  if (!isYouTubeUrl(youtubeUrl)) {
    return NextResponse.json({ detail: "유튜브 주소 형식을 확인해주세요." }, { status: 400 });
  }

  try {
    const blog = await generateBlog(youtubeUrl, style);
    return NextResponse.json(blog);
  } catch (error) {
    const message = error instanceof Error ? error.message : "영상 분석에 실패했습니다.";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}
