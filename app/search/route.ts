import type { NextRequest } from "next/server";
import { searchFreeJobs } from "@/lib/free-job-aggregator";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const q = searchParams.get("q");
    const city = searchParams.get("city");

    const result = await searchFreeJobs({ q, city });

    return Response.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to aggregate jobs";
    console.error(`[search/route] Unhandled error: ${message}`);
    return Response.json({ error: message }, { status: 500 });
  }
}
