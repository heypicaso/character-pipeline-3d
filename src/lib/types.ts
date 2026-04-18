export type PipelineStep = "turnaround" | "highpoly" | "lowpoly";
export type ApprovalStatus = "pending" | "approved" | "rejected" | "revision_requested";
export type StepStatus = "idle" | "processing" | "review" | "approved" | "rejected";

export interface ViewImage {
  label: string; // "front", "back", "left", "right"
  url: string;
  assetId?: string;
}

export interface ArtDirectorReview {
  score: number; // 1-10
  approved: boolean;
  issues: {
    severity: "critical" | "major" | "minor";
    location: string;
    description: string;
    suggestion: string;
  }[];
  summary: string;
  timestamp: string;
}

export interface HumanReview {
  approved: boolean;
  notes: string;
  timestamp: string;
}

export interface Checkpoint {
  step: PipelineStep;
  status: StepStatus;
  artDirectorReview: ArtDirectorReview | null;
  humanReview: HumanReview | null;
  previews: string[]; // URLs to preview images
  metadata: Record<string, unknown>;
}

export interface PipelineState {
  id: string;
  name: string;
  createdAt: string;
  currentStep: PipelineStep;
  steps: {
    turnaround: Checkpoint;
    highpoly: Checkpoint;
    lowpoly: Checkpoint;
  };
  inputImage: string | null;
  views: ViewImage[];
  generationJobId: string | null;
  assetIds: string[];
  finalModelUrl: string | null;
}

export const STEP_ORDER: PipelineStep[] = ["turnaround", "highpoly", "lowpoly"];

export const STEP_LABELS: Record<PipelineStep, string> = {
  turnaround: "Turnaround",
  highpoly: "High Poly",
  lowpoly: "Low Poly",
};

export const STEP_DESCRIPTIONS: Record<PipelineStep, string> = {
  turnaround: "Upload and split turnaround sheet into individual views",
  highpoly: "Generate high-poly 3D model from reference views",
  lowpoly: "Clean up, retopologize, and optimize for production",
};

export function createInitialState(name: string): PipelineState {
  const createCheckpoint = (step: PipelineStep): Checkpoint => ({
    step,
    status: step === "turnaround" ? "idle" : "idle",
    artDirectorReview: null,
    humanReview: null,
    previews: [],
    metadata: {},
  });

  return {
    id: crypto.randomUUID(),
    name,
    createdAt: new Date().toISOString(),
    currentStep: "turnaround",
    steps: {
      turnaround: createCheckpoint("turnaround"),
      highpoly: createCheckpoint("highpoly"),
      lowpoly: createCheckpoint("lowpoly"),
    },
    inputImage: null,
    views: [],
    generationJobId: null,
    assetIds: [],
    finalModelUrl: null,
  };
}
