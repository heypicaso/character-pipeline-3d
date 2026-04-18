"use client";

import { useCallback, useState } from "react";

interface Props {
  onUpload: (file: File, base64: string) => void;
  label?: string;
  accept?: string;
}

export default function ImageUploader({
  onUpload,
  label = "Drop turnaround sheet here",
  accept = "image/png,image/jpeg,image/webp",
}: Props) {
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        setPreview(dataUrl);
        // Extract base64 (remove data:image/...;base64, prefix)
        const base64 = dataUrl.split(",")[1];
        onUpload(file, base64);
      };
      reader.readAsDataURL(file);
    },
    [onUpload]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
      }}
      className={`
        relative border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer
        ${
          dragOver
            ? "border-purple-500 bg-purple-950/20"
            : "border-zinc-700 hover:border-zinc-500 bg-zinc-900/30"
        }
      `}
    >
      {preview ? (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Uploaded turnaround"
            className="max-h-64 mx-auto rounded-lg"
          />
          <p className="text-sm text-zinc-400">Click or drop to replace</p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="text-4xl">🎨</div>
          <p className="text-zinc-300 font-medium">{label}</p>
          <p className="text-sm text-zinc-500">
            PNG, JPEG, or WebP
          </p>
        </div>
      )}

      <input
        type="file"
        accept={accept}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
        className="absolute inset-0 opacity-0 cursor-pointer"
      />
    </div>
  );
}
