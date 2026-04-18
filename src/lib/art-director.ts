/**
 * Art Director Agent — uses Claude Vision to review 3D model outputs.
 */

import Anthropic from "@anthropic-ai/sdk";
import type { ArtDirectorReview, PipelineStep } from "./types";

const STEP_PROMPTS: Record<PipelineStep, string> = {
  turnaround: `You are an art director reviewing a turnaround sheet that has been split into individual character views.

Check for:
- Are all views clearly showing the SAME character from different angles?
- Is the front view clearly identifiable as the front?
- Is the back view clearly the back?
- Are the side views consistent with front/back?
- Is the character fully visible (not cropped)?
- Is the background clean (white/transparent)?
- Are the views high quality enough for 3D generation?`,

  highpoly: `You are an art director reviewing a high-poly 3D model generated from concept art reference views.

Compare the 3D model renders against the original reference image and check for:
- Does the 3D model match the character design from the reference?
- Are there floating geometry artifacts (disconnected mesh pieces)?
- Are there texture bleeding/seam issues?
- Is the silhouette correct from all angles?
- Are details preserved (glasses, accessories, clothing patterns)?
- Are proportions correct (head-to-body ratio, limb length)?
- Are there any self-intersections or z-fighting?
- Is the T-pose or pose correct?
- Are there holes or missing geometry?`,

  lowpoly: `You are an art director reviewing a low-poly (retopologized) 3D model.

Compare against the high-poly version and original reference, checking:
- Has the retopology preserved the character's silhouette?
- Are important details still visible at the lower polygon count?
- Is the mesh clean with good edge flow?
- Are textures still crisp or have they become blurry/stretched?
- Are UV seams visible?
- Is it ready for rigging (clean topology around joints)?
- Are there any artifacts introduced by the decimation?`,
};

export async function reviewStep(
  step: PipelineStep,
  previewUrls: string[],
  referenceUrl?: string
): Promise<ArtDirectorReview> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    // Return a placeholder review if no API key
    return {
      score: 0,
      approved: false,
      issues: [],
      summary: "Art director review unavailable — ANTHROPIC_API_KEY not set",
      timestamp: new Date().toISOString(),
    };
  }

  const client = new Anthropic({ apiKey });

  const content: Anthropic.MessageCreateParams["messages"][0]["content"] = [];

  // Add reference image if available
  if (referenceUrl) {
    content.push({ type: "text", text: "ORIGINAL REFERENCE IMAGE:" });
    content.push({
      type: "image",
      source: { type: "url", url: referenceUrl },
    });
  }

  // Add preview renders
  content.push({
    type: "text",
    text: `3D MODEL RENDERS (${step} stage):`,
  });

  for (const url of previewUrls.slice(0, 8)) {
    content.push({
      type: "image",
      source: { type: "url", url },
    });
  }

  // Add the review prompt
  content.push({
    type: "text",
    text: `${STEP_PROMPTS[step]}

Respond in valid JSON:
{
  "score": <1-10>,
  "approved": <true if score >= 7>,
  "issues": [
    {
      "severity": "critical|major|minor",
      "location": "where on the model",
      "description": "what's wrong",
      "suggestion": "how to fix it"
    }
  ],
  "summary": "1-2 sentence overall assessment"
}`,
  });

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2048,
    messages: [{ role: "user", content }],
  });

  // Parse the response
  let text =
    response.content[0].type === "text" ? response.content[0].text : "";
  text = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

  try {
    const parsed = JSON.parse(text);
    return {
      score: parsed.score || 0,
      approved: parsed.approved ?? parsed.score >= 7,
      issues: parsed.issues || [],
      summary: parsed.summary || "",
      timestamp: new Date().toISOString(),
    };
  } catch {
    return {
      score: 0,
      approved: false,
      issues: [],
      summary: `Review parse error. Raw: ${text.slice(0, 200)}`,
      timestamp: new Date().toISOString(),
    };
  }
}
