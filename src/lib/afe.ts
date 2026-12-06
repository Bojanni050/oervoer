/**
 * KVV-producten van animalfoodexpress.nl als tweede bron voor de
 * boodschappenlijst.
 *
 * De snapshot komt uit `data/afe-products.json` en wordt geschreven door
 * `scripts/catalog-scan.mjs --source=afe`. AFE verkoopt de hele KVV-lijn (hond
 * en kat, alle merken) en zet per product een analysedtabel neer; die waarden
 * gaan mee de calciumtoets in, net als bij DARF.
 *
 * Welke producten de lijst gebruikt: alleen producten die een deel van het
 * recept zijn (spier, karkas, orgaan, pens, bot, vis) en de Pure-lijn als
 * smaakbasis. Een kant-en-klare maaltijd (`part: "compleet"`) doet niet mee: de
 * wizard stelt de samenstelling zelf samen, en een complete mix zou daar zijn
 * eigen bot, orgaan en vitaminen bovenop leggen. `puppyOnly` en `kittenOnly`
 * houden de lijst bij de juiste levensfase uit de weg.
 */
import rawProducts from "../../data/afe-products.json";
import type { MineralValues } from "./minerals";

export interface AfeProduct {
  slug: string;
  url: string;
  name: string;
  brand: string;
  animal: "KAT" | "HOND" | "BEIDE";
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
  description: string;
  composition: Array<{ name: string; percent: number }>;
  analysis: Record<string, number>;
}

const PRODUCTS = rawProducts as unknown as AfeProduct[];

/** Het product geldt voor dit dier (BEIDE-producten gelden voor allebei). */
function forAnimal(product: AfeProduct, animal: "KAT" | "HOND"): boolean {
  return product.animal === animal || product.animal === "BEIDE";
}

export const AFE_PRODUCTS: AfeProduct[] = PRODUCTS.filter(
  (product) =>
    product.available &&
    product.weightG &&
    product.priceCents &&
    !product.puppyOnly &&
    !product.kittenOnly,
);

function byWeight(product: AfeProduct): number {
  return product.weightG ?? 0;
}

/**
 * Zelfde keuze als `pickPack` in darf.ts: de grootste verpakking die past,
 * anders de kleinste.
 */
function pickPack(candidates: AfeProduct[], grams: number): AfeProduct | undefined {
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
 * Een product dat precies dit deel is (pens, orgaan, spier, karkas, bot, vis),
 * bij voorkeur van dezelfde smaak. De smaak is een voorkeur, geen eis: een
 * karkas van een andere smaak is nog steeds karkas.
 */
export function afePartFor(
  part: string,
  grams: number,
  animal: "KAT" | "HOND",
  flavor?: string,
): AfeProduct | undefined {
  const candidates = AFE_PRODUCTS.filter((product) => product.part === part && forAnimal(product, animal));
  if (candidates.length === 0) return undefined;
  // Bij een los deel hoort de smaak te kloppen: "KB Mix - Orgaan" is één product
  // met één smaak. Zonder die eis zou elke orgaanregel (kip, rund, lam, eend)
  // hetzelfde pak van 1 kg voorstellen, vier keer naast elkaar.
  if (flavor) {
    const sameFlavor = candidates.filter((product) => product.flavor === flavor);
    return sameFlavor.length > 0 ? pickPack(sameFlavor, grams) : undefined;
  }
  return pickPack(candidates, grams);
}

/**
 * Pure-worst van dezelfde smaak en hetzelfde dier, als smaakbasis voor gemalen,
 * karkas en spier. Dat is één dier met bot en orgaan erdoor, net als ALRODA
 * Puur bij DARF: aanvullend voer, geen volledige maaltijd.
 */
export function afeTasteBasisFor(
  flavor: string,
  grams: number,
  animal: "KAT" | "HOND",
): AfeProduct | undefined {
  const candidates = AFE_PRODUCTS.filter(
    (product) => product.part === "heel" && product.wholeAnimal && product.flavor === flavor && forAnimal(product, animal),
  );
  return pickPack(candidates, grams);
}

/** Visproduct voor de visregel, alleen voor het dier waar AFE er een heeft. */
export function afeFishFor(animal: "KAT" | "HOND"): AfeProduct | undefined {
  const candidates = AFE_PRODUCTS.filter((product) => product.fish && forAnimal(product, animal));
  return candidates[0];
}

/**
 * De analyse van het product als mineralen, in g (en kcal) per 100 g product.
 * De scanner heeft de labels van de productpagina al naar deze sleutels
 * omgezet, dus dit is alleen nog overtypen.
 */
export function afeMinerals(product: AfeProduct): MineralValues {
  const energie = product.analysis?.energieKcalPer100g ?? null;
  return {
    calcium: product.analysis?.calcium ?? null,
    fosfor: product.analysis?.fosfor ?? null,
    energie,
    energieBron: energie === null ? undefined : "opgave",
  };
}
