import type { NextRequest } from "next/server";
import { runMultiSourceJobPipeline } from "@/lib/job-pipeline";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const q = searchParams.get("q") ?? "";
    const workMode = searchParams.get("work_mode") ?? "All";

    const result = await runMultiSourceJobPipeline(q, workMode);
    return Response.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch live job postings";
    return Response.json({ error: message }, { status: 500 });
  }
}
