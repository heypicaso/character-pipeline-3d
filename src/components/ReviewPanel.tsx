"use client";

import type { ArtDirectorReview, HumanReview } from "@/lib/types";
import { useState } from "react";

interface Props {
  artReview: ArtDirectorReview | null;
  humanReview: HumanReview | null;
  isLoading: boolean;
  onRequestReview: () => void;
  onHumanApprove: (notes: string) => void;
  onHumanReject: (notes: string) => void;
  stepLabel: string;
}

export default function ReviewPanel({
  artReview,
  humanReview,
  isLoading,
  onRequestReview,
  onHumanApprove,
  onHumanReject,
  stepLabel,
}: Props) {
  const [notes, setNotes] = useState("");

  const severityColor = {
    critical: "text-red-400 bg-red-950",
    major: "text-amber-400 bg-amber-950",
    minor: "text-zinc-400 bg-zinc-800",
  };

  return (
    <div className="space-y-4">
      {/* Art Director Review */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold flex items-center gap-2">
            <span className="text-purple-400">🤖</span> Art Director Agent
          </h3>
          {!artReview && !isLoading && (
            <button
              onClick={onRequestReview}
              className="px-4 py-1.5 text-sm bg-purple-600 hover:bg-purple-500 rounded-lg transition"
            >
              Request Review
            </button>
          )}
          {isLoading && (
            <span className="text-sm text-zinc-400 animate-pulse">
              Analyzing {stepLabel}...
            </span>
          )}
        </div>

        {artReview && (
          <div className="space-y-3">
            {/* Score */}
            <div className="flex items-center gap-3">
              <div
                className={`text-2xl font-bold ${
                  artReview.score >= 7
                    ? "text-emerald-400"
                    : artReview.score >= 4
                    ? "text-amber-400"
                    : "text-red-400"
                }`}
              >
                {artReview.score}/10
              </div>
              <div
                className={`px-3 py-1 rounded-full text-sm font-medium ${
                  artReview.approved
                    ? "bg-emerald-900/50 text-emerald-400"
                    : "bg-red-900/50 text-red-400"
                }`}
              >
                {artReview.approved ? "APPROVED" : "NEEDS REVISION"}
              </div>
            </div>

            {/* Summary */}
            <p className="text-sm text-zinc-300">{artReview.summary}</p>

            {/* Issues */}
            {artReview.issues.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs text-zinc-500 uppercase tracking-wider">
                  Issues ({artReview.issues.length})
                </h4>
                {artReview.issues.map((issue, i) => (
                  <div
                    key={i}
                    className={`text-sm rounded-lg p-3 ${severityColor[issue.severity]}`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium uppercase text-xs">
                        {issue.severity}
                      </span>
                      <span className="text-zinc-500">at</span>
                      <span>{issue.location}</span>
                    </div>
                    <p>{issue.description}</p>
                    {issue.suggestion && (
                      <p className="text-zinc-500 mt-1">
                        Fix: {issue.suggestion}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!artReview && !isLoading && (
          <p className="text-sm text-zinc-500">
            No art director review yet. Click &quot;Request Review&quot; to analyze.
          </p>
        )}
      </div>

      {/* Human Review */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h3 className="font-semibold flex items-center gap-2 mb-3">
          <span className="text-blue-400">👤</span> Human Review
        </h3>

        {humanReview ? (
          <div className="space-y-2">
            <div
              className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                humanReview.approved
                  ? "bg-emerald-900/50 text-emerald-400"
                  : "bg-red-900/50 text-red-400"
              }`}
            >
              {humanReview.approved ? "APPROVED" : "REJECTED"}
            </div>
            {humanReview.notes && (
              <p className="text-sm text-zinc-300">{humanReview.notes}</p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes (optional)..."
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg p-3 text-sm resize-none h-20 focus:outline-none focus:border-zinc-500"
            />
            <div className="flex gap-2">
              <button
                onClick={() => onHumanApprove(notes)}
                className="flex-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-medium transition"
              >
                Approve & Continue
              </button>
              <button
                onClick={() => onHumanReject(notes)}
                className="flex-1 px-4 py-2 bg-red-600/80 hover:bg-red-500 rounded-lg font-medium transition"
              >
                Reject & Revise
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
