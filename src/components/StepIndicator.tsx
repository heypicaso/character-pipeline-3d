"use client";

import { STEP_ORDER, STEP_LABELS, type PipelineStep, type StepStatus } from "@/lib/types";

const STATUS_COLORS: Record<StepStatus, string> = {
  idle: "bg-zinc-700 border-zinc-600",
  processing: "bg-amber-900/50 border-amber-500 animate-pulse",
  review: "bg-blue-900/50 border-blue-500",
  approved: "bg-emerald-900/50 border-emerald-500",
  rejected: "bg-red-900/50 border-red-500",
};

const STATUS_ICONS: Record<StepStatus, string> = {
  idle: "",
  processing: "⏳",
  review: "👁",
  approved: "✓",
  rejected: "✗",
};

interface Props {
  currentStep: PipelineStep;
  statuses: Record<PipelineStep, StepStatus>;
  onStepClick: (step: PipelineStep) => void;
}

export default function StepIndicator({ currentStep, statuses, onStepClick }: Props) {
  return (
    <div className="flex items-center justify-center gap-2 py-6">
      {STEP_ORDER.map((step, i) => {
        const status = statuses[step];
        const isCurrent = step === currentStep;

        return (
          <div key={step} className="flex items-center">
            <button
              onClick={() => onStepClick(step)}
              className={`
                flex items-center gap-2 px-5 py-3 rounded-xl border-2 transition-all
                ${STATUS_COLORS[status]}
                ${isCurrent ? "ring-2 ring-white/30 scale-105" : "opacity-70 hover:opacity-100"}
              `}
            >
              <span className="text-lg">{STATUS_ICONS[status]}</span>
              <div className="text-left">
                <div className="text-xs text-zinc-400 uppercase tracking-wider">
                  Step {i + 1}
                </div>
                <div className="font-semibold">{STEP_LABELS[step]}</div>
              </div>
            </button>
            {i < STEP_ORDER.length - 1 && (
              <div
                className={`w-12 h-0.5 mx-1 ${
                  statuses[step] === "approved" ? "bg-emerald-500" : "bg-zinc-700"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
