/**
 * Leest productrecords uit de Open Pet Food Facts-export (JSONL, ODbL) en zet
 * ze om naar het catalogusproductformaat.
 *
 * De export wordt nachtelijk uitgegeven als
 * https://static.openpetfoodfacts.org/data/openpetfoodfacts-products.jsonl.gz
 * en lokaal bewaard; de scanner downloadt niet zelf (grote bestanden horen
 * niet in de wekelijkse catalogusrun).
 *
 * OPFF is een vrijwilligersdatabase: lang niet elk product heeft een analyse.
 * Wat ontbreekt blijft null en telt in de voercheck als onbekend.
 */
import { applyEnergy, parseWeight } from "./darf-parse.mjs";

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function tags(record) {
  return Array.isArray(record.categories_tags) ? record.categories_tags.map(String) : [];
}

function categoryText(record) {
  return `${text(record.categories)} ${tags(record).join(" ")} ${text(record.product_name)} ${text(record.product_name_nl)}`.toLowerCase();
}

export function isDryPetFood(record) {
  if (!/dog|cat|hond|kat|pet/.test(`${tags(record).join(" ")} ${text(record.categories)}`.toLowerCase())) return false;
  const cats = tags(record).join(" ");
  const all = categoryText(record);
  if (/\b(treats?|snack|koekjes?|sticks?|kauw|chew|natvoer|wet food|pat[eé]|pouch|sachet|soup|saus|gelei|vers vlees|verse|vriesvers|bevroren|raw|morsels?|dental|trainers?|salami)\b/.test(all)) return false;
  if (/dry-pet-food|dry-dog-food|dry-cat-food/.test(cats)) return true;
  return /\b(droogvoer|droogvoeding|brok|brokken|kibble|dry food|droog)\b/.test(all);
}

export function animalFor(record) {
  const all = categoryText(record);
  const dog = /dog|hond/.test(all);
  const cat = /cat\b|kat\b|katten/.test(all);
  if (dog && cat) return "BEIDE";
  if (cat) return "KAT";
  if (dog) return "HOND";
  return "BEIDE";
}

export function isDutch(record) {
  const countries = `${(Array.isArray(record.countries_tags) ? record.countries_tags.join(" ") : "")} ${text(record.countries)} ${text(record.countries_nl)}`.toLowerCase();
  if (/netherlands|nederland|\ben:nl\b/.test(countries)) return true;
  return text(record.lang).toLowerCase().startsWith("nl") && /nederland|netherlands/.test(countries);
}

function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function round(value, digits = 4) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Nutriënten uit OPFF (per 100 g) naar de catalogussleutels. */
export function analysisForOpff(record) {
  const n = record.nutriments ?? {};
  const analysis = {};
  const set = (key, value) => {
    if (typeof value === "number" && Number.isFinite(value)) analysis[key] = value;
  };
  set("eiwit", num(n.proteins_100g));
  set("vet", num(n.fat_100g));
  set("celstof", num(n.fiber_100g));
  set("as", num(n.ash_100g));
  set("vocht", num(n.moisture_100g ?? n.water_100g));
  set("calcium", num(n.calcium_100g));
  set("fosfor", num(n.phosphorus_100g));
  const kcal = num(n["energy-kcal_100g"]);
  if (kcal !== null) set("energieKcalPer100g", kcal);
  else {
    const kj = num(n.energy_100g);
    if (kj !== null) set("energieKcalPer100g", round(kj / 4.184, 2));
  }
  const linolzuur = num(n["linoleic-acid_100g"]);
  if (linolzuur !== null) set("linolzuur", linolzuur);
  const arachidonzuur = num(n["arachidonic-acid_100g"]);
  if (arachidonzuur !== null) set("arachidonzuur", arachidonzuur);
  const ala = num(n["alpha-linolenic-acid_100g"]);
  if (ala !== null) set("alfaLinoleenzuur", ala);
  const epa = num(n["eicosapentaenoic-acid_100g"]);
  const dha = num(n["docosahexaenoic-acid_100g"]);
  if (epa !== null || dha !== null) set("epaDha", (epa ?? 0) + (dha ?? 0));
  return analysis;
}

export function productFromOpff(record) {
  const code = text(record.code) || text(record._id);
  const name =
    text(record.product_name_nl) ||
    text(record.product_name) ||
    text(record.product_name_en) ||
    text(record.generic_name_nl) ||
    text(record.generic_name) ||
    `Open Pet Food Facts ${code}`;
  const brand = text(record.brands).split(",")[0].trim();
  const quantity = text(record.quantity);
  const weight =
    parseWeight(quantity) ??
    (typeof record.product_quantity === "number"
      ? Math.round(record.product_quantity * (record.product_quantity_unit === "kg" ? 1000 : 1))
      : null);
  const ingredients =
    text(record.ingredients_text_nl) || text(record.ingredients_text) || text(record.ingredients_text_en);
  const description =
    text(record.generic_name_nl) || text(record.generic_name) || text(record.quantity) || "";
  const product = {
    slug: `opff-${code}`,
    url: `https://world.openpetfoodfacts.org/product/${code}`,
    name,
    brand,
    animal: animalFor(record),
    flavor: "",
    part: "brok",
    wholeAnimal: false,
    weightG: weight,
    priceCents: null,
    available: true,
    ingredients: ingredients.slice(0, 2000),
    description: description.slice(0, 500),
    composition: [],
    analysis: analysisForOpff(record),
  };
  return applyEnergy(product);
}

export function shouldImportOpff(record) {
  if (!record || !record.code) return false;
  const textAll = `${text(record.product_name)} ${text(record.product_name_nl)} ${text(record.brands)}`;
  // OPFF bevat ook spamrecords met een telefoonnummer of occulttekst.
  if (/\+?\d{10,}|secret society|secret occult|money ritual|occult|money rituals|join.*ritual/i.test(textAll)) {
    return false;
  }
  return isDryPetFood(record) && isDutch(record);
}
