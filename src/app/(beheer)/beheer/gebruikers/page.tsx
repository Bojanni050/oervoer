import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Cat, Dog, KeyRound, Mail, UserRound } from "lucide-react";
import { handlePasswordResetAction } from "@/app/beheer-actions";
import { PageHeader } from "@/components/shell";
import { EmptyState, Stat } from "@/components/ui";
import { formatAdviceGrams, styleLabel } from "@/lib/advice";
import { listOpenPasswordResetRequests, listUserOverviews } from "@/lib/db";
import { formatDate, formatKg, initials } from "@/lib/format";

export const metadata: Metadata = { title: "Geregistreerde mensen" };
export const dynamic = "force-dynamic";

export default async function BeheerGebruikersPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string }>;
}) {
  const { reset } = await searchParams;
  const overviews = listUserOverviews();
  const resetRequests = listOpenPasswordResetRequests();
  const totaalDieren = overviews.reduce((sum, entry) => sum + entry.pets.length, 0);
  const totaalAdviezen = overviews.reduce((sum, entry) => sum + entry.advices.length, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Geregistreerd"
        title="Mensen en hun dieren"
        description="Alle accounts met hun opgeslagen dieren en de adviezen die ze via de site hebben gemaakt."
      />

      {reset === "1" ? (
        <p className="mb-4 rounded-xl border border-moss/25 bg-moss-soft px-4 py-3 text-sm text-moss">
          Wachtwoord ingesteld; de aanvraag is afgehandeld en de gebruiker is uitgelogd.
        </p>
      ) : null}
      {reset === "fout" ? (
        <p className="mb-4 rounded-xl border border-rust/30 bg-rust-soft px-4 py-3 text-sm text-rust">
          Wachtwoord niet ingesteld. Kies een wachtwoord van minimaal 8 tekens en probeer het
          opnieuw.
        </p>
      ) : null}

      <section className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Mensen" value={overviews.length} hint="Geregistreerde accounts" accent="moss" />
        <Stat label="Dieren" value={totaalDieren} hint="Opgeslagen bij accounts" accent="ink" />
        <Stat label="Adviezen" value={totaalAdviezen} hint="Gekoppeld aan een account" accent="ink" />
      </section>

      {resetRequests.length > 0 ? (
        <section className="surface mb-6 p-5">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow mb-1">Wachtwoordaanvragen</p>
              <h2 className="text-xl">Openstaande aanvragen</h2>
            </div>
            <span className="text-xs text-muted">
              {resetRequests.length === 1 ? "1 aanvraag" : `${resetRequests.length} aanvragen`}
            </span>
          </div>
          <ul className="divide-y divide-line">
            {resetRequests.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <KeyRound className="size-3.5 shrink-0 text-moss" strokeWidth={1.8} />
                    {request.email}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Aangevraagd op {formatDate(request.createdAt)}
                  </p>
                </div>
                <form action={handlePasswordResetAction} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="requestId" value={request.id} />
                  <input type="hidden" name="userId" value={request.userId} />
                  <input
                    type="password"
                    name="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Nieuw wachtwoord (min. 8)"
                    aria-label={`Nieuw wachtwoord voor ${request.email}`}
                    className="input w-52 text-sm"
                  />
                  <button type="submit" className="btn btn-primary px-3 py-2 text-xs">
                    Wachtwoord instellen
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {overviews.length === 0 ? (
        <EmptyState
          title="Nog geen geregistreerde mensen"
          description="Zodra iemand een account aanmaakt, staan hier de dieren en adviezen."
        />
      ) : (
        <div className="space-y-5">
          {overviews.map(({ user, pets, advices }) => (
            <article key={user.id} className="surface overflow-hidden">
              <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-bone/40 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-moss-soft font-display text-sm text-moss">
                    {user.photoId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/foto/${user.photoId}`} alt="" className="size-full object-cover" />
                    ) : (
                      initials(user.name)
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-display text-lg leading-tight">{user.name}</span>
                      {user.role === "admin" ? (
                        <span className="pill border-moss/25 bg-moss-soft text-moss">admin</span>
                      ) : null}
                    </p>
                    <p className="flex items-center gap-1.5 truncate text-xs text-muted">
                      <Mail className="size-3" strokeWidth={1.8} />
                      {user.email}
                    </p>
                  </div>
                </div>
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <UserRound className="size-3.5" strokeWidth={1.8} />
                  Lid sinds {formatDate(user.createdAt)}
                </p>
              </header>

              <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <section>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="eyebrow">Dieren</p>
                    <span className="text-xs text-muted">
                      {pets.length === 1 ? "1 dier" : `${pets.length} dieren`}
                    </span>
                  </div>
                  {pets.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-line bg-paper/60 px-4 py-5 text-sm text-muted">
                      Nog geen dieren opgeslagen.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {pets.map((pet) => (
                        <div
                          key={pet.id}
                          className="flex items-start gap-3 rounded-xl border border-line bg-paper p-3"
                        >
                          <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-bone text-muted">
                            {pet.photoId ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`/foto/${pet.photoId}`}
                                alt={pet.name}
                                className="size-full object-cover"
                              />
                            ) : pet.ras === "KAT" ? (
                              <Cat className="size-4.5" strokeWidth={1.7} />
                            ) : (
                              <Dog className="size-4.5" strokeWidth={1.7} />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{pet.name}</span>
                            <span className="block text-xs text-muted">
                              {pet.ras === "KAT" ? "Kat" : "Hond"} · {formatKg(pet.weight, 1)}
                              {pet.pup ? " · pup" : ""}
                            </span>
                            {pet.donts.length > 0 ? (
                              <span className="mt-1 flex flex-wrap gap-1">
                                {pet.donts.slice(0, 3).map((dont) => (
                                  <span
                                    key={dont}
                                    className="rounded-full bg-rust-soft px-1.5 py-0.5 text-[0.62rem] text-rust"
                                  >
                                    geen {dont.toLowerCase()}
                                  </span>
                                ))}
                              </span>
                            ) : null}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="eyebrow">Adviezen</p>
                    <span className="text-xs text-muted">
                      {advices.length === 1 ? "1 advies" : `${advices.length} adviezen`}
                    </span>
                  </div>
                  {advices.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-line bg-paper/60 px-4 py-5 text-sm text-muted">
                      Nog geen adviezen gemaakt.
                    </p>
                  ) : (
                    <ul className="divide-y divide-line/70 overflow-hidden rounded-xl border border-line bg-paper">
                      {advices.map((advice) => (
                        <li key={advice.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-bone text-muted">
                            {advice.ras === "KAT" ? (
                              <Cat className="size-3.5" strokeWidth={1.8} />
                            ) : (
                              <Dog className="size-3.5" strokeWidth={1.8} />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {advice.animal || "Naamloos advies"}
                              <span className="ml-2 text-xs font-normal text-muted">
                                {styleLabel(advice.kind)} · {advice.packageKg} kg
                              </span>
                            </span>
                            <span className="block text-xs text-muted">
                              {advice.result?.dailyGrams
                                ? `${formatAdviceGrams(advice.result.dailyGrams)} per dag · `
                                : ""}
                              {formatDate(advice.createdAt)}
                            </span>
                          </span>
                          <Link
                            href={`/advies/${advice.id}`}
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-moss hover:underline"
                          >
                            Bekijken
                            <ArrowRight className="size-3" strokeWidth={1.9} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
