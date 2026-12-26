'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buildApiUrl } from '@/lib/api';

type AlertRow = {
  id: string;
  direction: 'ABOVE' | 'BELOW';
  threshold: string;
  isActive: boolean;
  cardId: string;
  cardName: string;
  setName: string;
  variant: string;
  market: string | null;
};

type NotificationRow = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
};

type AlertsPage = {
  alerts: AlertRow[];
  notifications: NotificationRow[];
};

export function AlertsBrowser() {
  const [page, setPage] = useState<AlertsPage | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(buildApiUrl('/alerts'), { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('alerts request failed');
        }
        setPage((await response.json()) as AlertsPage);
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === 'AbortError') {
          return;
        }
        setError(true);
      });
    return () => controller.abort();
  }, []);

  async function send(path: string, method: string, body?: unknown) {
    const response = await fetch(buildApiUrl(path), {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      setError(true);
      return;
    }
    setPage((await response.json()) as AlertsPage);
  }

  if (error) {
    return (
      <p role="alert" className="mt-8 text-rose-800">
        Les alertes sont indisponibles.
      </p>
    );
  }
  if (!page) {
    return (
      <p role="status" className="mt-8 text-slate-600">
        Chargement des alertes
      </p>
    );
  }

  return (
    <div className="mt-8 grid gap-10">
      <section>
        <h2 className="text-2xl font-semibold tracking-tight">Notifications</h2>
        {page.notifications.length === 0 ? (
          <p className="mt-3 text-slate-600">Aucune notification pour le moment.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
            {page.notifications.map((notification) => (
              <li
                key={notification.id}
                className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="font-medium text-slate-900">{notification.title}</p>
                  <p className="text-sm text-slate-600">{notification.body}</p>
                </div>
                {notification.readAt ? (
                  <span className="text-sm text-slate-500">Lue</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void send(`/alerts/notifications/${notification.id}`, 'PATCH')}
                    className="text-sm font-medium text-sky-800 hover:underline"
                  >
                    Marquer comme lue
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="text-2xl font-semibold tracking-tight">Alertes</h2>
        {page.alerts.length === 0 ? (
          <p className="mt-3 text-slate-600">Aucune alerte. Ouvrez une carte pour en créer une.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
            {page.alerts.map((alert) => (
              <li
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <Link
                    href={`/cards/${alert.cardId}`}
                    className="font-medium text-sky-800 hover:underline"
                  >
                    {alert.cardName}
                  </Link>
                  <p className="text-sm text-slate-600">
                    {alert.setName} · {alert.variant} ·{' '}
                    {alert.direction === 'BELOW' ? 'passe sous' : 'passe au-dessus de'}{' '}
                    {alert.threshold} €{alert.market ? ` · prix actuel ${alert.market} €` : ''}
                    {alert.isActive ? '' : ' · suspendue'}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      void send(`/alerts/${alert.id}`, 'PATCH', { isActive: !alert.isActive })
                    }
                    className="text-sm font-medium text-sky-800 hover:underline"
                  >
                    {alert.isActive ? 'Suspendre' : 'Réactiver'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void send(`/alerts/${alert.id}`, 'DELETE')}
                    className="text-sm font-medium text-rose-800 hover:underline"
                  >
                    Supprimer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
