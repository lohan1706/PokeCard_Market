import Link from 'next/link';

const LINKS = [
  { href: '/cards', label: 'Cartes' },
  { href: '/sealed', label: 'Produits scellés' },
  { href: '/collection', label: 'Collection' },
  { href: '/alerts', label: 'Alertes' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07070a]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
        <Link href="/" className="text-sm font-semibold tracking-tight text-white">
          PokéCard Market
        </Link>
        <nav className="flex flex-wrap items-center gap-1" aria-label="Navigation principale">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-zinc-300 hover:bg-white/10 hover:text-white"
            >
              {link.label}
            </Link>
          ))}
          <Link href="/login" className="btn ml-1 px-4 py-1.5 text-sm">
            Connexion
          </Link>
        </nav>
      </div>
    </header>
  );
}
