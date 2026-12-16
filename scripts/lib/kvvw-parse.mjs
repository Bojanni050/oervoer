/**
 * Zet een productrecord van de kvvwebwinkel-crawl om naar hetzelfde
 * productformaat als de DARF- en AFE-parsers.
 *
 * De crawl bewaart ruwe tekstvelden in plaats van HTML:
 * - analysisText: van "Analyse" tot 400 tekens verder, zonder spaties tussen
 *   de onderdelen, bijvoorbeeld "Ruw eiwit 15.2%Ruw vet 15.8%Calcium 0.4%...
 *   Vocht 67.5%kCal per 100 gram: 203"
 * - compositionText: van "Samenstelling" tot 900 tekens verder, met een
 *   eerste zin over de diersoortverhouding en daarna regels als
 *   "– 70% spiervlees: kippenvlees, rundertrimmings, runderhart."
 * - price, stockText en jsonLd.
 *
 * Alles wat hier uit komt gaat de catalogus in en (voor het verse vlees) de
 * snapshot voor de boodschappenlijst.
 */
import { applyEnergy, classifyFlavor, decode, parseWeight } from "./darf-parse.mjs";

/**
 * Kleinste verpakking uit de keuzelijst van de productpagina
 * ("9 x 500 gram (1 doos) | ... | 1 x 500 gram"), want dat is het pak dat bij de
 * getoonde prijs hoort.
 */
function smallestPack(optionsText) {
  const weights = String(optionsText ?? "")
    .split("|")
    .map((option) => parseWeight(option))
    .filter((weight) => weight);
  return weights.length ? Math.min(...weights) : null;
}

/** "0.6" of "0,6" → 0.6; leeg of onzin → null. */
export function numberValue(raw) {
  if (raw === undefined || raw === null) return null;
  const match = String(raw).match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const value = Number.parseFloat(match[1].replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

const FIELDS = [
  ["eiwit", /Ruw\s*eiwit\s*([\d.,]+)/i],
  ["vet", /Ruw\s*vet\s*([\d.,]+)/i],
  ["celstof", /Ruwe?\s*celstof\s*([\d.,]+)/i],
  ["as", /Ruw\s*as\s*([\d.,]+)/i],
  ["calcium", /Calcium\s*([\d.,]+)/i],
  ["fosfor", /Fosfor\s*([\d.,]+)/i],
  ["vocht", /Vocht\s*([\d.,]+)/i],
];

/** Analyse-tekst → {eiwit, vet, celstof, as, calcium, fosfor, vocht, energieKcalPer100g}. */
export function parseAnalysisText(text) {
  const source = String(text ?? "");
  const out = {};
  for (const [key, pattern] of FIELDS) {
    const match = source.match(pattern);
    if (match) out[key] = numberValue(match[1]);
  }
  const energy = source.match(/kCal\s*per\s*100\s*gram:?\s*([\d.,]+)/i);
  if (energy) out.energieKcalPer100g = numberValue(energy[1]);
  return out;
}

const PART_WORDS = [
  ["spiervlees", "spier"],
  ["orgaanvlees", "orgaan"],
  ["bot", "bot"],
  ["pens", "pens"],
  ["maag", "pens"],
  ["karkas", "karkas"],
  ["vis", "vis"],
  ["lever", "orgaan"],
  ["hart", "orgaan"],
  ["nier", "orgaan"],
  ["long", "orgaan"],
  ["milt", "orgaan"],
];

/**
 * Samenstellings-tekst → {parts: [{part, percent}], ingredients: [woorden]}.
 * Leest de regels "– 70% spiervlees: kippenvlees, ..." en de losse orgaannamen
 * achter de dubbele punt (die dienen als zoekalias, baasjes typen "lever").
 */
export function parseCompositionText(text) {
  const source = String(text ?? "").replace(/^Samenstelling/i, "").trim();
  const parts = [];
  for (const match of source.matchAll(/(\d+(?:[.,]\d+)?)\s*%\s*([a-zà-ú]+)/gi)) {
    const percent = numberValue(match[1]);
    const word = match[2].toLowerCase();
    const found = PART_WORDS.find(([needle]) => word.startsWith(needle));
    if (!found || percent === null) continue;
    parts.push({ part: found[1], percent });
  }
  const ingredients = new Set();
  for (const match of source.matchAll(/[–-]\s*\d+(?:[.,]\d+)?\s*%[^:]*:\s*([^.]+)\./g)) {
    for (const word of match[1].split(",")) {
      const clean = word.trim().replace(/^(verse?|rauwe?|gekookte?)\s+/i, "");
      if (clean.length >= 3) ingredients.add(clean);
    }
  }
  return { parts, ingredients: [...ingredients] };
}

/** "€ 6,67" of "6.67" → 667. */
export function parseKvvwPrice(text) {
  const match = String(text ?? "").replace(/\s+/g, "").match(/(\d+)[.,](\d{2})/);
  if (!match) return null;
  return Number.parseInt(match[1], 10) * 100 + Number.parseInt(match[2], 10);
}

/** Artikelnummer uit /a-<id>/<merk>/<slug>/. */
export function slugFromUrl(url) {
  const match = String(url ?? "").match(/\/a-(\d+)\//);
  return match ? match[1] : null;
}

const COMPLETE = /\b(compleet|complete|combi|menu|maaltijd|balans|basis|mix)\b/i;

/** Zelfde indeling als bij AFE: los deel wint, Pure is heel dier, anders compleet. */
function partOf({ name, flavor }) {
  if (/\bpens|maag\b/i.test(name)) return { part: "pens", wholeAnimal: false };
  const loose = ["bot", "karkas", "spier", "orgaan", "pens", "vis", "vet"].find((part) =>
    new RegExp(`\\b${part}\\b`, "i").test(name),
  );
  if (COMPLETE.test(name) && loose !== "vis") return { part: "compleet", wholeAnimal: false };
  if (/\bPure\b/i.test(name) && !loose) return { part: "heel", wholeAnimal: true };
  if (loose) return { part: loose, wholeAnimal: false };
  if (flavor === "ZALM" || flavor === "VIS") return { part: "vis", wholeAnimal: false };
  return { part: "compleet", wholeAnimal: false };
}

/**
 * Eén crawl-record → catalogusproduct. `category` is de categorienaam uit de
 * crawl ("Vers vlees hond", "Houdbaar vlees hond", ...); houdbaar vlees is
 * gekookt/droog en geen onderdeel van de boodschappenlijst.
 */
export function productFromRecord(record) {
  const name = decode(record.name ?? "").replace(/\s+/g, " ").trim();
  const animal = record.animal === "KAT" ? "KAT" : "HOND";
  const url = record.url ?? "";
  const slug = slugFromUrl(url) ?? url;
  const brand = decode(record.brand ?? "").trim();
  const flavor = classifyFlavor(name);
  const { part, wholeAnimal } = partOf({ name, flavor });
  const analysis = parseAnalysisText(record.analysisText);
  const { parts, ingredients } = parseCompositionText(record.compositionText);

  let description = "";
  try {
    const jsonLd = JSON.parse(record.jsonLd ?? "null");
    description = decode(jsonLd?.description ?? "").trim();
  } catch {
    description = "";
  }

  const product = {
    slug,
    url,
    name,
    brand,
    animal,
    category: record.category ?? "",
    weightG: parseWeight(name) ?? smallestPack(record.optionsText),
    priceCents: parseKvvwPrice(record.price),
    available: !/niet op voorraad|uitverkocht/i.test(record.stockText ?? ""),
    flavor,
    part,
    wholeAnimal,
    fish: part === "vis",
    puppyOnly: /puppy|\bpup\b|junior/i.test(name),
    kittenOnly: /kitten/i.test(name),
    ingredients: String(record.compositionText ?? "").replace(/^Samenstelling/i, "").trim(),
    composition: parts,
    description,
    analysis,
  };
  applyEnergy(product);
  product.aliases = [
    ...new Set(
      [flavor?.toLowerCase(), ...ingredients.map((word) => word.split(/\s+/).pop().toLowerCase())].filter(
        (word) => word && word.length >= 3,
      ),
    ),
  ];
  return product;
}
