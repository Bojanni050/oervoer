#!/usr/bin/env node
/**
 * Haalt de nachtelijke Open Pet Food Facts-export op naar
 * `.data/opff-products.jsonl.gz`, zodat `scripts/catalog-scan.mjs --source=opff`
 * die lokaal kan inlezen. Werkt atomair: een mislukte download laat een
 * bestaande export staan en laat de wekelijkse catalogusrun dan met de oude
 * export doorgaan in plaats van de hele run af te breken.
 *
 * Gebruik:
 *   node scripts/fetch-opff.mjs
 *   node scripts/fetch-opff.mjs --quiet
 */
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const args = process.argv.slice(2);
const option = (name, fallback = null) => {
  const hit = args.find((arg) => arg.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const index = args.indexOf(`--${name}`);
  if (index >= 0 && args[index + 1] && !args[index + 1].startsWith("--")) return args[index + 1];
  return fallback;
};
const quiet = args.includes("--quiet");
const url = option("url", "https://static.openpetfoodfacts.org/data/openpetfoodfacts-products.jsonl.gz");
const file = path.resolve(option("file", path.join(process.cwd(), ".data", "opff-products.jsonl.gz")));
const tmp = `${file}.tmp-${process.pid}`;
const log = (...parts) => {
  if (!quiet) console.log(...parts);
};

fs.mkdirSync(path.dirname(file), { recursive: true });

try {
  const response = await fetch(url, {
    headers: {
      "user-agent": "OerVoer-catalogus/1.0 (+https://oer.studiovanderheide.nl)",
      "accept-encoding": "gzip",
    },
  });
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(tmp));

  const stat = fs.statSync(tmp);
  if (stat.size < 100_000) throw new Error(`bestand te klein (${stat.size} bytes)`);
  const handle = fs.openSync(tmp, "r");
  const magic = Buffer.alloc(2);
  fs.readSync(handle, magic, 0, 2, 0);
  fs.closeSync(handle);
  if (magic[0] !== 0x1f || magic[1] !== 0x8b) throw new Error("geen gzip-bestand");

  fs.renameSync(tmp, file);
  log(`opff: ${(stat.size / 1024 / 1024).toFixed(1)} MB naar ${path.relative(process.cwd(), file)}`);
} catch (error) {
  try {
    fs.rmSync(tmp, { force: true });
  } catch {
    // niets
  }
  let hasUsableExisting = false;
  try {
    hasUsableExisting = fs.existsSync(file) && fs.statSync(file).size >= 100_000;
  } catch {
    hasUsableExisting = false;
  }
  if (hasUsableExisting) {
    console.error(`opff: download mislukt (${error.message}); bestaande export blijft staan`);
    process.exit(0);
  }
  console.error(`opff: download mislukt: ${error.message}`);
  process.exit(1);
}
