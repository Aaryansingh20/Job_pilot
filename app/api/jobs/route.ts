import type { NextRequest } from "next/server";
import { runMultiSourceJobPipeline } from "@/lib/job-pipeline";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const q = searchParams.get("q") ?? "";
    const location = searchParams.get("location") ?? "";
    const includeRemoteParam = searchParams.get("include_remote");
    const includeRemote =
      includeRemoteParam === null
        ? location.trim().length === 0
        : includeRemoteParam !== "false";
    const workMode = searchParams.getAll("work_mode").join(",") || "All";
    const datePosted = searchParams.get("date_posted") ?? "any";
    const experience = searchParams.getAll("experience").join(",") || "all";
    const employmentType =
      searchParams.getAll("employment_type").join(",") || "all";
    const salaryOnly = searchParams.get("salary_only") === "true";
    const source = searchParams.get("source") ?? "all";
    const sort = searchParams.get("sort") ?? "relevance";
    const limitRaw = searchParams.get("limit");
    const limit = limitRaw ? Number.parseInt(limitRaw, 10) : undefined;

    const result = await runMultiSourceJobPipeline({
      q,
      location,
      includeRemote,
      workMode,
      datePosted,
      experience,
      employmentType,
      salaryOnly,
      source,
      sort,
      limit: Number.isFinite(limit) ? limit : undefined,
    });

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
