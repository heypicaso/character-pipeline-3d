import { NextRequest, NextResponse } from "next/server";
import { uploadImage } from "@/lib/scenario";

export async function POST(req: NextRequest) {
  try {
    const { images } = await req.json(); // [{ name, base64 }]

    const results = [];
    for (const img of images) {
      const assetId = await uploadImage(img.base64, img.name);
      results.push({ name: img.name, assetId });
    }

    return NextResponse.json({ success: true, assets: results });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
