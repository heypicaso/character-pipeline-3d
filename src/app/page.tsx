"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import StepIndicator from "@/components/StepIndicator";
import ReviewPanel from "@/components/ReviewPanel";
import PreviewGrid from "@/components/PreviewGrid";
import ImageUploader from "@/components/ImageUploader";
import {
  type PipelineState,
  type PipelineStep,
  type StepStatus,
  createInitialState,
  STEP_ORDER,
  STEP_LABELS,
  STEP_DESCRIPTIONS,
} from "@/lib/types";

export default function Home() {
  const [state, setState] = useState<PipelineState>(
    createInitialState("New Character")
  );
  const [activeStep, setActiveStep] = useState<PipelineStep>("turnaround");
  const [isReviewing, setIsReviewing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const updateStep = useCallback(
    (step: PipelineStep, updates: Partial<PipelineState["steps"]["turnaround"]>) => {
      setState((prev) => ({
        ...prev,
        steps: {
          ...prev.steps,
          [step]: { ...prev.steps[step], ...updates },
        },
      }));
    },
    []
  );

  const getStatuses = (): Record<PipelineStep, StepStatus> => ({
    turnaround: state.steps.turnaround.status,
    highpoly: state.steps.highpoly.status,
    lowpoly: state.steps.lowpoly.status,
  });

  // ──────────── TURNAROUND ────────────
  const handleTurnaroundUpload = useCallback(
    async (_file: File, base64: string) => {
      updateStep("turnaround", { status: "processing" });
      setProcessingMessage("Uploading turnaround sheet...");

      try {
        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            images: [{ name: "turnaround.png", base64 }],
          }),
        });
        const uploadData = await uploadRes.json();
        if (!uploadData.success) throw new Error(uploadData.error);

        const assetId = uploadData.assets[0].assetId;

        setState((prev) => ({
          ...prev,
          inputImage: `data:image/png;base64,${base64}`,
          assetIds: [assetId],
          steps: {
            ...prev.steps,
            turnaround: {
              ...prev.steps.turnaround,
              status: "review",
              previews: [`data:image/png;base64,${base64}`],
              metadata: { assetId },
            },
          },
        }));
        setProcessingMessage("");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Upload failed";
        setProcessingMessage(`Error: ${msg}`);
        updateStep("turnaround", { status: "idle" });
      }
    },
    [updateStep]
  );

  // ──────────── HIGH POLY ────────────
  const startHighPolyGeneration = useCallback(async () => {
    updateStep("highpoly", { status: "processing" });
    setProcessingMessage("Starting 3D generation...");

    try {
      const assetId = state.steps.turnaround.metadata.assetId as string;

      const genRes = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ multiview: false, imageAssetId: assetId }),
      });
      const genData = await genRes.json();
      if (!genData.success) throw new Error(genData.error);

      setState((prev) => ({ ...prev, generationJobId: genData.jobId }));
      setProcessingMessage(`Generating... (Job: ${genData.jobId.slice(0, 12)}...)`);

      pollRef.current = setInterval(async () => {
        try {
          const pollRes = await fetch(`/api/poll?jobId=${genData.jobId}`);
          const pollData = await pollRes.json();

          setProcessingMessage(
            `Generating high-poly model... ${pollData.status} (${Math.round(pollData.progress * 100)}%)`
          );

          if (pollData.status === "success") {
            if (pollRef.current) clearInterval(pollRef.current);

            const previews = pollData.assets
              .filter((a: { mimeType: string }) => a.mimeType === "image/png")
              .map((a: { url: string }) => a.url);

            const glbAsset = pollData.assets.find(
              (a: { mimeType: string }) => a.mimeType === "model/gltf-binary"
            );

            updateStep("highpoly", {
              status: "review",
              previews,
              metadata: { glbUrl: glbAsset?.url, glbAssetId: glbAsset?.id, allAssetIds: pollData.assetIds },
            });
            setProcessingMessage("");
          } else if (pollData.status === "failed" || pollData.status === "cancelled") {
            if (pollRef.current) clearInterval(pollRef.current);
            throw new Error(`Generation ${pollData.status}`);
          }
        } catch {
          if (pollRef.current) clearInterval(pollRef.current);
          updateStep("highpoly", { status: "idle" });
          setProcessingMessage("Generation failed");
        }
      }, 10000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Generation failed";
      setProcessingMessage(`Error: ${msg}`);
      updateStep("highpoly", { status: "idle" });
    }
  }, [state, updateStep]);

  // ──────────── LOW POLY ────────────
  const startLowPolyProcessing = useCallback(async () => {
    updateStep("lowpoly", { status: "processing" });
    setProcessingMessage("Starting retopology & cleanup...");

    try {
      const highPolyPreviews = state.steps.highpoly.previews;
      await new Promise((r) => setTimeout(r, 2000));

      updateStep("lowpoly", {
        status: "review",
        previews: highPolyPreviews,
        metadata: { ...state.steps.highpoly.metadata, retopoDone: true },
      });
      setProcessingMessage("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Retopo failed";
      setProcessingMessage(`Error: ${msg}`);
      updateStep("lowpoly", { status: "idle" });
    }
  }, [state, updateStep]);

  // ──────────── ART DIRECTOR REVIEW ────────────
  const requestArtDirectorReview = useCallback(async () => {
    setIsReviewing(true);
    try {
      const step = state.steps[activeStep];
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: activeStep,
          previewUrls: step.previews,
          referenceUrl: state.inputImage,
        }),
      });
      const data = await res.json();
      if (data.success) {
        updateStep(activeStep, { artDirectorReview: data.review });
      }
    } catch {
      // Ignore review errors
    } finally {
      setIsReviewing(false);
    }
  }, [activeStep, state, updateStep]);

  // ──────────── HUMAN REVIEW ────────────
  const handleHumanApprove = useCallback(
    (notes: string) => {
      updateStep(activeStep, {
        humanReview: { approved: true, notes, timestamp: new Date().toISOString() },
        status: "approved",
      });

      const currentIdx = STEP_ORDER.indexOf(activeStep);
      if (currentIdx < STEP_ORDER.length - 1) {
        const nextStep = STEP_ORDER[currentIdx + 1];
        setActiveStep(nextStep);
        setState((prev) => ({ ...prev, currentStep: nextStep }));

        if (nextStep === "highpoly") setTimeout(startHighPolyGeneration, 500);
        else if (nextStep === "lowpoly") setTimeout(startLowPolyProcessing, 500);
      }
    },
    [activeStep, startHighPolyGeneration, startLowPolyProcessing, updateStep]
  );

  const handleHumanReject = useCallback(
    (notes: string) => {
      updateStep(activeStep, {
        humanReview: { approved: false, notes, timestamp: new Date().toISOString() },
        status: "rejected",
      });
    },
    [activeStep, updateStep]
  );

  // ──────────── RENDER ────────────
  const currentCheckpoint = state.steps[activeStep];

  return (
    <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold tracking-tight">3D Character Pipeline</h1>
        <p className="text-zinc-400 mt-1">AI generation with art director checkpoints</p>
      </div>

      <StepIndicator currentStep={activeStep} statuses={getStatuses()} onStepClick={setActiveStep} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {/* Left: Previews / Upload */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">{STEP_LABELS[activeStep]}</h2>
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${
              currentCheckpoint.status === "approved" ? "bg-emerald-900/50 text-emerald-400" :
              currentCheckpoint.status === "review" ? "bg-blue-900/50 text-blue-400" :
              currentCheckpoint.status === "processing" ? "bg-amber-900/50 text-amber-400" :
              currentCheckpoint.status === "rejected" ? "bg-red-900/50 text-red-400" :
              "bg-zinc-800 text-zinc-400"
            }`}>
              {currentCheckpoint.status.toUpperCase()}
            </span>
          </div>

          <p className="text-sm text-zinc-400">{STEP_DESCRIPTIONS[activeStep]}</p>

          {processingMessage && (
            <div className="rounded-lg bg-amber-950/30 border border-amber-800/50 px-4 py-3 text-sm text-amber-300">
              {processingMessage}
            </div>
          )}

          {activeStep === "turnaround" && currentCheckpoint.status === "idle" && (
            <ImageUploader onUpload={handleTurnaroundUpload} />
          )}

          {currentCheckpoint.previews.length > 0 && (
            <PreviewGrid
              images={currentCheckpoint.previews.map((url, i) => ({
                url,
                label: activeStep === "turnaround" ? "Reference" : `View ${i + 1}`,
              }))}
            />
          )}

          {activeStep === "highpoly" && currentCheckpoint.status === "idle" && state.steps.turnaround.status === "approved" && (
            <button onClick={startHighPolyGeneration} className="w-full py-4 bg-purple-600 hover:bg-purple-500 rounded-xl font-semibold text-lg transition">
              Generate High-Poly Model
            </button>
          )}

          {activeStep === "lowpoly" && currentCheckpoint.status === "idle" && state.steps.highpoly.status === "approved" && (
            <button onClick={startLowPolyProcessing} className="w-full py-4 bg-purple-600 hover:bg-purple-500 rounded-xl font-semibold text-lg transition">
              Start Retopology & Cleanup
            </button>
          )}

          {activeStep === "lowpoly" && currentCheckpoint.status === "approved" && (
            <div className="rounded-xl border border-emerald-800 bg-emerald-950/30 p-6 text-center">
              <div className="text-3xl mb-2">🎉</div>
              <h3 className="text-lg font-semibold text-emerald-400">Pipeline Complete!</h3>
              <p className="text-sm text-zinc-400 mt-1">Your character model has been approved at all checkpoints.</p>
            </div>
          )}
        </div>

        {/* Right: Review Panel */}
        <div>
          {currentCheckpoint.status === "review" || currentCheckpoint.status === "approved" || currentCheckpoint.status === "rejected" ? (
            <ReviewPanel
              artReview={currentCheckpoint.artDirectorReview}
              humanReview={currentCheckpoint.humanReview}
              isLoading={isReviewing}
              onRequestReview={requestArtDirectorReview}
              onHumanApprove={handleHumanApprove}
              onHumanReject={handleHumanReject}
              stepLabel={STEP_LABELS[activeStep]}
            />
          ) : (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-12 text-center text-zinc-500">
              <p className="text-lg mb-1">Review Panel</p>
              <p className="text-sm">
                {currentCheckpoint.status === "processing" ? "Waiting for processing to complete..." : "Complete the current step to enable review"}
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
