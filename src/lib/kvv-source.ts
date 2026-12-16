/**
 * KVV-producten als bron voor de boodschappenlijst, gedeeld door de
 * snapshots van animalfoodexpress.nl (AFE) en kvvwebwinkel.nl (KVVW).
 *
 * Beide winkels verkopen dezelfde merken en leveren dezelfde velden per
 * product: dier, gewicht, prijs, beschikbaarheid, het deel van het dier, de
 * smaak en de analyse (calcium, fosfor, kcal per 100 g). De snapshot wordt
 * geschreven door `scripts/catalog-scan.mjs`; dit is alleen de keuze eruit.
 *
 * Welke producten de lijst gebruikt: alleen producten die een deel van het
 * recept zijn (spier, karkas, orgaan, pens, bot, vis) en de Pure-lijn als
 * smaakbasis. Een kant-en-klare maaltijd (`part: "compleet"`) doet niet mee: de
 * wizard stelt de samenstelling zelf samen, en een complete mix zou daar zijn
 * eigen bot, orgaan en vitaminen bovenop leggen. `puppyOnly` en `kittenOnly`
 * houden de lijst bij de juiste levensfase uit de weg.
 */
import type { MineralValues } from "./minerals";

export interface KvvProduct {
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
  composition: Array<{ name?: string; part?: string; percent: number }>;
  analysis: Record<string, number>;
}

export interface KvvSource {
  /** Bruikbare producten: beschikbaar, met gewicht en prijs, juiste levensfase. */
  products: KvvProduct[];
  /** Een product dat precies dit deel is, bij voorkeur van dezelfde smaak. */
  partFor(part: string, grams: number, animal: "KAT" | "HOND", flavor?: string): KvvProduct | undefined;
  /** Pure-worst van dezelfde smaak als smaakbasis voor gemalen, karkas en spier. */
  tasteBasisFor(flavor: string, grams: number, animal: "KAT" | "HOND"): KvvProduct | undefined;
  /** Visproduct voor de visregel. */
  fishFor(animal: "KAT" | "HOND"): KvvProduct | undefined;
  /** De analyse als mineralen, in g (en kcal) per 100 g product. */
  minerals(product: KvvProduct): MineralValues;
}

/** Het product geldt voor dit dier (BEIDE-producten gelden voor allebei). */
function forAnimal(product: KvvProduct, animal: "KAT" | "HOND"): boolean {
  return product.animal === animal || product.animal === "BEIDE";
}

function byWeight(product: KvvProduct): number {
  return product.weightG ?? 0;
}

/**
 * Zelfde keuze als `pickPack` in darf.ts: de grootste verpakking die past,
 * anders de kleinste.
 */
function pickPack(candidates: KvvProduct[], grams: number): KvvProduct | undefined {
  if (candidates.length === 0) return undefined;
  const fitting = candidates.filter((product) => byWeight(product) <= grams);
  if (fitting.length > 0) {
    const largest = Math.max(...fitting.map(byWeight));
    return fitting.find((product) => byWeight(product) === largest);
  }
  const smallest = Math.min(...candidates.map(byWeight));
  return candidates.find((product) => byWeight(product) === smallest);
}

export function createKvvSource(raw: unknown): KvvSource {
  const products = (raw as KvvProduct[]).filter(
    (product) =>
      product.available &&
      product.weightG &&
      product.priceCents &&
      !product.puppyOnly &&
      !product.kittenOnly,
  );

  return {
    products,
    partFor(part, grams, animal, flavor) {
      const candidates = products.filter((product) => product.part === part && forAnimal(product, animal));
      if (candidates.length === 0) return undefined;
      // Bij een los deel hoort de smaak te kloppen: één product, één smaak.
      // Zonder die eis zou elke orgaanregel hetzelfde pak voorstellen.
      if (flavor) {
        const sameFlavor = candidates.filter((product) => product.flavor === flavor);
        return sameFlavor.length > 0 ? pickPack(sameFlavor, grams) : undefined;
      }
      return pickPack(candidates, grams);
    },
    tasteBasisFor(flavor, grams, animal) {
      const candidates = products.filter(
        (product) =>
          product.part === "heel" && product.wholeAnimal && product.flavor === flavor && forAnimal(product, animal),
      );
      return pickPack(candidates, grams);
    },
    fishFor(animal) {
      return products.find((product) => product.fish && forAnimal(product, animal));
    },
    minerals(product) {
      const energie = product.analysis?.energieKcalPer100g ?? null;
      return {
        calcium: product.analysis?.calcium ?? null,
        fosfor: product.analysis?.fosfor ?? null,
        energie,
        energieBron: energie === null ? undefined : "opgave",
      };
    },
  };
}
