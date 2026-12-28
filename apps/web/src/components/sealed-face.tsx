'use client';

import { useState } from 'react';

export function SealedFace({
  name,
  category,
  imageUrl,
  large = false,
  tile = false,
}: {
  name: string;
  category: string;
  imageUrl: string | null;
  large?: boolean;
  tile?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const size = tile ? 'h-36 w-full' : large ? 'h-48 w-48' : 'h-24 w-24';
  if (!imageUrl || failedSrc === imageUrl) {
    return (
      <div
        className={`flex ${size} shrink-0 items-center justify-center rounded-lg bg-white/5 px-2 text-center text-xs font-medium text-zinc-400`}
      >
        {category}
      </div>
    );
  }
  return (
    // Product photo is served by our API from the Cardmarket product image.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageUrl}
      alt={`Photo de ${name}`}
      className={`${size} shrink-0 rounded-lg object-contain`}
      onError={() => setFailedSrc(imageUrl)}
    />
  );
}
