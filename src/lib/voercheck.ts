import {
  bandFor,
  dietKeyFor,
  DRY_MATTER_SHARE,
  summariseMinerals,
  type MineralReport,
} from "./minerals";
import {
  fediafStandards,
  type FediafNutrientStandard,
  type NutrientKey,
} from "./fediaf";
import { dailyGramsFor, recommendedDailyKcalFor } from "./advice";
import type { Dier } from "./types";

/**
 * De voercheck: een baasje voert in wat het dier eet, wij tellen de
 * voedingsstoffen op en zetten dat naast de norm voor dat dier.
 *
 * Bewust dezelfde rekenkern als het advies (`minerals.ts`), zodat er niet twee
 * waarheden ontstaan over calcium, fosfor en de Ca:P-verhouding. Het verschil:
 * de voercheck kan rauw voer én brok bevatten. Daarom toetsen we op droge stof
 * (g per 100 g DS), niet op g per 100 g voer. Brok heeft namelijk ~90% droge
 * stof en rauw voer ~30%; as-fed vergelijken zou brok onterecht "te hoog"
 * maken. Ontbreekt de vochtwaarde van brok, dan blijft het oordeel "onbekend".
 */

export interface VoercheckItem {
  name: string;
  grams: number;
  /** g calcium per 100 g product */
  calcium: number | null;
  /** g fosfor per 100 g product */
  fosfor: number | null;
  /** kcal per 100 g product */
  energie: number | null;
  /** g eiwit per 100 g product */
  eiwit?: number | null;
  /** g vet per 100 g product */
  vet?: number | null;
  /** g vocht per 100 g product (bepaalt de droge stof) */
  vocht?: number | null;
  /** g ruwe as per 100 g product */
  as?: number | null;
  /** g ruwe celstof per 100 g product */
  celstof?: number | null;
  /** Overige nutriënten per 100 g product, in de eenheid van de FEDIAF-norm. */
  nutrients?: Partial<Record<NutrientKey, number | null>>;
  /** Brok/droogvoer: droge stof niet standaard op 30% zetten. */
  brok?: boolean;
  /** Herkomst van de cijfers: catalogus, usda, of zelf ingevoerd. */
  bron?: string;
}

export interface VoercheckTotals {
  grams: number;
  calcium: number;
  fosfor: number;
  energie: number;
  eiwit: number;
  vet: number;
  /** g calcium per 100 g voer (as-fed, alleen ter informatie) */
  calciumPer100g: number;
  /** g calcium per 100 g droge stof; null als droge stof onbekend is */
  calciumPer100gDm: number | null;
  /** g droge stof in het rantsoen; null als een brokregel geen vochtwaarde heeft */
  dryMatterGrams: number | null;
  /** g calcium per 1000 kcal */
  calciumPer1000kcal: number | null;
  caP: number | null;
  /** Aandeel van de energie uit eiwit en vet, in procenten. */
  eiwitPct: number | null;
  vetPct: number | null;
}

export type FediafStatus = "laag" | "ok" | "hoog" | "onbekend";

export interface FediafRow extends FediafNutrientStandard {
  /** Binnenkrijgen per dag (in de eenheid van de norm); null als een waarde ontbreekt. */
  dailyAmount: number | null;
  /** Minimaal nodig per dag op basis van de aangeraden energie; null zonder gewicht/norm. */
  dailyMin: number | null;
  /** Binnenkrijgen per 100 g droge stof; null als (een van) de waarden ontbreekt. */
  value: number | null;
  status: FediafStatus;
}

export interface FediafReport {
  rows: FediafRow[];
  known: number;
  total: number;
  /** True zodra er brok in het rantsoen zit (kies dan de droge-vorm-norm). */
  dryFood: boolean;
  summary: string;
}

export type PortionStatus = "weinig" | "goed" | "veel" | "onbekend";

export interface PortionReport {
  weightKg: number | null;
  /** Aangeraden rauwe portie in gram per dag (bestaande adviesregel). */
  recommendedRawGrams: number | null;
  /** Aangeraden energie in kcal per dag. */
  recommendedKcal: number | null;
  /** Werkelijk binnen gekregen energie; null als een energiewaarde ontbreekt. */
  actualKcal: number | null;
  /** Werkelijke energie gedeeld door aangeraden energie. */
  ratio: number | null;
  status: PortionStatus;
  message: string;
}

export interface VoercheckResult {
  totals: VoercheckTotals;
  report: MineralReport;
  fediaf: FediafReport;
  portion: PortionReport;
  /** Hoeveel regels geen eigen calciumwaarde hadden. */
  zonderCalcium: number;
}

function sumBy(items: VoercheckItem[], field: "calcium" | "fosfor" | "energie" | "eiwit" | "vet"): number {
  return items.reduce((sum, item) => {
    const value = item[field];
    if (value === null || value === undefined) return sum;
    return sum + (item.grams * value) / 100;
  }, 0);
}

/** g droge stof per 100 g product, of null als die voor brok ontbreekt. */
function dryMatterShare(item: VoercheckItem): number | null {
  const vocht = item.vocht;
  if (typeof vocht === "number" && Number.isFinite(vocht) && vocht >= 0 && vocht < 100) {
    return (100 - vocht) / 100;
  }
  // Rauw voer zonder vochtwaarde: dezelfde aanname als het advies (~30% DS).
  if (item.brok) return null;
  return DRY_MATTER_SHARE;
}

function nutrientValue(item: VoercheckItem, key: NutrientKey): number | null {
  if (key === "eiwit") return item.eiwit ?? null;
  if (key === "vet") return item.vet ?? null;
  if (key === "calcium") return item.calcium;
  if (key === "fosfor") return item.fosfor;
  const value = item.nutrients?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function fediafReport(
  items: VoercheckItem[],
  ras: Dier,
  pup: boolean,
  dryMatterGrams: number | null,
  recommendedKcal: number | null,
): FediafReport {
  const dryFood = items.some((item) => item.brok === true);
  const standards = fediafStandards(dietKeyFor(ras, pup), dryFood);
  const rows: FediafRow[] = standards.map((standard) => {
    const values = items.map((item) => nutrientValue(item, standard.key));
    const allKnown = values.every((value) => value !== null);
    const dailyAmount = allKnown
      ? items.reduce((sum, item, index) => sum + (item.grams * (values[index] as number)) / 100, 0)
      : null;
    const dailyMin =
      standard.min !== null && recommendedKcal !== null && recommendedKcal > 0
        ? (standard.min * recommendedKcal) / 400
        : null;
    const value =
      dailyAmount !== null && dryMatterGrams !== null && dryMatterGrams > 0
        ? (dailyAmount / dryMatterGrams) * 100
        : null;

    let status: FediafStatus = "onbekend";
    if (value !== null && dailyAmount !== null && (standard.min !== null || standard.max !== null)) {
      status = "ok";
      if (
        standard.min !== null &&
        (value < standard.min - 1e-6 ||
          (dailyMin !== null && dailyAmount < dailyMin - 1e-6))
      ) {
        status = "laag";
      } else if (standard.max !== null && value > standard.max + 1e-6) {
        status = "hoog";
      }
    }
    return { ...standard, value, dailyAmount, dailyMin, status };
  });
  const known = rows.filter((row) => row.status !== "onbekend").length;
  const low = rows.filter((row) => row.status === "laag").length;
  const high = rows.filter((row) => row.status === "hoog").length;
  const summary =
    items.length === 0
      ? "Nog niets ingevuld."
      : known === 0
        ? "Van dit rantsoen is nog geen enkel nutriënt met een FEDIAF-norm te toetsen."
        : low > 0 || high > 0
          ? `${known} van ${rows.length} nutriënten te toetsen: ${low} tekort, ${high} te veel.`
          : `${known} van ${rows.length} nutriënten te toetsen; die vallen binnen de FEDIAF-norm.`;
  return { rows, known, total: rows.length, dryFood, summary };
}

function portionReport(
  items: VoercheckItem[],
  ras: Dier,
  weightKg: number | null | undefined,
): PortionReport {
  const weight =
    typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg >= 0.5 && weightKg <= 90
      ? weightKg
      : null;
  const recommendedRawGrams = weight !== null ? Math.round(dailyGramsFor(ras, weight)) : null;
  const recommendedKcal =
    weight !== null ? Math.round(recommendedDailyKcalFor(ras, weight)) : null;
  const zonderEnergie = items.filter(
    (item) => item.energie === null || item.energie === undefined,
  ).length;
  const actualKcal =
    items.length > 0 && zonderEnergie === 0 ? Math.round(sumBy(items, "energie")) : null;

  if (items.length === 0) {
    return {
      weightKg: weight,
      recommendedRawGrams,
      recommendedKcal,
      actualKcal: null,
      ratio: null,
      status: "onbekend",
      message: "Vul eerst in wat je dier eet.",
    };
  }
  if (weight === null) {
    return {
      weightKg: null,
      recommendedRawGrams: null,
      recommendedKcal: null,
      actualKcal,
      ratio: null,
      status: "onbekend",
      message: "Vul het gewicht van je dier in om de aangeraden portie te beoordelen.",
    };
  }
  if (actualKcal === null || recommendedKcal === null || recommendedKcal <= 0) {
    return {
      weightKg: weight,
      recommendedRawGrams,
      recommendedKcal,
      actualKcal: null,
      ratio: null,
      status: "onbekend",
      message: `Energiewaarde ontbreekt voor ${zonderEnergie} regel(s): de portie is niet te beoordelen.`,
    };
  }

  const ratio = actualKcal / recommendedKcal;
  const percent = Math.round(ratio * 100);
  const basis = `${actualKcal} kcal binnen (ca. ${percent}% van de aangeraden ${recommendedKcal} kcal per dag; ${recommendedRawGrams} g rauw)`; 
  if (ratio < 0.85) {
    return {
      weightKg: weight,
      recommendedRawGrams,
      recommendedKcal,
      actualKcal,
      ratio,
      status: "weinig",
      message: `Te weinig gevoerd: ${basis}.`,
    };
  }
  if (ratio > 1.15) {
    return {
      weightKg: weight,
      recommendedRawGrams,
      recommendedKcal,
      actualKcal,
      ratio,
      status: "veel",
      message: `Te veel gevoerd: ${basis}.`,
    };
  }
  return {
    weightKg: weight,
    recommendedRawGrams,
    recommendedKcal,
    actualKcal,
    ratio,
    status: "goed",
    message: `Goed gevoerd: ${basis}.`,
  };
}

export function voercheckTotals(
  items: VoercheckItem[],
  ras: Dier,
  pup: boolean,
  options: { weightKg?: number | null } = {},
): VoercheckResult {
  const grams = items.reduce((sum, item) => sum + Math.max(0, item.grams), 0);
  const calcium = sumBy(items, "calcium");
  const fosfor = sumBy(items, "fosfor");
  const energie = sumBy(items, "energie");
  const eiwit = sumBy(items, "eiwit");
  const vet = sumBy(items, "vet");

  let dryMatterGrams: number | null = 0;
  for (const item of items) {
    const share = dryMatterShare(item);
    if (share === null) {
      dryMatterGrams = null;
      break;
    }
    if (dryMatterGrams !== null) dryMatterGrams += Math.max(0, item.grams) * share;
  }

  const report = summariseMinerals(
    items.map((item) => {
      const share = dryMatterShare(item);
      return {
        grams: item.grams,
        minerals: { calcium: item.calcium, fosfor: item.fosfor, energie: item.energie },
        drogeStof: share === null ? null : share * 100,
      };
    }),
    bandFor(ras, pup),
    { basis: "drogeStof" },
  );

  const portion = portionReport(items, ras, options.weightKg);
  const fediaf = fediafReport(items, ras, pup, dryMatterGrams, portion.recommendedKcal);

  const totals: VoercheckTotals = {
    grams,
    calcium,
    fosfor,
    energie,
    eiwit,
    vet,
    calciumPer100g: grams > 0 ? (calcium / grams) * 100 : 0,
    calciumPer100gDm:
      dryMatterGrams !== null && dryMatterGrams > 0 ? (calcium / dryMatterGrams) * 100 : null,
    dryMatterGrams,
    calciumPer1000kcal: energie > 0 ? (calcium / energie) * 1000 : null,
    caP: fosfor > 0 ? calcium / fosfor : null,
    eiwitPct: energie > 0 ? ((eiwit * 4) / energie) * 100 : null,
    vetPct: energie > 0 ? ((vet * 9) / energie) * 100 : null,
  };

  return {
    totals,
    report,
    fediaf,
    portion,
    zonderCalcium: items.filter((item) => item.calcium === null || item.calcium === undefined).length,
  };
}

/** Korte, feitelijke samenvatting onder de cijfers. */
export function voercheckSamenvatting(result: VoercheckResult): string {
  const { totals, report, fediaf } = result;
  if (totals.grams <= 0) return "Vul eerst in wat je dier eet.";
  if (result.zonderCalcium > 0) {
    return `${result.zonderCalcium} regel(s) zonder eigen analyse: die tellen niet mee in het calciumtotaal.`;
  }
  const basis = report.status === "onbekend" ? "" : ` ${fediaf.summary}`;
  return `${report.message}${basis}`;
}
