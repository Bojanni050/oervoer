/**
 * Leest de productpagina's van animalfoodexpress.nl (AFE) en zet ze om naar
 * hetzelfde productformaat als de DARF-parser, zodat de catalogus-scanner één
 * schrijfpad houdt.
 *
 * Waarom deze bron: AFE verkoopt de hele KVV-lijn (hond en kat, alle merken) en
 * zet per product een analysedtabel neer met vocht, eiwit, vet, celstof, as,
 * calcium, fosfor en energie, plus de samenstelling als tekst, het merk, het
 * artikelnummer, de prijs en de voorraad. De artikelnummers zijn stabiel en
 * dienen hier als `external_id`; de slug is de URL.
 *
 * Wat AFE niet geeft: een uitsplitsing van de samenstelling in percentages per
 * orgaan (het is één zin), dus `composition` blijft leeg en de tekst gaat naar
 * `ingredients`.
 */
import * as cheerio from "cheerio";
import {
  applyEnergy,
  classifyFlavor,
  decode,
  loosePartOf,
  normaliseAnalysis,
  parseWeight,
  textOf,
} from "./darf-parse.mjs";

export const AFE_BASE = "https://www.animalfoodexpress.nl";

/** De categorieën die de scanner langsloopt, met het dier dat erbij hoort. */
export const AFE_CATEGORIES = [
  { path: "/kvv/hond", animal: "HOND" },
  { path: "/kvv/kat", animal: "KAT" },
];

/** "4,84" → 484. AFE zet geen euroteken bij de prijs. */
export function parseAfePrice(text) {
  const match = String(text ?? "").replace(/\s+/g, "").match(/(\d+),(\d{2})/);
  if (!match) return null;
  return Number.parseInt(match[1], 10) * 100 + Number.parseInt(match[2], 10);
}

function availableFrom(text) {
  return !/niet op voorraad|uitverkocht|tijdelijk niet/i.test(text);
}

/** Eén categoriepagina: de productkaarten en of er een volgende pagina is. */
export function parseListing(html) {
  const $ = cheerio.load(html);
  const items = [];
  $(".product__item").each((_, element) => {
    const card = $(element);
    const link = card.find('a[href*="/"]').first();
    const url = link.attr("href") ?? "";
    const name = textOf(card.find("h2").first()) || decode(link.attr("title") ?? "");
    if (!url || !name) return;
    const stock = textOf(card.find(".stock").first());
    items.push({
      url,
      name,
      priceCents: parseAfePrice(textOf(card.find(".price").first())),
      available: stock ? availableFrom(stock) : true,
    });
  });
  const next = $("a.next").filter((_, element) => /volgende/i.test(textOf($(element)))).first();
  const nextUrl = next.attr("href") ?? null;
  return { items, hasNext: Boolean(nextUrl), nextUrl };
}

/** De analysedtabel: labels staan in de eerste cel, waarden in de tweede. */
function readTable($) {
  const table = {};
  $("table tr").each((_, row) => {
    const cells = $(row).find("td");
    if (cells.length < 2) return;
    const label = textOf(cells.eq(0));
    const value = textOf(cells.eq(1));
    if (label && value && table[label] === undefined) table[label] = value;
  });
  return table;
}

/** Energie uit "143" of uit "1,7 MJ / 406 kcal"; kcal is wat we willen. */
function energyValue(raw) {
  const text = String(raw ?? "");
  const kcal = text.match(/(\d+(?:[.,]\d+)?)\s*kcal/i);
  const value = kcal ? kcal[1] : text.match(/(\d+(?:[.,]\d+)?)/)?.[1];
  if (!value) return null;
  const number = Number.parseFloat(value.replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

/**
 * Deel van het dier. KVV is per definitie een kant-en-klare mix; alleen de
 * "Pure"-lijn is één dier met bot en orgaan erdoor (aanvullend voer), en dat is
 * dezelfde rol die ALRODA Puur bij DARF heeft. Een naam met "Compleet",
 * "Complete", "Combi" of "Menu" is altijd een kant-en-klare maaltijd, ook als er
 * "pens" in de naam staat. "Mix" staat er bewust niet bij: "KB Mix - Vis" is een
 * mix van visdelen en hoort dus bij de vis, geen complete maaltijd.
 */
const COMPLETE = /\b(compleet|complete|combi|menu|maaltijd|balans|basis)\b/i;

function partOf({ name, flavor }) {
  if (COMPLETE.test(name)) return { part: "compleet", wholeAnimal: false };
  // Pens eerst: "DARF Pens/Haring/Eend" is een pensproduct met vis erdoor, geen
  // visproduct. De gedeelde parser kijkt naar vis vóór pens en pakt dan het
  // verkeerde deel.
  if (/\bpens|maag\b/i.test(name)) return { part: "pens", wholeAnimal: false };
  const loose = loosePartOf(name);
  if (/\bPure\b/i.test(name) && !loose) return { part: "heel", wholeAnimal: true };
  if (loose) return { part: loose, wholeAnimal: false };
  if (flavor === "ZALM" || flavor === "VIS") return { part: "vis", wholeAnimal: false };
  return { part: "compleet", wholeAnimal: false };
}

const PUPPY = /puppy|\bpup\b|junior/i;
const KITTEN = /kitten/i;

/**
 * Volledig catalogusproduct uit één productpagina. `listing` bevat wat de
 * categoriepagina al wist (prijs, voorraad), zodat een mislukte velduitlezing op
 * de detailpagina geen leeg product oplevert.
 */
export function parseAfeProduct(html, { url, animal, listing = {} }) {
  const $ = cheerio.load(html);
  const table = readTable($);

  const title = textOf($("h1").last()) || decode($('meta[property="og:title"]').attr("content") ?? "");
  const name = (listing.name || title).replace(/\s+/g, " ").trim();
  const description = decode($('meta[name="description"]').attr("content") ?? "").trim();

  const priceText = textOf($(".prices .price").first());
  const priceCents = parseAfePrice(priceText) ?? listing.priceCents ?? null;

  const stockText = textOf($(".stock").first());
  const available = stockText ? availableFrom(stockText) : (listing.available ?? true);

  const brand = decode(table["Merk"] ?? "").trim();
  const articleNumber = (table["Artikelnummer"] ?? "").replace(/\D+/g, "");
  const slug = articleNumber || String(url).split("/").filter(Boolean).pop() || name;

  // AFE zet "Vet %" en "As %" in de tabel; de gedeelde aliassen kennen alleen
  // "vet" en "as", dus de eenheid gaat er eerst af.
  const raw = {};
  for (const [label, value] of Object.entries(table)) {
    if (!/%|kcal|kj|energie/i.test(label)) continue;
    raw[label.replace(/\s*%$/, "").trim()] = value;
  }
  const analysis = normaliseAnalysis(raw);
  const energie = energyValue(table["Energie, kcal per 100g"] ?? table["Energie"] ?? "");
  if (energie !== null) analysis.energieKcalPer100g = energie;

  // "KB Complete - Regular" noemt de smaken niet in de naam; de samenstelling
  // doet dat wel, en anders blijft het een mix zonder smaaklabel.
  const flavor = classifyFlavor(name) || classifyFlavor(table["Samenstelling"] ?? "");
  const { part, wholeAnimal } = partOf({ name, flavor });

  const product = {
    slug,
    url,
    name,
    brand,
    animal,
    weightG: parseWeight(name) ?? parseWeight(table["Gewicht"] ?? ""),
    priceCents,
    available,
    flavor,
    part,
    wholeAnimal,
    fish: part === "vis",
    puppyOnly: PUPPY.test(name),
    kittenOnly: KITTEN.test(name),
    ingredients: decode(table["Samenstelling"] ?? "").trim(),
    composition: [],
    description,
    analysis,
  };
  applyEnergy(product);
  return product;
}
