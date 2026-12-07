export function GET() {
  return Response.json({
    ok: true,
    gemini_key: Boolean(process.env.GEMINI_API_KEY),
    api_secret: Boolean(process.env.UTOBLOG_API_SECRET),
  });
}
