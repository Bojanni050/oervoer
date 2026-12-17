import type { FediafReport, FediafRow, FediafStatus } from "@/lib/voercheck";

const STATUS_LABEL: Record<FediafStatus, string> = {
  laag: "tekort",
  ok: "goed",
  hoog: "te veel",
  onbekend: "onbekend",
};

const STATUS_CLASS: Record<FediafStatus, string> = {
  laag: "text-rust",
  ok: "text-moss",
  hoog: "text-rust",
  onbekend: "text-muted",
};

function formatValue(value: number): string {
  const digits = value >= 10 ? 1 : value >= 1 ? 2 : value >= 0.1 ? 3 : 4;
  return value.toLocaleString("nl-NL", { maximumFractionDigits: digits });
}

function withUnit(value: number, unit: string): string {
  return `${formatValue(value)} ${unit}`;
}

function normText(row: FediafRow): string {
  if (row.min === null && row.max === null) return "geen norm";
  if (row.min !== null && row.max !== null) return `${withUnit(row.min, row.unit)} – ${withUnit(row.max, row.unit)}`;
  if (row.min !== null) return `≥ ${withUnit(row.min, row.unit)}`;
  return `≤ ${withUnit(row.max as number, row.unit)}`;
}

function dailyMinText(row: FediafRow): string {
  if (row.dailyMin === null) return "—";
  return `≥ ${withUnit(row.dailyMin, row.unit)}`;
}

/** Volledige FEDIAF-toets: dagelijkse inname tegen minimaal nodig en de verhouding per 100 g DS. */
export function FediafTable({ report }: { report: FediafReport }) {
  const groups = [...new Set(report.rows.map((row) => row.group))];
  const tekorten = report.rows.filter((row) => row.status === "laag");
  const teVeel = report.rows.filter((row) => row.status === "hoog");
  const onbekend = report.total - report.known;

  return (
    <div className="mt-5 rounded-xl border border-line bg-paper p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="eyebrow">Volledige FEDIAF-toets</p>
        <p className="text-xs text-muted">
          {report.known} van {report.total} nutriënten te toetsen
          {report.dryFood ? " · droge-voedingnorm voor seleen/taurine" : ""}
        </p>
      </div>

      {report.known > 0 ? (
        <div className="mt-3 space-y-1.5 text-sm">
          {tekorten.length === 0 && teVeel.length === 0 ? (
            <p className="text-moss">Geen bekende tekorten of overschotten.</p>
          ) : null}
          {tekorten.map((row) => (
            <p key={`laag-${row.key}`} className="text-rust">
              <strong className="font-semibold">Tekort:</strong> {row.label}
              {row.dailyAmount !== null
                ? ` — ${withUnit(row.dailyAmount, row.unit)} per dag binnen`
                : ""}
              {row.dailyMin !== null ? `, minstens ${withUnit(row.dailyMin, row.unit)} nodig` : ""}
              {" "}({row.value === null ? "—" : withUnit(row.value, row.unit)} per 100 g DS;
              norm {normText(row)})
            </p>
          ))}
          {teVeel.map((row) => (
            <p key={`hoog-${row.key}`} className="text-rust">
              <strong className="font-semibold">Te veel:</strong> {row.label}
              {row.dailyAmount !== null
                ? ` — ${withUnit(row.dailyAmount, row.unit)} per dag binnen`
                : ""}
              {" "}({row.value === null ? "—" : withUnit(row.value, row.unit)} per 100 g DS;
              max {row.max === null ? "—" : withUnit(row.max, row.unit)})
            </p>
          ))}
        </div>
      ) : null}

      {onbekend > 0 ? (
        <p className="mt-2 text-xs text-muted">
          Nog onbekend: {onbekend} van {report.total} nutriënten. Die tellen niet als tekort en
          ook niet als voldoende; ze staan hieronder als onbekend.
        </p>
      ) : null}

      <div className="mt-3 overflow-x-auto rounded-xl border border-line">
        <table className="table w-full text-sm">
          <thead>
            <tr>
              <th className="text-left">Nutriënt</th>
              <th className="text-right">Per dag binnen</th>
              <th className="text-right">Min. per dag</th>
              <th className="text-right">Per 100 g DS</th>
              <th className="text-right">Oordeel</th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group}>
              <tr className="bg-mist/40">
                <th colSpan={5} className="py-2 text-left text-xs font-medium uppercase tracking-wide text-muted">
                  {group}
                </th>
              </tr>
              {report.rows
                .filter((row) => row.group === group)
                .map((row) => (
                  <tr key={row.key}>
                    <td>{row.label}</td>
                    <td className="num text-right">
                      {row.dailyAmount === null ? "—" : withUnit(row.dailyAmount, row.unit)}
                    </td>
                    <td className="num text-right text-muted">{dailyMinText(row)}</td>
                    <td className="num text-right text-muted">
                      {row.value === null ? "—" : withUnit(row.value, row.unit)}
                      <span className="block text-[0.68rem]">{normText(row)}</span>
                    </td>
                    <td className={`text-right text-xs ${STATUS_CLASS[row.status]}`}>
                      {STATUS_LABEL[row.status]}
                    </td>
                  </tr>
                ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        {report.summary} Ontbrekende waarden tellen als onbekend, nooit als nul of als
        &quot;compleet&quot;.
      </p>
    </div>
  );
}
