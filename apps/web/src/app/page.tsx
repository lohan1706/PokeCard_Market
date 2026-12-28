import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-16 md:py-24">
      <p className="eyebrow">Catalogue Pokémon</p>
      <h1 className="display mt-5 max-w-3xl">
        PokéCard Market
        <span className="gradient-text mt-2 block">Tes cartes, leur prix.</span>
      </h1>
      <p className="lead mt-6">
        Parcours le catalogue, suis le prix de référence Cardmarket et garde ta collection au même
        endroit. Les fiches ouvrent aussi les offres Cardmarket et les recherches eBay.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/cards" className="btn">
          Voir les cartes
        </Link>
        <Link href="/sealed" className="btn-ghost">
          Produits scellés
        </Link>
        <Link href="/collection" className="btn-ghost">
          Collection
        </Link>
        <Link href="/register" className="btn-ghost">
          Inscription
        </Link>
      </div>
      <ul className="mt-14 grid gap-4 md:grid-cols-3">
        <li className="panel p-6">
          <p className="eyebrow">01 Catalogue</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">Les illustrations d’abord</h2>
          <p className="mt-3 text-sm leading-6 text-zinc-400">
            Cartes en français, anglais, italien, japonais et chinois, avec le prix de référence du
            jour.
          </p>
        </li>
        <li className="panel p-6">
          <p className="eyebrow">02 Scellés</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">Boosters, ETB, coffrets</h2>
          <p className="mt-3 text-sm leading-6 text-zinc-400">
            Les produits scellés ont leur propre espace, avec photo, catégorie et prix Cardmarket.
          </p>
        </li>
        <li className="panel p-6">
          <p className="eyebrow">03 Collection</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">La valeur suivie</h2>
          <p className="mt-3 text-sm leading-6 text-zinc-400">
            Ajoute tes exemplaires, note un prix vérifié et suis l’évolution de la collection.
          </p>
        </li>
      </ul>
    </main>
  );
}
