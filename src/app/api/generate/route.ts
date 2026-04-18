import { NextRequest, NextResponse } from "next/server";
import { startMultiviewGeneration, startSingleGeneration } from "@/lib/scenario";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    let result;
    if (body.multiview) {
      result = await startMultiviewGeneration({
        frontImage: body.frontImage,
        backImage: body.backImage,
        leftImage: body.leftImage,
        rightImage: body.rightImage,
      });
    } else {
      result = await startSingleGeneration(body.imageAssetId);
    }

    return NextResponse.json({ success: true, ...result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
