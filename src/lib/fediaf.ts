/**
 * FEDIAF 2025-normen voor de volledige voercheck, per 100 g droge stof.
 *
 * Overgenomen uit de tabellen III-3a (hond) en III-4a (kat), kolommen die
 * passen bij de levensfase: volwassen hond 95 kcal/kg^0,75, vroege groei,
 * volwassen kat 75 kcal/kg^0,67 en groei. De waarden zijn dezelfde kolommen
 * als de calciumband in `minerals.ts`, zodat er één norm blijft.
 *
 * Let op: FEDIAF geeft voor seleen en taurine aparte minima voor natte
 * (rauwe/complete) en droge voeding. Zodra er brok in het rantsoen zit,
 * gebruiken we het droge-voedingminimum; bij een volledig rauw rantsoen het
 * natte minimum.
 */
import type { DietKey } from "./minerals";

export type NutrientKey =
  | "eiwit"
  | "arginine"
  | "histidine"
  | "isoleucine"
  | "leucine"
  | "lysine"
  | "methionine"
  | "methionineCystine"
  | "phenylalanine"
  | "phenylalanineTyrosine"
  | "threonine"
  | "tryptophan"
  | "valine"
  | "taurine"
  | "vet"
  | "linolzuur"
  | "arachidonzuur"
  | "alfaLinoleenzuur"
  | "epaDha"
  | "calcium"
  | "fosfor"
  | "kalium"
  | "natrium"
  | "chloride"
  | "magnesium"
  | "koper"
  | "jodium"
  | "ijzer"
  | "mangaan"
  | "seleen"
  | "zink"
  | "vitamineA"
  | "vitamineD"
  | "vitamineE"
  | "vitamineB1"
  | "vitamineB2"
  | "vitamineB5"
  | "vitamineB6"
  | "vitamineB12"
  | "vitamineB3"
  | "vitamineB9"
  | "vitamineB7"
  | "choline"
  | "vitamineK";

export type NutrientGroup = "Eiwit en vet" | "Aminozuren" | "Vetzuren" | "Mineralen" | "Vitaminen";

export interface NutrientMeta {
  label: string;
  unit: string;
  group: NutrientGroup;
}

export const NUTRIENT_META: Record<NutrientKey, NutrientMeta> = {
  eiwit: { label: "Eiwit (ruw)", unit: "g", group: "Eiwit en vet" },
  vet: { label: "Vet (ruw)", unit: "g", group: "Eiwit en vet" },
  arginine: { label: "Arginine", unit: "g", group: "Aminozuren" },
  histidine: { label: "Histidine", unit: "g", group: "Aminozuren" },
  isoleucine: { label: "Isoleucine", unit: "g", group: "Aminozuren" },
  leucine: { label: "Leucine", unit: "g", group: "Aminozuren" },
  lysine: { label: "Lysine", unit: "g", group: "Aminozuren" },
  methionine: { label: "Methionine", unit: "g", group: "Aminozuren" },
  methionineCystine: { label: "Methionine + cystine", unit: "g", group: "Aminozuren" },
  phenylalanine: { label: "Phenylalanine", unit: "g", group: "Aminozuren" },
  phenylalanineTyrosine: { label: "Phenylalanine + tyrosine", unit: "g", group: "Aminozuren" },
  threonine: { label: "Threonine", unit: "g", group: "Aminozuren" },
  tryptophan: { label: "Tryptofaan", unit: "g", group: "Aminozuren" },
  valine: { label: "Valine", unit: "g", group: "Aminozuren" },
  taurine: { label: "Taurine", unit: "g", group: "Aminozuren" },
  linolzuur: { label: "Linolzuur (omega-6)", unit: "g", group: "Vetzuren" },
  arachidonzuur: { label: "Arachidonzuur (omega-6)", unit: "mg", group: "Vetzuren" },
  alfaLinoleenzuur: { label: "Alpha-linoleenzuur (omega-3)", unit: "g", group: "Vetzuren" },
  epaDha: { label: "EPA + DHA (omega-3)", unit: "g", group: "Vetzuren" },
  calcium: { label: "Calcium", unit: "g", group: "Mineralen" },
  fosfor: { label: "Fosfor", unit: "g", group: "Mineralen" },
  kalium: { label: "Kalium", unit: "g", group: "Mineralen" },
  natrium: { label: "Natrium", unit: "g", group: "Mineralen" },
  chloride: { label: "Chloride", unit: "g", group: "Mineralen" },
  magnesium: { label: "Magnesium", unit: "g", group: "Mineralen" },
  koper: { label: "Koper", unit: "mg", group: "Mineralen" },
  jodium: { label: "Jodium", unit: "mg", group: "Mineralen" },
  ijzer: { label: "IJzer", unit: "mg", group: "Mineralen" },
  mangaan: { label: "Mangaan", unit: "mg", group: "Mineralen" },
  seleen: { label: "Seleen", unit: "µg", group: "Mineralen" },
  zink: { label: "Zink", unit: "mg", group: "Mineralen" },
  vitamineA: { label: "Vitamine A", unit: "IE", group: "Vitaminen" },
  vitamineD: { label: "Vitamine D", unit: "IE", group: "Vitaminen" },
  vitamineE: { label: "Vitamine E", unit: "IE", group: "Vitaminen" },
  vitamineB1: { label: "Vitamine B1 (thiamine)", unit: "mg", group: "Vitaminen" },
  vitamineB2: { label: "Vitamine B2 (riboflavine)", unit: "mg", group: "Vitaminen" },
  vitamineB5: { label: "Vitamine B5 (pantotheenzuur)", unit: "mg", group: "Vitaminen" },
  vitamineB6: { label: "Vitamine B6 (pyridoxine)", unit: "mg", group: "Vitaminen" },
  vitamineB12: { label: "Vitamine B12 (cobalamine)", unit: "µg", group: "Vitaminen" },
  vitamineB3: { label: "Vitamine B3 (niacine)", unit: "mg", group: "Vitaminen" },
  vitamineB9: { label: "Vitamine B9 (foliumzuur)", unit: "µg", group: "Vitaminen" },
  vitamineB7: { label: "Vitamine B7 (biotine)", unit: "µg", group: "Vitaminen" },
  choline: { label: "Choline", unit: "mg", group: "Vitaminen" },
  vitamineK: { label: "Vitamine K", unit: "µg", group: "Vitaminen" },
};

export interface FediafLimit {
  min: number | null;
  max: number | null;
  /** Afwijkend minimum voor droge voeding (alleen seleen en taurine). */
  dryMin?: number | null;
}

export type FediafTable = Partial<Record<NutrientKey, FediafLimit>>;

const n = (min: number | null, max: number | null = null, dryMin?: number | null): FediafLimit =>
  dryMin === undefined ? { min, max } : { min, max, dryMin };

const NUTRIENT_ORDER: NutrientKey[] = [
  "eiwit", "vet",
  "arginine", "histidine", "isoleucine", "leucine", "lysine", "methionine",
  "methionineCystine", "phenylalanine", "phenylalanineTyrosine", "threonine",
  "tryptophan", "valine", "taurine",
  "linolzuur", "arachidonzuur", "alfaLinoleenzuur", "epaDha",
  "calcium", "fosfor", "kalium", "natrium", "chloride", "magnesium",
  "koper", "jodium", "ijzer", "mangaan", "seleen", "zink",
  "vitamineA", "vitamineD", "vitamineE",
  "vitamineB1", "vitamineB2", "vitamineB5", "vitamineB6", "vitamineB12",
  "vitamineB3", "vitamineB9", "vitamineB7", "choline", "vitamineK",
];

export const FEDIAF_TABLES: Record<DietKey, FediafTable> = {
  HOND: {
    eiwit: n(21),
    vet: n(5.5),
    arginine: n(0.6),
    histidine: n(0.27),
    isoleucine: n(0.53),
    leucine: n(0.95),
    lysine: n(0.46),
    methionine: n(0.46),
    methionineCystine: n(0.88),
    phenylalanine: n(0.63),
    phenylalanineTyrosine: n(1.03),
    threonine: n(0.6),
    tryptophan: n(0.2),
    valine: n(0.68),
    linolzuur: n(1.53),
    arachidonzuur: n(null),
    alfaLinoleenzuur: n(null),
    epaDha: n(null),
    calcium: n(0.58, 2.5),
    fosfor: n(0.46),
    kalium: n(0.58),
    natrium: n(0.12),
    chloride: n(0.17),
    magnesium: n(0.08),
    koper: n(0.83, 2.8),
    jodium: n(0.12, 1.1),
    ijzer: n(4.17, 68.18),
    mangaan: n(0.67, 17),
    seleen: n(27, 56.8, 22),
    zink: n(8.34, 22.7),
    vitamineA: n(702, 40000),
    vitamineD: n(63.9, 227),
    vitamineE: n(4.17),
    vitamineB1: n(0.25),
    vitamineB2: n(0.69),
    vitamineB5: n(1.64),
    vitamineB6: n(0.17),
    vitamineB12: n(3.87),
    vitamineB3: n(1.89),
    vitamineB9: n(29.9),
    vitamineB7: n(null),
    choline: n(189),
    vitamineK: n(null),
  },
  HOND_PUP: {
    eiwit: n(25),
    vet: n(8.5),
    arginine: n(0.82),
    histidine: n(0.39),
    isoleucine: n(0.65),
    leucine: n(1.29),
    lysine: n(0.88, 2.8),
    methionine: n(0.35),
    methionineCystine: n(0.7),
    phenylalanine: n(0.65),
    phenylalanineTyrosine: n(1.3),
    threonine: n(0.81),
    tryptophan: n(0.23),
    valine: n(0.68),
    linolzuur: n(1.3, 6.5),
    arachidonzuur: n(30),
    alfaLinoleenzuur: n(0.08),
    epaDha: n(0.05),
    calcium: n(1, 1.6),
    fosfor: n(0.9),
    kalium: n(0.44),
    natrium: n(0.22),
    chloride: n(0.33),
    magnesium: n(0.04),
    koper: n(1.1, 2.8),
    jodium: n(0.15, 1.1),
    ijzer: n(8.8, 68.18),
    mangaan: n(0.56, 17),
    seleen: n(40, 56.8, 40),
    zink: n(10, 22.7),
    vitamineA: n(500, 40000),
    vitamineD: n(55.2, 227),
    vitamineE: n(5),
    vitamineB1: n(0.18),
    vitamineB2: n(0.42),
    vitamineB5: n(1.2),
    vitamineB6: n(0.12),
    vitamineB12: n(2.8),
    vitamineB3: n(1.36),
    vitamineB9: n(21.6),
    vitamineB7: n(null),
    choline: n(170),
    vitamineK: n(null),
  },
  KAT: {
    eiwit: n(33.3),
    vet: n(9),
    arginine: n(1.3),
    histidine: n(0.35),
    isoleucine: n(0.57),
    leucine: n(1.36),
    lysine: n(0.45),
    methionine: n(0.23),
    methionineCystine: n(0.45),
    phenylalanine: n(0.53),
    phenylalanineTyrosine: n(2.04),
    threonine: n(0.69),
    tryptophan: n(0.17),
    valine: n(0.68),
    taurine: n(0.27, null, 0.13),
    linolzuur: n(0.67),
    arachidonzuur: n(8),
    alfaLinoleenzuur: n(null),
    epaDha: n(null),
    calcium: n(0.53),
    fosfor: n(0.35),
    kalium: n(0.8),
    natrium: n(0.1),
    chloride: n(0.15),
    magnesium: n(0.05),
    koper: n(0.67, 2.8),
    jodium: n(0.17, 1.1),
    ijzer: n(10.7, 68.18),
    mangaan: n(0.67, 17),
    seleen: n(35, 56.8, 28),
    zink: n(10, 22.7),
    vitamineA: n(444, 40000),
    vitamineD: n(33.3, 227),
    vitamineE: n(5.07),
    vitamineB1: n(0.59),
    vitamineB2: n(0.42),
    vitamineB5: n(0.77),
    vitamineB6: n(0.33),
    vitamineB12: n(2.35),
    vitamineB3: n(4.21),
    vitamineB9: n(101),
    vitamineB7: n(8),
    choline: n(320),
    vitamineK: n(null),
  },
  KAT_PUP: {
    eiwit: n(28),
    vet: n(9),
    arginine: n(1.07, 3.5),
    histidine: n(0.33),
    isoleucine: n(0.54),
    leucine: n(1.28),
    lysine: n(0.85),
    methionine: n(0.44, 1.3),
    methionineCystine: n(0.88),
    phenylalanine: n(0.5),
    phenylalanineTyrosine: n(1.91),
    threonine: n(0.65),
    tryptophan: n(0.16, 1.7),
    valine: n(0.64),
    taurine: n(0.25, null, 0.1),
    linolzuur: n(0.55),
    arachidonzuur: n(20),
    alfaLinoleenzuur: n(0.02),
    epaDha: n(0.01),
    calcium: n(1),
    fosfor: n(0.84),
    kalium: n(0.6),
    natrium: n(0.16),
    chloride: n(0.24),
    magnesium: n(0.05),
    koper: n(1, 2.8),
    jodium: n(0.18, 1.1),
    ijzer: n(8, 68.18),
    mangaan: n(1, 17),
    seleen: n(30, 56.8, 30),
    zink: n(7.5, 22.7),
    vitamineA: n(900, 40000),
    vitamineD: n(28, 227),
    vitamineE: n(3.8),
    vitamineB1: n(0.55),
    vitamineB2: n(0.32),
    vitamineB5: n(0.57),
    vitamineB6: n(0.25),
    vitamineB12: n(1.8),
    vitamineB3: n(3.2),
    vitamineB9: n(75),
    vitamineB7: n(7),
    choline: n(240),
    vitamineK: n(null),
  },
};

export interface FediafNutrientStandard extends NutrientMeta {
  key: NutrientKey;
  min: number | null;
  max: number | null;
}

/** De normen voor dit dier, met de juiste seleen/taurine-variant. */
export function fediafStandards(dietKey: DietKey, dryFood: boolean): FediafNutrientStandard[] {
  const table = FEDIAF_TABLES[dietKey];
  const out: FediafNutrientStandard[] = [];
  for (const key of NUTRIENT_ORDER) {
    const limit = table[key];
    if (!limit) continue;
    out.push({
      key,
      ...NUTRIENT_META[key],
      min: dryFood && limit.dryMin !== undefined ? limit.dryMin : limit.min,
      max: limit.max,
    });
  }
  return out;
}
