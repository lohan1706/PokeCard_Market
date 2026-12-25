'use client';

import { useState } from 'react';

export function SealedFace({
  name,
  category,
  imageUrl,
  large = false,
}: {
  name: string;
  category: string;
  imageUrl: string | null;
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const size = large ? 'h-48 w-48' : 'h-24 w-24';
  if (!imageUrl || failed) {
    return (
      <div
        className={`flex ${size} shrink-0 items-center justify-center rounded-lg bg-slate-100 px-2 text-center text-xs font-medium text-slate-600`}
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
      className={`${size} shrink-0 rounded-lg bg-slate-50 object-contain`}
      onError={() => setFailed(true)}
    />
  );
}
