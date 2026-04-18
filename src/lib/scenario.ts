/**
 * Scenario API client for 3D generation.
 * Server-side only — credentials loaded from env.
 */

const API_BASE = "https://api.cloud.scenario.com/v1";

function getAuth(): string {
  const key = process.env.SCENARIO_API_KEY;
  if (!key) throw new Error("SCENARIO_API_KEY not set");
  return key;
}

function getTeam(): string {
  return process.env.SCENARIO_TEAM_ID || "team_HvVxoDBV66LQd56ndhCjZioX";
}

async function scenarioFetch(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: getAuth(),
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Scenario API ${res.status}: ${text}`);
  }
  return res.json();
}

// Upload a base64 image and return the asset ID
export async function uploadImage(base64: string, name: string): Promise<string> {
  const data = await scenarioFetch(`/assets?projectId=${getTeam()}`, {
    method: "POST",
    body: JSON.stringify({ image: base64, name }),
  });
  return data.asset.id;
}

// Start a multiview generation job
export async function startMultiviewGeneration(views: {
  frontImage?: string;
  backImage?: string;
  leftImage?: string;
  rightImage?: string;
}): Promise<{ jobId: string; cost: number }> {
  const payload = {
    ...views,
    faceCount: 500000,
    generateType: "Normal",
    enablePbr: true,
  };

  const data = await scenarioFetch(
    `/generate/custom/model_hunyuan-3d-pro-3-1-multiview?projectId=${getTeam()}`,
    { method: "POST", body: JSON.stringify(payload) }
  );

  return {
    jobId: data.job.jobId,
    cost: data.creativeUnitsCost || 0,
  };
}

// Start a single-image generation job
export async function startSingleGeneration(imageAssetId: string): Promise<{ jobId: string; cost: number }> {
  const payload = {
    image: imageAssetId,
    faceCount: 500000,
    generateType: "Normal",
    enablePbr: true,
  };

  const data = await scenarioFetch(
    `/generate/custom/model_hunyuan-3d-pro-3-1-i23d?projectId=${getTeam()}`,
    { method: "POST", body: JSON.stringify(payload) }
  );

  return {
    jobId: data.job.jobId,
    cost: data.creativeUnitsCost || 0,
  };
}

// Poll job status
export async function getJobStatus(jobId: string): Promise<{
  status: string;
  progress: number;
  assetIds: string[];
}> {
  const data = await scenarioFetch(`/jobs/${jobId}`);
  return {
    status: data.job.status,
    progress: data.job.progress || 0,
    assetIds: data.job.metadata?.assetIds || [],
  };
}

// Get asset URL by ID
export async function getAssetUrl(assetId: string): Promise<{ url: string; mimeType: string }> {
  const data = await scenarioFetch(`/assets/${assetId}?projectId=${getTeam()}`);
  return {
    url: data.asset.url,
    mimeType: data.asset.mimeType || "unknown",
  };
}

// Start retopology
export async function startRetopology(assetId: string): Promise<{ jobId: string }> {
  const data = await scenarioFetch(
    `/generate/custom/model_tencent-smarttopology?projectId=${getTeam()}`,
    {
      method: "POST",
      body: JSON.stringify({
        file3d: assetId,
        polygonType: "quadrilateral",
        faceLevel: "medium",
      }),
    }
  );
  return { jobId: data.job.jobId };
}

// Upload a 3D file (multipart)
export async function upload3DAsset(
  fileBuffer: Buffer,
  fileName: string,
  contentType: string = "model/gltf-binary"
): Promise<string> {
  // Step 1: Initialize upload
  const initData = await scenarioFetch(`/uploads?projectId=${getTeam()}`, {
    method: "POST",
    body: JSON.stringify({
      fileName,
      contentType,
      kind: "3d",
      parts: 1,
      fileSize: fileBuffer.length,
    }),
  });

  const uploadId = initData.upload.id;
  const presignedUrl = initData.upload.parts[0].url;

  // Step 2: PUT to presigned URL
  await fetch(presignedUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: new Uint8Array(fileBuffer),
  });

  // Step 3: Complete
  await scenarioFetch(`/uploads/${uploadId}/action?projectId=${getTeam()}`, {
    method: "POST",
    body: JSON.stringify({ action: "complete" }),
  });

  // Step 4: Poll until imported
  let entityId = "";
  while (true) {
    const poll = await scenarioFetch(`/uploads/${uploadId}?projectId=${getTeam()}`);
    if (poll.upload.status === "imported") {
      entityId = poll.upload.entityId;
      break;
    }
    if (poll.upload.status === "failed") throw new Error("3D upload failed");
    await new Promise((r) => setTimeout(r, 3000));
  }

  return entityId;
}
