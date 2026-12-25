'use client';

import { useState } from 'react';

export function SealedFace({
  name,
  category,
  imageUrl,
  fallbackImageUrl,
}: {
  name: string;
  category: string;
  imageUrl: string | null;
  fallbackImageUrl: string | null;
}) {
  const [src, setSrc] = useState(imageUrl ?? fallbackImageUrl);
  if (!src) {
    return (
      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg bg-slate-100 px-2 text-center text-xs font-medium text-slate-600">
        {category}
      </div>
    );
  }
  return (
    // Hotlink only: set artwork stays hosted by TCGdex.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`Visuel de ${name}`}
      className="h-24 w-24 shrink-0 rounded-lg bg-slate-50 object-contain"
      onError={() => {
        if (fallbackImageUrl && src !== fallbackImageUrl) {
          setSrc(fallbackImageUrl);
          return;
        }
        setSrc(null);
      }}
    />
  );
}
