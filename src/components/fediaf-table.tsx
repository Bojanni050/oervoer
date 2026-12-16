import type { FediafReport, FediafRow, FediafStatus } from "@/lib/voercheck";

const STATUS_LABEL: Record<FediafStatus, string> = {
  laag: "onder de norm",
  ok: "binnen de norm",
  hoog: "boven de norm",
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

function normText(row: FediafRow): string {
  if (row.min === null && row.max === null) return "geen norm";
  if (row.min !== null && row.max !== null) return `${formatValue(row.min)} – ${formatValue(row.max)} ${row.unit}`;
  if (row.min !== null) return `≥ ${formatValue(row.min)} ${row.unit}`;
  return `≤ ${formatValue(row.max as number)} ${row.unit}`;
}

/** Volledige FEDIAF-toets per 100 g droge stof, gegroepeerd per nutriëntgroep. */
export function FediafTable({ report }: { report: FediafReport }) {
  const groups = [...new Set(report.rows.map((row) => row.group))];
  return (
    <div className="mt-4">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <p className="eyebrow">Volledige FEDIAF-toets · per 100 g droge stof</p>
        <p className="text-xs text-muted">
          {report.known} van {report.total} nutriënten te toetsen
          {report.dryFood ? " · droge-voedingnorm voor seleen/taurine" : ""}
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="table w-full text-sm">
          <thead>
            <tr>
              <th className="text-left">Nutriënt</th>
              <th className="text-right">Binnenkrijgen</th>
              <th className="text-right">Norm</th>
              <th className="text-right">Oordeel</th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group}>
              <tr className="bg-mist/40">
                <th colSpan={4} className="py-2 text-left text-xs font-medium uppercase tracking-wide text-muted">
                  {group}
                </th>
              </tr>
              {report.rows
                .filter((row) => row.group === group)
                .map((row) => (
                  <tr key={row.key}>
                    <td>{row.label}</td>
                    <td className="num text-right">
                      {row.value === null ? "—" : `${formatValue(row.value)} ${row.unit}`}
                    </td>
                    <td className="num text-right text-muted">{normText(row)}</td>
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
        {report.summary} Ontbrekende waarden tellen als onbekend, nooit als nul of als &quot;compleet&quot;.
      </p>
    </div>
  );
}
