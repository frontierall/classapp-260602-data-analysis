import type { NextRequest } from "next/server";

const ALLOWED_HOST = "docs.google.com";

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");

  if (!url) {
    return Response.json({ error: "url 파라미터가 필요합니다." }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return Response.json({ error: "유효하지 않은 URL입니다." }, { status: 400 });
  }

  if (parsed.hostname !== ALLOWED_HOST || !parsed.pathname.includes("/spreadsheets/")) {
    return Response.json({ error: "Google Sheets URL만 허용됩니다." }, { status: 403 });
  }

  const upstream = await fetch(url, { redirect: "follow" });
  if (!upstream.ok) {
    return Response.json(
      { error: "시트를 가져올 수 없습니다. 공개 설정을 확인하세요." },
      { status: upstream.status }
    );
  }

  const csv = await upstream.text();
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8" },
  });
}
