'use client';

type Point = {
  date: string;
  amount: string;
};

export function PriceChart({ points, currency = 'EUR' }: { points: Point[]; currency?: string }) {
  if (points.length === 0) {
    return <p className="mt-3 text-slate-600">Aucun historique de prix pour le moment.</p>;
  }

  const values = points.map((point) => Number(point.amount));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 640;
  const height = 220;
  const pad = 28;
  const coords = points.map((point, index) => {
    const x =
      points.length === 1 ? width / 2 : pad + (index * (width - pad * 2)) / (points.length - 1);
    const y = height - pad - ((Number(point.amount) - min) / span) * (height - pad * 2);
    return { ...point, x, y };
  });
  const line = coords.map((point) => `${point.x},${point.y}`).join(' ');
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <div className="mt-4">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full"
        role="img"
        aria-label="Courbe du prix"
      >
        <polyline fill="none" stroke="#0369a1" strokeWidth="3" points={line} />
        {coords.map((point) => (
          <circle key={point.date} cx={point.x} cy={point.y} r="4" fill="#0369a1" />
        ))}
      </svg>
      <p className="text-sm text-slate-600">
        {points.length === 1
          ? `Un seul relevé pour l’instant, le ${first?.date} : ${first?.amount} ${currency === 'EUR' ? '€' : currency}. La courbe s’allongera à chaque mise à jour quotidienne.`
          : `Du ${first?.date} au ${last?.date} · ${points.length} relevés · dernier prix ${last?.amount} ${currency === 'EUR' ? '€' : currency}`}
      </p>
    </div>
  );
}
