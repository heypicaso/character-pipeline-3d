"use client";

interface Props {
  images: { url: string; label?: string }[];
  emptyMessage?: string;
}

export default function PreviewGrid({ images, emptyMessage = "No previews yet" }: Props) {
  if (images.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-12 text-center text-zinc-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {images.map((img, i) => (
        <div key={i} className="relative group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img.url}
            alt={img.label || `Preview ${i + 1}`}
            className="w-full aspect-square object-contain rounded-xl bg-zinc-900 border border-zinc-800"
          />
          {img.label && (
            <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/70 rounded text-xs text-zinc-300">
              {img.label}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
