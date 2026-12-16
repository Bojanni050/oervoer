/**
 * Leest Jumbo-productpagina's (jumbo.com) voor droogvoer en zet ze om naar
 * hetzelfde productformaat als de DARF- en AFE-parsers.
 *
 * Jumbo-pagina's zijn server-rendered Vue-HTML; de voedingswaardentabel staat
 * in #nutritional-values-section. Alleen analytische bestanddelen nemen we
 * over (eiwit, vet, celstof, as, vocht, calcium, fosfor, energie). Toevoegingen
 * zoals "Vitamine D3 1400 IE/kg" zijn geen totaalgehalte en laten we bewust
 * weg: die mogen nooit als volledige nutriëntwaarde tellen.
 */
import * as cheerio from "cheerio";
import { applyEnergy, decode, parsePrice, parseWeight } from "./darf-parse.mjs";

export const JUMBO_BASE = "https://www.jumbo.com";
export const JUMBO_CATEGORIES = [
  {
    label: "droogvoer hond",
    animal: "HOND",
    url: `${JUMBO_BASE}/producten/huishouden-en-dieren/huisdieren/hond/droogvoer-hond/`,
  },
  {
    label: "droogvoer kat",
    animal: "KAT",
    url: `${JUMBO_BASE}/producten/huishouden-en-dieren/huisdieren/kat/droogvoer-kat/`,
  },
];

function numberIn(raw) {
  const match = String(raw ?? "").replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  return match ? Number.parseFloat(match[1]) : null;
}

/** Zet een voedingswaarde met eenheid om naar de opslageenheid van de catalogus. */
function normaliseAmount(raw, mode) {
  const value = numberIn(raw);
  if (value === null) return null;
  const unit = String(raw ?? "").toLowerCase();
  switch (mode) {
    case "percent":
      if (/g\s*\/\s*kg/.test(unit)) return value / 10;
      return value;
    case "mineral":
      // catalogus: g per 100 g product
      if (/%/.test(unit)) return value;
      if (/g\s*\/\s*kg/.test(unit)) return value / 10;
      if (/mg\s*\/\s*kg/.test(unit)) return value / 10000;
      return value;
    case "energy":
      // catalogus: kcal per 100 g product
      if (/kcal\s*\/\s*100\s*g/.test(unit)) return value;
      if (/kcal\s*\/\s*kg/.test(unit)) return value / 10;
      if (/kj\s*\/\s*100\s*g/.test(unit)) return value / 4.184;
      if (/kj\s*\/\s*kg/.test(unit)) return value / 41.84;
      if (/mj\s*\/\s*kg/.test(unit)) return value * 23.8846;
      return value;
    default:
      return value;
  }
}

function classifyRow(label) {
  const text = label.toLowerCase().replace(/\s+/g, " ").trim();
  if (/^(ruw\s*)?eiwit|eiwitgehalte/.test(text)) return { key: "eiwit", mode: "percent" };
  if (/^(ruw\s*)?vet|vetgehalte/.test(text)) return { key: "vet", mode: "percent" };
  if (/^(ruwe?\s*)?celstof|ruwecelstof/.test(text)) return { key: "celstof", mode: "percent" };
  if (/^(ruwe?\s*)?as\b|anorganische stof/.test(text)) return { key: "as", mode: "percent" };
  if (/^vocht|vochtgehalte/.test(text)) return { key: "vocht", mode: "percent" };
  if (/^calcium/.test(text)) return { key: "calcium", mode: "mineral" };
  if (/^fosfor/.test(text)) return { key: "fosfor", mode: "mineral" };
  if (/^(energiewaarde|energie)/.test(text)) return { key: "energieKcalPer100g", mode: "energy" };
  if (/^linolzuur/.test(text)) return { key: "linolzuur", mode: "percent" };
  return null;
}

export function parseJumboNutrition(html) {
  const $ = cheerio.load(html);
  const section = $("#nutritional-values-section");
  const analysis = {};
  section.find("tr").each((_, row) => {
    const cells = $(row)
      .find("td, th")
      .map((__, cell) => $(cell).text().replace(/\s+/g, " ").trim())
      .get()
      .filter(Boolean);
    if (cells.length < 2) return;
    const label = cells[0];
    const value = cells[1];
    const kind = classifyRow(label);
    if (!kind || analysis[kind.key] !== undefined) return;
    const amount = normaliseAmount(value, kind.mode);
    if (amount !== null) analysis[kind.key] = amount;
  });
  return analysis;
}

function slugFromUrl(url) {
  try {
    const pathname = new URL(url).pathname.replace(/\/+$/, "");
    return pathname.split("/").filter(Boolean).pop() ?? "";
  } catch {
    return "";
  }
}

function brandFromTitle(title) {
  const clean = String(title ?? "").trim();
  if (!clean) return "";
  if (/^jumbo'?s?\b/i.test(clean)) return /^jumbo's/i.test(clean) ? "Jumbo's" : "Jumbo";
  const known = [
    "Royal Canin", "Purina", "Pedigree", "Whiskas", "Sheba", "Felix", "Bonzo",
    "Frolic", "Beneful", "Perfect Fit", "Smuldier", "IAMS", "Hill's", "Eukanuba",
    "Animonda", "Vitakraft", "Cesar", "Gourmet", "Yarrah", "Almo Nature",
  ];
  const found = known.find((brand) => clean.toLowerCase().startsWith(brand.toLowerCase()));
  return found ?? clean.split(/\s+/)[0];
}

export function parseJumboProduct(html, { url, animal }) {
  const $ = cheerio.load(html);
  const slug = slugFromUrl(url);
  const title = $("h1").first().text().replace(/\s+/g, " ").trim();
  const subtitle = $('[data-testid="product-subtitle"], .subtitle').first().text().replace(/\s+/g, " ").trim();
  const priceText = $('[data-testid="product-price"]').first().text().replace(/\s+/g, " ");
  const priceCents = parsePrice(priceText);
  const description = decode($('meta[name="description"]').attr("content") ?? "").trim();
  const ingredients = $("#ingredients-section")
    .text()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^Ingrediënten\s*/i, "")
    .slice(0, 2000);

  const analysis = parseJumboNutrition(html);
  const wet = /in saus|gelei|pat[eé]|soep|filets|pouch|natvoer|vers vlees|vriesvers|diepvries/i.test(title);
  const product = {
    slug,
    url,
    name: title,
    brand: brandFromTitle(title),
    animal,
    flavor: "",
    part: wet ? "compleet" : "brok",
    wholeAnimal: false,
    weightG: parseWeight(title) ?? parseWeight(subtitle),
    priceCents,
    available: true,
    ingredients,
    description,
    composition: [],
    analysis,
  };
  return applyEnergy(product);
}

export { slugFromUrl };
