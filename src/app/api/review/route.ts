import { NextRequest, NextResponse } from "next/server";
import { reviewStep } from "@/lib/art-director";
import type { PipelineStep } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const { step, previewUrls, referenceUrl } = await req.json();

    const review = await reviewStep(
      step as PipelineStep,
      previewUrls,
      referenceUrl
    );

    return NextResponse.json({ success: true, review });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
