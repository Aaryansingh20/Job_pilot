import type { NextRequest } from "next/server";
import {
  hydrateLiveJobDetail,
  isSafeExternalUrl,
} from "@/lib/job-detail-hydrator";

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const safeUrl = isSafeExternalUrl(rawUrl);
  if (!safeUrl) {
    return Response.json(
      { error: "Invalid or disallowed url parameter" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const result = await hydrateLiveJobDetail({
    url: safeUrl.toString(),
  });

  return Response.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
