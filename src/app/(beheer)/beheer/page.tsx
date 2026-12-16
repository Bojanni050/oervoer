import Link from "next/link";
import { ExternalLink, Package, Search } from "lucide-react";
import { PageHeader } from "@/components/shell";
import { EmptyState, Stat } from "@/components/ui";
import { catalogStats, listCatalogProducts } from "@/lib/catalog";
import { dashboardStats, database } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 48;

const PART_LABELS: Record<string, string> = {
  heel: "Heel dier",
  karkas: "Karkas",
  bot: "Bot",
  spier: "Spiervlees",
  orgaan: "Orgaan",
  pens: "Pens",
  vis: "Vis",
  compleet: "Compleet",
  brok: "Brok",
  vet: "Vet",
};

const ANIMAL_LABELS: Record<string, string> = {
  HOND: "Hond",
  KAT: "Kat",
  BEIDE: "Hond & kat",
};

function formatDecimal(value: number, digits = 2): string {
  return value.toLocaleString("nl-NL", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatWeight(weightG: number | null): string {
  if (!weightG) return "";
  if (weightG >= 1000) {
    return `${(weightG / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 2 })} kg`;
  }
  return `${weightG} g`;
}

function formatPrice(priceCents: number | null): string {
  if (!priceCents) return "";
  return `€ ${(priceCents / 100).toLocaleString("nl-NL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; bron?: string; pagina?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const catalog = catalogStats(database());
  const sources = catalog.perSource.filter((source) => source.count > 0);
  const selectedSource = sources.some((source) => source.sourceKey === params.bron)
    ? (params.bron as string)
    : "";
  const page = Math.max(1, Number.parseInt(params.pagina ?? "1", 10) || 1);
  const { products, total } = listCatalogProducts(database(), {
    q: query,
    sourceKey: selectedSource || undefined,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const today = new Date().toLocaleDateString("nl-NL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const stats = dashboardStats();

  const hrefFor = (options: { bron?: string; pagina?: number }) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (options.bron) next.set("bron", options.bron);
    if (options.pagina && options.pagina > 1) next.set("pagina", String(options.pagina));
    const suffix = next.toString();
    return suffix ? `/beheer?${suffix}` : "/beheer";
  };

  const start = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(total, page * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        eyebrow={today.charAt(0).toUpperCase() + today.slice(1)}
        title="Productcatalogus"
        description="Alle producten uit de catalogus, met hun voedingswaarden. Zoek op naam of merk of filter op bron."
        actions={
          <Link href="/?tab=voercheck" className="btn btn-secondary">
            <Package className="size-4" /> Voercheck openen
          </Link>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Producten" value={catalog.active} hint="Actief in de catalogus" accent="moss" />
        <Stat
          label="Met calcium"
          value={catalog.withCalcium}
          hint={`${catalog.active - catalog.withCalcium} zonder eigen calcium`}
          accent={catalog.withCalcium < catalog.active ? "ochre" : "moss"}
        />
        <Stat
          label="Met energie"
          value={catalog.withEnergie}
          hint={`${catalog.withEnergie} van ${catalog.active} producten`}
          accent="ink"
        />
        <Stat
          label="Adviezen"
          value={stats.advices}
          hint="Berekend via de site"
          accent="ink"
        />
      </section>

      <section className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap gap-1 rounded-2xl border border-line bg-paper p-1">
            <Link
              href={hrefFor({})}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                selectedSource === "" ? "bg-moss text-white" : "text-muted hover:text-ink"
              }`}
            >
              Alle
              <span
                className={`ml-1.5 font-mono text-[0.68rem] ${
                  selectedSource === "" ? "text-white/60" : "text-muted/70"
                }`}
              >
                {catalog.active}
              </span>
            </Link>
            {sources.map((source) => {
              const active = selectedSource === source.sourceKey;
              return (
                <Link
                  key={source.sourceKey}
                  href={hrefFor({ bron: source.sourceKey })}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                    active ? "bg-moss text-white" : "text-muted hover:text-ink"
                  }`}
                >
                  {source.name}
                  <span
                    className={`ml-1.5 font-mono text-[0.68rem] ${
                      active ? "text-white/60" : "text-muted/70"
                    }`}
                  >
                    {source.count}
                  </span>
                </Link>
              );
            })}
          </nav>

          <form className="relative" action="/beheer" method="get">
            {selectedSource ? <input type="hidden" name="bron" value={selectedSource} /> : null}
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Zoek product, merk of alias…"
              className="input w-full pl-9 sm:w-72"
            />
          </form>
        </div>

        <p className="mb-3 text-xs text-muted">
          {total === 0
            ? "Geen producten gevonden."
            : `${start}–${end} van ${total} producten${selectedSource ? ` · ${sources.find((source) => source.sourceKey === selectedSource)?.name ?? selectedSource}` : ""}`}
          {catalog.lastRun
            ? ` · laatste scan ${formatDate(catalog.lastRun.startedAt)} (${catalog.lastRun.status})`
            : ""}
        </p>

        {products.length === 0 ? (
          <EmptyState
            title="Geen producten gevonden"
            description={
              query
                ? `Niets gevonden voor “${query}”. Probeer een andere zoekterm of kies een andere bron.`
                : "Er staan nog geen producten in deze bron."
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <article key={product.id} className="surface flex flex-col p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="eyebrow truncate">{product.sourceName}</p>
                    <h2 className="mt-1 font-display text-lg leading-tight">{product.name}</h2>
                    {product.brand ? (
                      <p className="mt-0.5 text-xs text-muted">{product.brand}</p>
                    ) : null}
                  </div>
                  {product.part ? (
                    <span className="pill shrink-0 border-line bg-bone text-muted">
                      {PART_LABELS[product.part] ?? product.part}
                    </span>
                  ) : null}
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
                  <div>
                    <dt className="text-muted">Calcium</dt>
                    <dd className="num mt-0.5 font-medium">
                      {product.calcium === null ? "—" : `${formatDecimal(product.calcium)} g`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Fosfor</dt>
                    <dd className="num mt-0.5 font-medium">
                      {product.fosfor === null ? "—" : `${formatDecimal(product.fosfor)} g`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Energie</dt>
                    <dd className="num mt-0.5 font-medium">
                      {product.energie === null ? "—" : `${Math.round(product.energie)} kcal`}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/70 pt-3 text-xs text-muted">
                  <span>
                    {ANIMAL_LABELS[product.animal] ?? product.animal}
                    {product.weightG ? ` · ${formatWeight(product.weightG)}` : ""}
                    {product.priceCents ? ` · ${formatPrice(product.priceCents)}` : ""}
                    {product.analysis.vocht !== undefined ? ` · ${formatDecimal(product.analysis.vocht, 1)}% vocht` : ""}
                  </span>
                  {product.url ? (
                    <a
                      href={product.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-medium text-moss hover:underline"
                    >
                      Bron <ExternalLink className="size-3" />
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}

        {pages > 1 ? (
          <nav className="mt-5 flex items-center justify-between gap-3 text-sm">
            {page > 1 ? (
              <Link href={hrefFor({ bron: selectedSource, pagina: page - 1 })} className="btn btn-secondary">
                Vorige
              </Link>
            ) : (
              <span />
            )}
            <span className="text-xs text-muted">
              Pagina {page} van {pages}
            </span>
            {page < pages ? (
              <Link href={hrefFor({ bron: selectedSource, pagina: page + 1 })} className="btn btn-secondary">
                Volgende
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </section>
    </div>
  );
}
