/**
 * Voedingsadvies: dezelfde rekenregels als de picklist-wizard, maar zonder
 * concrete producten. Het advies bestaat uit grammen per dag, een verdeling
 * over maaltijden en de samenstelling van het gekozen pakket.
 */
import { CAT_FACTOR, DOG_FACTOR } from "./globals";
import {
  bandFor,
  calciumRangePer100g,
  partMinerals,
  summariseMinerals,
  type MineralBand,
  type MineralReport,
} from "./minerals";
import type { Dier, PackageKind, Portie } from "./types";

export const PACKAGE_SIZES = [5, 10, 15, 20] as const;

export const PROTEINS: Array<{ value: string; label: string }> = [
  { value: "KIP", label: "Kip" },
  { value: "RUND", label: "Rund" },
  { value: "LAM", label: "Lam" },
  { value: "EEND", label: "Eend" },
  { value: "ZALM", label: "Zalm" },
  { value: "VIS", label: "Vis (alle soorten)" },
  { value: "HERT", label: "Hert" },
  { value: "KONIJN", label: "Konijn" },
  { value: "GEIT", label: "Geit" },
  { value: "PAARD", label: "Paard" },
  { value: "PENS", label: "Pens" },
  { value: "ORGAAN", label: "Orgaan" },
];

export const ADVICE_STYLES: Record<PackageKind, { label: string; tagline: string; description: string; bestFor: string }> = {
  PLUS: {
    label: "Meer gemalen",
    tagline: "Zacht en makkelijk",
    description:
      "Een gemalen basis, aangevuld met vis en – voor honden – pens. Makkelijk te portioneren en zacht voor de tanden.",
    bestFor: "Katten, oudere honden of honden die moeite hebben met grote stukken.",
  },
  "100": {
    label: "Meer karkas",
    tagline: "Structuur en kauwwerk",
    description:
      "Meer karkas, bot en orgaan naast spiervlees. Een natuurlijker menu met meer textuur en kauwwerk.",
    bestFor: "Gezonde honden die graag kauwen. Katten krijgen de zachtere karkasvariant.",
  },
  COMBI: {
    label: "Van beide wat",
    tagline: "Afwisseling",
    description:
      "De helft meer gemalen, de helft meer karkas. Zo wisselt je dier tussen zacht en stevig voer.",
    bestFor: "Dieren die moeten wennen aan karkas of graag afwisseling hebben.",
  },
  GEMENGD: {
    label: "Gemengd brok en vlees",
    tagline: "Brok + rauw",
    description:
      "De helft van de energie komt uit DARF Vol brok, de andere helft uit een compleet rauw menu. Geef brok en rauw in aparte maaltijden.",
    bestFor: "Baasjes die het gemak van brok met vers vlees willen combineren.",
  },
};

export const STYLE_ORDER: PackageKind[] = ["PLUS", "100", "COMBI", "GEMENGD"];

export interface AdviceInput {
  animal?: string;
  ras: Dier;
  weight: number;
  pup: boolean;
  portie: Portie;
  kind: PackageKind;
  packageKg: number;
  donts: string[];
  likes?: string[];
}

export interface CompositionPart {
  key: string;
  label: string;
  percent: number;
  grams: number;
}

export interface MixedBrok {
  slug: string;
  name: string;
  url: string;
  weightG: number;
  priceCents: number;
  /** kcal per 100 g brok */
  energie: number;
  /** g calcium per 100 g brok */
  calcium: number;
  /** g fosfor per 100 g brok */
  fosfor: number;
  /** g vocht per 100 g brok */
  vocht: number;
}

export interface MixedAdvice {
  /** g rauw menu per dag */
  rawGrams: number;
  /** g brok per dag */
  brokGrams: number;
  /** Totale brok voor de dagen dat het rauwe pakket meegaat. */
  brokTotalGrams: number;
  brok: MixedBrok;
}

export interface AdviceResult {
  dailyGrams: number;
  mealGrams: number;
  mealsPerDay: number;
  days: number;
  composition: CompositionPart[];
  notes: string[];
  warnings: string[];
  /** Alleen bij de stijl GEMENGD: verdeling rauw/brok en gekozen brokproduct. */
  mixed?: MixedAdvice;
}

const PART_LABELS: Record<string, string> = {
  vis: "Vis",
  pens: "Pens",
  karkas: "Karkas",
  orgaan: "Orgaan",
  spier: "Spiervlees",
  bot: "Bot",
  gemalen: "Gemalen vlees",
};

const PART_ORDER = ["vis", "pens", "karkas", "orgaan", "spier", "bot", "gemalen"];

export function weightFactorFor(ras: Dier): number {
  return ras === "KAT" ? CAT_FACTOR : DOG_FACTOR;
}

export function dailyGramsFor(ras: Dier, weight: number): number {
  return weight * weightFactorFor(ras) * 1000;
}

/** Gemiddelde energie van het rauwe menu (kcal per 100 g), uit de samenstellingsdelen. */
export const RAW_MENU_KCAL_PER_100G = 177;

/** Aangeraden dagelijkse energie (kcal), op basis van de rauwe portie van dit dier. */
export function recommendedDailyKcalFor(ras: Dier, weight: number): number {
  return (dailyGramsFor(ras, weight) * RAW_MENU_KCAL_PER_100G) / 100;
}

export function mealsPerDayFor(pup: boolean): number {
  return pup ? 3 : 2;
}

/** Kleinste pakket dat ongeveer vier weken meegaat. */
export function recommendedPackageKg(ras: Dier, weight: number): number {
  const daily = dailyGramsFor(ras, weight);
  const target = (daily * 28) / 1000;
  return PACKAGE_SIZES.find((size) => size >= target) ?? PACKAGE_SIZES[PACKAGE_SIZES.length - 1];
}

export function daysForPackage(ras: Dier, weight: number, packageKg: number): number {
  const daily = dailyGramsFor(ras, weight);
  if (daily <= 0) return 0;
  return Math.round((packageKg * 1000) / daily);
}

type Fractions = Record<string, number>;

function emptyFractions(): Fractions {
  return PART_ORDER.reduce<Fractions>((parts, key) => {
    parts[key] = 0;
    return parts;
  }, {});
}

type RawKind = "PLUS" | "100" | "COMBI";

/**
 * Brok voor de gemengde stijl. Alleen DARF Vol: dat is de brok die ook in de
 * catalogus en de voercheck staat. De voedingswaarden komen uit dezelfde
 * DARF-analyse (per 100 g product); de verpakkingen en prijzen zijn de
 * actuele 4/14/19 kg-pakken.
 */
const MIXED_BROK_BASE: Record<
  "HOND" | "HOND_PUP" | "KAT" | "KAT_PUP",
  {
    slug: string;
    name: string;
    energie: number;
    calcium: number;
    fosfor: number;
    vocht: number;
    packs: Array<{ weightG: number; priceCents: number; url: string }>;
  }
> = {
  HOND: {
    slug: "darf-vol-regular",
    name: "DARF Vol Regular",
    energie: 395,
    calcium: 1.32,
    fosfor: 0.8,
    vocht: 4,
    packs: [
      { weightG: 4000, priceCents: 1996, url: "https://darf.nl/product/darf-vol-regular-4-kg" },
      { weightG: 19000, priceCents: 6950, url: "https://darf.nl/product/darf-vol-regular-19-kg" },
    ],
  },
  HOND_PUP: {
    slug: "darf-vol-pup",
    name: "DARF Vol Pup",
    energie: 462,
    calcium: 1,
    fosfor: 0.62,
    vocht: 5,
    packs: [
      { weightG: 4000, priceCents: 3206, url: "https://darf.nl/product/darf-vol-pup-4-kg" },
      { weightG: 14000, priceCents: 7490, url: "https://darf.nl/product/darf-vol-pup-14-kg" },
    ],
  },
  KAT: {
    slug: "darf-vol-kat",
    name: "DARF Vol Kat",
    energie: 409,
    calcium: 1.35,
    fosfor: 0.95,
    vocht: 5,
    packs: [{ weightG: 4000, priceCents: 4296, url: "https://darf.nl/product/darf-vol-kat-4-kg" }],
  },
  KAT_PUP: {
    slug: "darf-vol-kat",
    name: "DARF Vol Kat",
    energie: 409,
    calcium: 1.35,
    fosfor: 0.95,
    vocht: 5,
    packs: [{ weightG: 4000, priceCents: 4296, url: "https://darf.nl/product/darf-vol-kat-4-kg" }],
  },
};

function mixedBrokFor(ras: Dier, pup: boolean, neededGrams: number): MixedBrok {
  const key = ras === "KAT" ? (pup ? "KAT_PUP" : "KAT") : pup ? "HOND_PUP" : "HOND";
  const base = MIXED_BROK_BASE[key];
  const packs = [...base.packs].sort((a, b) => a.weightG - b.weightG);
  const pack = packs.find((entry) => entry.weightG >= neededGrams) ?? packs[packs.length - 1];
  return {
    slug: base.slug,
    name: base.name,
    url: pack.url,
    weightG: pack.weightG,
    priceCents: pack.priceCents,
    energie: base.energie,
    calcium: base.calcium,
    fosfor: base.fosfor,
    vocht: base.vocht,
  };
}

function rawKcalPer100g(composition: CompositionPart[]): number {
  const total = composition.reduce((sum, part) => sum + part.percent, 0);
  if (total <= 0) return 150;
  const weighted = composition.reduce(
    (sum, part) => sum + part.percent * (partMinerals(part.key).energie ?? 0),
    0,
  );
  return weighted > 0 ? weighted / total : 150;
}

/**
 * Recept van het 100%-menu. De percentages worden na elkaar over de
 * resterende ruimte verdeeld, precies zoals in de oorspronkelijke generator.
 */
const CARCASS_SHARE: Record<RawKind, number> = {
  PLUS: 0,
  "100": 0.3,
  COMBI: 0.15,
};

// Karkas is geen puur vleesdeel: we rekenen met een expliciete, aannemelijke
// botcorrectie zodat het bot in de karkas niet opnieuw als los bot verschijnt.
const CARCASS_BONE_RATIO = 0.45;

function recipeFor(kind: RawKind, options: { pens: boolean; vis: boolean }): Fractions {
  const parts = emptyFractions();
  const vis = options.vis ? 0.15 : 0;
  const pens = options.pens ? 0.075 : 0;
  const carcass = CARCASS_SHARE[kind];
  const carcassBone = carcass * CARCASS_BONE_RATIO;
  const carcassMeat = carcass - carcassBone;

  parts.vis = vis;
  parts.pens = pens;
  parts.karkas = carcass;
  parts.orgaan = 0.15 - pens;
  parts.bot = Math.max(0, 0.15 - carcassBone);
  parts[kind === "100" ? "spier" : "gemalen"] = 0.7 - vis - carcassMeat;

  return parts;
}

export function compositionFor(input: AdviceInput): CompositionPart[] {
  const donts = input.donts.map((value) => value.toUpperCase());
  const avoidPens = donts.includes("PENS");
  const avoidVis = donts.includes("VIS");
  const options = {
    pens: input.ras === "HOND" && !avoidPens,
    vis: !avoidVis,
  };

  const rawKind: RawKind = input.kind === "GEMENGD" ? "COMBI" : input.kind;
  const parts = recipeFor(rawKind, options);

  const packageGrams = input.packageKg * 1000;
  const composition = PART_ORDER.map((key) => {
    const percent = Math.round(parts[key] * 1000) / 10;
    return { key, label: PART_LABELS[key], percent };
  }).filter((part) => part.percent > 0);

  // Door afronding kan het totaal net geen 100% zijn; dat is visueel hinderlijk.
  if (composition.length > 0) {
    const total = composition.reduce((sum, part) => sum + part.percent, 0);
    const last = composition[composition.length - 1];
    last.percent = Math.round((last.percent + (100 - total)) * 10) / 10;
  }

  return composition.map((part) => ({
    ...part,
    grams: Math.round((part.percent / 100) * packageGrams),
  }));
}

export function buildAdvice(input: AdviceInput): AdviceResult {
  if (input.ras !== "KAT" && input.ras !== "HOND") {
    throw new Error("Kies een hond of een kat.");
  }
  if (!(input.weight >= 0.5 && input.weight <= 90)) {
    throw new Error("Vul een gewicht tussen 0,5 en 90 kg in.");
  }
  if (!["100", "PLUS", "COMBI", "GEMENGD"].includes(input.kind)) {
    throw new Error("Kies een pakketstijl.");
  }
  if (!(PACKAGE_SIZES as readonly number[]).includes(input.packageKg)) {
    throw new Error("Kies een pakketgrootte van 5, 10, 15 of 20 kg.");
  }

  const baseDailyGrams = dailyGramsFor(input.ras, input.weight);
  const mealsPerDay = mealsPerDayFor(input.pup);
  const composition = compositionFor(input);
  const notes: string[] = [];
  const warnings: string[] = [];

  let dailyGrams = baseDailyGrams;
  let days = daysForPackage(input.ras, input.weight, input.packageKg);
  let mixed: MixedAdvice | undefined;

  if (input.kind === "GEMENGD") {
    const rawKcal = rawKcalPer100g(composition);
    const dailyEnergy = (baseDailyGrams * rawKcal) / 100;
    const rawGrams = Math.round((dailyEnergy * 0.5) / (rawKcal / 100));
    const brokKey = input.ras === "KAT" ? (input.pup ? "KAT_PUP" : "KAT") : input.pup ? "HOND_PUP" : "HOND";
    const brokBase = MIXED_BROK_BASE[brokKey];
    const brokGrams = Math.round((dailyEnergy * 0.5) / (brokBase.energie / 100));
    dailyGrams = rawGrams + brokGrams;
    days = rawGrams > 0 ? Math.round((input.packageKg * 1000) / rawGrams) : 0;
    const brokTotalGrams = brokGrams * days;
    mixed = {
      rawGrams,
      brokGrams,
      brokTotalGrams,
      brok: mixedBrokFor(input.ras, input.pup, brokTotalGrams),
    };
    notes.push(
      `${mixed.rawGrams} g rauw menu en ${mixed.brokGrams} g ${mixed.brok.name} per dag (50/50 op energie). Geef brok en rauw vlees in aparte maaltijden.`,
    );
  }

  const dailyRounded = Math.round(dailyGrams);
  const mealRounded = Math.round(dailyGrams / mealsPerDay);

  if (input.donts.map((value) => value.toUpperCase()).includes("PENS")) {
    notes.push(
      input.ras === "HOND"
        ? "Pens is weggelaten. De ruimte gaat naar gemalen vlees of karkas en bot."
        : "Katten krijgen in dit menu standaard geen pens.",
    );
  }
  if (input.donts.map((value) => value.toUpperCase()).includes("VIS")) {
    notes.push("Vis is weggelaten. De rest van het menu vult de ruimte op.");
  }
  if (input.pup) {
    warnings.push(
      "Voor puppy's en kittens geldt een ander rantsoen dan voor volwassen dieren. Gebruik dit als startpunt en stem de hoeveelheid af met je dierenarts.",
    );
  }
  if (input.ras === "KAT" && input.weight > 8) {
    warnings.push(
      "Bij een gewicht boven 8 kg is het verstandig om de hoeveelheid en gezondheid met je dierenarts te bespreken.",
    );
  }

  return {
    dailyGrams: dailyRounded,
    mealGrams: mealRounded,
    mealsPerDay,
    days,
    composition,
    notes,
    warnings,
    ...(mixed ? { mixed } : {}),
  };
}

export interface AdviceMineralPart {
  key: string;
  label: string;
  grams: number;
  /** g calcium per 100 g van dit deel. */
  calcium: number | null;
  /** Bijdrage van dit deel aan het calcium in het hele pakket. */
  calciumG: number;
}

export interface AdviceMinerals {
  report: MineralReport;
  parts: AdviceMineralPart[];
  band: MineralBand;
  rangeMin: number;
  rangeMax: number | null;
  /** Calcium in het dagrantsoen, op basis van de samenstelling per 100 g. */
  dailyCalciumG: number;
}

/**
 * Calcium en fosfor van een menu, berekend uit de samenstelling. De waarden per
 * deel komen uit de analyses van de losse producten (zie `minerals.ts`); de
 * uitkomst wordt getoetst aan de FEDIAF-band van dit dier.
 */
export function adviceMinerals(
  composition: CompositionPart[],
  ras: Dier,
  pup: boolean,
  dailyGrams: number,
  mixed?: MixedAdvice | null,
): AdviceMinerals {
  const band = bandFor(ras, pup);

  if (mixed) {
    // Gemengd: de helft van de energie is rauw, de helft brok. Toets daarom
    // op droge stof en reken de rauwe delen om naar de dagelijkse grammen.
    const rawItems = composition.map((part) => ({
      grams: (part.percent / 100) * mixed.rawGrams,
      minerals: partMinerals(part.key),
      drogeStof: 30,
    }));
    const brokItem = {
      grams: mixed.brokGrams,
      minerals: {
        calcium: mixed.brok.calcium,
        fosfor: mixed.brok.fosfor,
        energie: mixed.brok.energie,
      },
      drogeStof: 100 - mixed.brok.vocht,
    };
    const items = [...rawItems, brokItem];
    const report = summariseMinerals(items, band, { basis: "drogeStof" });
    const parts: AdviceMineralPart[] = [
      ...composition.map((part) => {
        const minerals = partMinerals(part.key);
        const grams = (part.percent / 100) * mixed.rawGrams;
        return {
          key: part.key,
          label: part.label,
          grams: Math.round(grams),
          calcium: minerals.calcium,
          calciumG:
            minerals.calcium === null
              ? 0
              : Math.round(((grams * minerals.calcium) / 100) * 100) / 100,
        };
      }),
      {
        key: "brok",
        label: `Brok (${mixed.brok.name})`,
        grams: mixed.brokGrams,
        calcium: mixed.brok.calcium,
        calciumG: Math.round(((mixed.brokGrams * mixed.brok.calcium) / 100) * 100) / 100,
      },
    ];
    const dailyCalciumG = items.reduce(
      (sum, item) =>
        item.minerals.calcium === null ? sum : sum + (item.grams * item.minerals.calcium) / 100,
      0,
    );
    return {
      report,
      parts,
      band,
      rangeMin: band.calciumMinDm,
      rangeMax: band.calciumMaxDm,
      dailyCalciumG: Math.round(dailyCalciumG * 100) / 100,
    };
  }

  const items = composition.map((part) => ({
    grams: part.grams,
    minerals: partMinerals(part.key),
  }));
  const report = summariseMinerals(items, band);
  const range = calciumRangePer100g(band);
  const parts: AdviceMineralPart[] = composition.map((part) => {
    const minerals = partMinerals(part.key);
    return {
      key: part.key,
      label: part.label,
      grams: part.grams,
      calcium: minerals.calcium,
      calciumG:
        minerals.calcium === null
          ? 0
          : Math.round(((part.grams * minerals.calcium) / 100) * 100) / 100,
    };
  });
  return {
    report,
    parts,
    band,
    rangeMin: range.min,
    rangeMax: range.max,
    dailyCalciumG: Math.round(((report.calciumPer100g / 100) * dailyGrams) * 100) / 100,
  };
}

export function styleLabel(kind: PackageKind): string {
  return ADVICE_STYLES[kind]?.label ?? kind;
}

export function portieLabel(portie: Portie): string {
  if (portie === "kleine porties") return "Kleine stukken (tot 250 g)";
  if (portie === "grote porties") return "Grote stukken (vanaf 500 g)";
  return "Maakt niet uit";
}

export function packageSummary(input: AdviceInput): string {
  return `${input.packageKg} kg · ${styleLabel(input.kind)}`;
}

export function formatAdviceGrams(value: number): string {
  return `${Math.round(value).toLocaleString("nl-NL")} g`;
}

export const adviceDaysLabel = (days: number): string =>
  days === 1 ? "1 dag" : `${days} dagen`;
