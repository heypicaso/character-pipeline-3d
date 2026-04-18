import { NextRequest, NextResponse } from "next/server";
import { getJobStatus, getAssetUrl } from "@/lib/scenario";

export async function GET(req: NextRequest) {
  try {
    const jobId = req.nextUrl.searchParams.get("jobId");
    if (!jobId) return NextResponse.json({ error: "jobId required" }, { status: 400 });

    const status = await getJobStatus(jobId);

    // If success, resolve asset URLs
    let assets: { id: string; url: string; mimeType: string }[] = [];
    if (status.status === "success" && status.assetIds.length > 0) {
      assets = await Promise.all(
        status.assetIds.map(async (id) => {
          const { url, mimeType } = await getAssetUrl(id);
          return { id, url, mimeType };
        })
      );
    }

    return NextResponse.json({ ...status, assets });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
