/**
 * KVV-producten van animalfoodexpress.nl als bron voor de boodschappenlijst.
 *
 * De snapshot komt uit `data/afe-products.json` en wordt geschreven door
 * `scripts/catalog-scan.mjs --source=afe`. AFE verkoopt de hele KVV-lijn (hond
 * en kat, alle merken) en zet per product een analysedtabel neer; die waarden
 * gaan mee de calciumtoets in, net als bij DARF.
 */
import rawProducts from "../../data/afe-products.json";
import { createKvvSource, type KvvProduct } from "./kvv-source";

export type AfeProduct = KvvProduct;

const source = createKvvSource(rawProducts);

export const AFE_PRODUCTS: AfeProduct[] = source.products;
export const afePartFor = source.partFor;
export const afeTasteBasisFor = source.tasteBasisFor;
export const afeFishFor = source.fishFor;
export const afeMinerals = source.minerals;
