import Link from 'next/link';

const LINKS = [
  { href: '/cards', label: 'Cartes' },
  { href: '/sealed', label: 'Produits scellés' },
  { href: '/collection', label: 'Collection' },
  { href: '/alerts', label: 'Alertes' },
  { href: '/deals', label: 'Meilleures affaires' },
  { href: '/trends', label: 'Tendances' },
];

export function SiteHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
        <Link href="/" className="text-sm font-semibold tracking-wide text-sky-800">
          PokéCard Market
        </Link>
        <nav className="flex flex-wrap items-center gap-2" aria-label="Navigation principale">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
