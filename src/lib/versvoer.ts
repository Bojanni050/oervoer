/**
 * Alaska-producten van Versvoer.nl als tweede bron voor de boodschappenlijst.
 *
 * De snapshot komt uit `data/versvoer-products.json` en is met de hand
 * gecontroleerd op de productpagina's van versvoer.nl (25-11-2026). De Pure-lijn
 * is één dier per worst: spiervlees, bot en orgaan door elkaar, aangevuld met
 * groente. Dat is dezelfde rol als ALRODA Puur bij DARF: een smaakbasis voor de
 * delen gemalen, karkas en spier. De Pure-lijn is juridisch "aanvullend voer"
 * (geen toegevoegde vitaminen), net als ALRODA Puur; daarom `part: "heel"` en
 * niet `compleet`.
 *
 * Puppy Complete en Kitten Complete zijn wél volledige maaltijden met
 * vitaminen. Die doen, net als de Complete-lijn en de combidozen, niet mee in
 * het advies: ze zouden de berekende samenstelling vervangen in plaats van
 * aanvullen. `puppyOnly` en `kittenOnly` houden ze ook bij de juiste levensfase
 * uit de weg.
 */
import rawProducts from "../../data/versvoer-products.json";
import type { MineralValues } from "./minerals";

export interface VersvoerProduct {
  slug: string;
  url: string;
  name: string;
  brand: string;
  animal: "KAT" | "HOND";
  weightG: number | null;
  priceCents: number | null;
  available: boolean;
  flavor: string;
  part: string;
  wholeAnimal: boolean;
  fish: boolean;
  puppyOnly: boolean;
  kittenOnly: boolean;
  ingredients: string;
  composition: Array<{ name: string; percent: number }>;
  description: string;
  analysis: Record<string, string>;
}

const PRODUCTS = rawProducts as unknown as VersvoerProduct[];

export const VERSVOER_PRODUCTS: VersvoerProduct[] = PRODUCTS.filter(
  (product) =>
    product.available &&
    product.weightG &&
    product.priceCents &&
    !product.puppyOnly &&
    !product.kittenOnly,
);

function byWeight(product: VersvoerProduct): number {
  return product.weightG ?? 0;
}

/**
 * Zelfde keuze als `pickPack` in darf.ts: de grootste verpakking die past,
 * anders de kleinste. De kandidaten staan hier al in voorkeursvolgorde.
 */
function pickPack(candidates: VersvoerProduct[], grams: number): VersvoerProduct | undefined {
  if (candidates.length === 0) return undefined;
  const fitting = candidates.filter((product) => byWeight(product) <= grams);
  if (fitting.length > 0) {
    const largest = Math.max(...fitting.map(byWeight));
    return fitting.find((product) => byWeight(product) === largest);
  }
  const smallest = Math.min(...candidates.map(byWeight));
  return candidates.find((product) => byWeight(product) === smallest);
}

/**
 * Pure-worst van dezelfde smaak en hetzelfde dier, als smaakbasis voor
 * gemalen, karkas en spier. Een kat krijgt nooit een hondenworst en andersom.
 */
export function alaskaTasteBasisFor(
  flavor: string,
  grams: number,
  animal: "KAT" | "HOND",
): VersvoerProduct | undefined {
  const candidates = VERSVOER_PRODUCTS.filter(
    (product) =>
      product.part === "heel" &&
      product.wholeAnimal &&
      product.flavor === flavor &&
      product.animal === animal,
  );
  return pickPack(candidates, grams);
}

/**
 * Visproduct voor de visregel. Alleen voor het dier waar Versvoer een
 * visworst voor heeft: Pure Salmon voor de hond, Pure Fish (zalm, haring en
 * ansjovis) voor de kat.
 */
export function alaskaFishFor(animal: "KAT" | "HOND"): VersvoerProduct | undefined {
  return VERSVOER_PRODUCTS.find((product) => product.fish && product.animal === animal);
}

/** "0,5" → 0.5; een leeg of onleesbaar veld wordt `null`. */
function analysisNumber(value: string | undefined): number | null {
  if (!value) return null;
  const number = Number.parseFloat(value.replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

/**
 * De analyse van het product als mineralen, in g (en kcal) per 100 g product.
 * Versvoer publiceert calcium en fosfor als percentage en energie als kcal per
 * 100 g, dus dezelfde eenheid als `darfMinerals`.
 */
export function alaskaMinerals(product: VersvoerProduct): MineralValues {
  const energie = analysisNumber(product.analysis["Energie"]);
  return {
    calcium: analysisNumber(product.analysis["Calcium"]),
    fosfor: analysisNumber(product.analysis["Fosfor"]),
    energie,
    energieBron: energie === null ? undefined : "opgave",
  };
}
