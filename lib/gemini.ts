import { timingSafeEqual } from "crypto";
import { GoogleGenAI, type Part } from "@google/genai";
import type { NextRequest } from "next/server";

export const MODEL = "gemini-3.5-flash-lite";

export function isYouTubeUrl(value: string): boolean {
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

export function authorized(request: NextRequest): boolean {
  const secret = process.env.UTOBLOG_API_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function asSeconds(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return null;
  return number;
}

export function createClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.");
  }
  return new GoogleGenAI({ apiKey });
}

export type VideoClip = { startSeconds: number; endSeconds: number };

export async function generateText(
  ai: GoogleGenAI,
  youtubeUrl: string,
  prompt: string,
  responseSchema: object,
  clip?: VideoClip,
): Promise<string> {
  const videoPart: Part = { fileData: { fileUri: youtubeUrl, mimeType: "video/mp4" } };
  if (clip) {
    videoPart.videoMetadata = {
      startOffset: `${Math.floor(clip.startSeconds)}s`,
      endOffset: `${Math.ceil(clip.endSeconds)}s`,
    };
  }

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts: [videoPart, { text: prompt }] }],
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
