/**
 * KVV-producten van kvvwebwinkel.nl als bron voor de boodschappenlijst.
 *
 * De snapshot komt uit `data/kvvw-products.json` en wordt geschreven door
 * `scripts/catalog-scan.mjs --source=kvvw --import-chunks --complete`, nadat
 * de browser-crawl de productpagina's heeft opgehaald (de winkel zit achter
 * Cloudflare en staat 30 s tussen verzoeken toe). Alleen vers vlees komt in de
 * snapshot; houdbaar vlees is gekookt of gedroogd en hoort niet in de lijst.
 */
import rawProducts from "../../data/kvvw-products.json";
import { createKvvSource, type KvvProduct } from "./kvv-source";

export type KvvwProduct = KvvProduct;

const source = createKvvSource(rawProducts);

export const KVW_PRODUCTS: KvvwProduct[] = source.products;
export const kvvwPartFor = source.partFor;
export const kvvwTasteBasisFor = source.tasteBasisFor;
export const kvvwFishFor = source.fishFor;
export const kvvwMinerals = source.minerals;
