"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PART_MINERALS = exports.FALLBACK_MINERALS = exports.MINERAL_BANDS = exports.DRY_MATTER_SHARE = void 0;
exports.dietKeyFor = dietKeyFor;
exports.bandFor = bandFor;
exports.calciumRangePer100g = calciumRangePer100g;
exports.fallbackMinerals = fallbackMinerals;
exports.partMinerals = partMinerals;
exports.productMinerals = productMinerals;
exports.formatMineral = formatMineral;
exports.mineralStatusLabel = mineralStatusLabel;
exports.summariseMinerals = summariseMinerals;
/** Rauw voer is ongeveer 70% vocht; FEDIAF-normen staan per 100 g droge stof. */
exports.DRY_MATTER_SHARE = 0.3;
exports.MINERAL_BANDS = {
    HOND: {
        key: "HOND",
        label: "volwassen hond",
        calciumMinDm: 0.58,
        calciumMaxDm: 2.5,
        calciumMinPer1000Kcal: 1.45,
        calciumMaxPer1000Kcal: 6.25,
        caPMin: 1,
        caPMax: 2,
        source: "FEDIAF 2025, tabel III-3 (hond)",
    },
    HOND_PUP: {
        key: "HOND_PUP",
        label: "pup (vroege groei, < 14 weken)",
        calciumMinDm: 1,
        calciumMaxDm: 1.6,
        calciumMinPer1000Kcal: 2.5,
        calciumMaxPer1000Kcal: 4,
        caPMin: 1,
        caPMax: 1.8,
        source: "FEDIAF 2025, tabel III-3 (vroege groei)",
    },
    KAT: {
        key: "KAT",
        label: "volwassen kat",
        calciumMinDm: 0.53,
        calciumMaxDm: null,
        calciumMinPer1000Kcal: 1.33,
        calciumMaxPer1000Kcal: null,
        caPMin: 1,
        caPMax: 2,
        source: "FEDIAF 2025, tabel III-4 (kat)",
    },
    KAT_PUP: {
        key: "KAT_PUP",
        label: "kitten",
        calciumMinDm: 1,
        calciumMaxDm: null,
        calciumMinPer1000Kcal: 2.5,
        calciumMaxPer1000Kcal: null,
        caPMin: 1,
        caPMax: 1.8,
        source: "FEDIAF 2025, tabel III-4 (groei)",
    },
};
function dietKeyFor(ras, pup) {
    if (ras === "KAT")
        return pup ? "KAT_PUP" : "KAT";
    return pup ? "HOND_PUP" : "HOND";
}
function bandFor(ras, pup) {
    return exports.MINERAL_BANDS[dietKeyFor(ras, pup)];
}
/** De band omgerekend naar g calcium per 100 g voer. */
function calciumRangePer100g(band) {
    return {
        min: band.calciumMinDm * exports.DRY_MATTER_SHARE,
        max: band.calciumMaxDm === null ? null : band.calciumMaxDm * exports.DRY_MATTER_SHARE,
    };
}
/**
 * Terugvalwaarden per vleestype, in g per 100 g product. Het zijn de
 * gemiddelden van de DARF-analyses van de producten in dat deel (gemeten
 * uitersten tussen haakjes), zodat een eigen SKU zonder eigen analyse toch
 * meeweegt in plaats van als nul te tellen. Vul de eigen analyse in
 * `data/product-nutrition.csv` in om ze per product te vervangen.
 */
exports.FALLBACK_MINERALS = {
    VIS: { calcium: 0.6, fosfor: 0.5, energie: 176 }, // 0,22 (filet) – 1,06 (kop)
    "GEMALEN VIS": { calcium: 0.6, fosfor: 0.5, energie: 176 },
    PENS: { calcium: 0.11, fosfor: 0.1, energie: 155 }, // 0,068 – 0,14
    SPIERVLEES: { calcium: 0.02, fosfor: 0.19, energie: 167 }, // spier zonder bot
    ORGAAN: { calcium: 0.13, fosfor: 0.15, energie: 140 }, // 0,01 (lever) – 0,34 (hart/maag)
    "ZACHT BOT": { calcium: 0.45, fosfor: 0.19, energie: 207 }, // gevogeltekarkas/nek, 0,39 – 0,49
    "MIDDEL BOT": { calcium: 0.85, fosfor: 0.45, energie: 180 }, // konijn, kwartel, gans: 0,49 – 1,30
    "HARD BOT": { calcium: 0.25, fosfor: 0.15, energie: 190 }, // lam/rund/geit: 0,13 – 0,35
    "COMPLEET KARKAS": { calcium: 0.84, fosfor: 0.4, energie: 168 },
    "COMPLEET KARKAS.ZACHT BOT": { calcium: 0.85, fosfor: 0.45, energie: 180 },
    "COMPLEET KARKAS.MIDDEL BOT": { calcium: 0.85, fosfor: 0.45, energie: 180 },
    "COMPLEET KARKAS.HARD BOT": { calcium: 0.5, fosfor: 0.25, energie: 190 },
    "COMPLEET GEMALEN": { calcium: 0.79, fosfor: 0.55, energie: 185 }, // heel dier met bot: 0,32 – 1,41
};
function normalizeType(typeVlees) {
    return typeVlees.trim().replace(/\s+/g, " ").toUpperCase();
}
function fallbackMinerals(typeVlees) {
    return exports.FALLBACK_MINERALS[normalizeType(typeVlees)] ?? null;
}
/**
 * Terugvalwaarden per samenstellingsdeel van het advies. Dezelfde herkomst als
 * hierboven, maar gegroepeerd zoals `compositionFor()` de delen kent.
 */
exports.PART_MINERALS = {
    vis: { calcium: 0.6, fosfor: 0.5, energie: 176 },
    pens: { calcium: 0.11, fosfor: 0.1, energie: 155 },
    karkas: { calcium: 0.84, fosfor: 0.4, energie: 168 },
    orgaan: { calcium: 0.13, fosfor: 0.15, energie: 140 },
    spier: { calcium: 0.02, fosfor: 0.19, energie: 167 },
    bot: { calcium: 0.27, fosfor: 0.16, energie: 207 }, // gemiddelde van de losse botproducten
    gemalen: { calcium: 0.79, fosfor: 0.55, energie: 185 },
};
function partMinerals(partKey) {
    return exports.PART_MINERALS[partKey] ?? { calcium: null, fosfor: null };
}
/**
 * Calcium en fosfor van een product: de eigen analyse als die er is, anders de
 * terugvalwaarde van het vleestype. Zo valt een menu nooit stil op nul terug.
 */
function productMinerals(product) {
    const fallback = fallbackMinerals(product.typeVlees);
    return {
        calcium: product.calcium ?? fallback?.calcium ?? null,
        fosfor: product.fosfor ?? fallback?.fosfor ?? null,
        energie: product.energie ?? fallback?.energie ?? null,
        energieBron: "opgave",
    };
}
function round(value, digits = 3) {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
}
function formatMineral(value, digits = 2) {
    return value.toLocaleString("nl-NL", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    });
}
/** Korte aanduiding van de uitkomst, voor de compacte panelen. */
function mineralStatusLabel(status) {
    switch (status) {
        case "laag":
            return "Onder de norm";
        case "hoog":
            return "Boven de norm";
        case "onbekend":
            return "Deels onbekend";
        case "leeg":
            return "Geen rantsoen";
        default:
            return "Binnen de norm";
    }
}
/**
 * Telt calcium en fosfor op over een set regels (picklijstregels, delen van het
 * advies of boodschappenlijstregels) en toetst het resultaat aan de band.
 */
function summariseMinerals(items, band, options = {}) {
    const basisMode = options.basis ?? "voer";
    let grams = 0;
    let basisGrams = 0;
    let unknownBasisGrams = 0;
    let unknownGrams = 0;
    let calciumG = 0;
    let fosforG = 0;
    let fosforKnownGrams = 0;
    let energieKcal = 0;
    let energieKnownGrams = 0;
    let energieEstimated = false;
    for (const item of items) {
        const itemGrams = Math.max(0, item.grams);
        grams += itemGrams;
        let itemBasisGrams = itemGrams;
        if (basisMode === "drogeStof") {
            if (typeof item.drogeStof === "number" && Number.isFinite(item.drogeStof) && item.drogeStof >= 0 && item.drogeStof <= 100) {
                itemBasisGrams = (itemGrams * item.drogeStof) / 100;
            }
            else {
                itemBasisGrams = 0;
                unknownBasisGrams += itemGrams;
            }
        }
        basisGrams += itemBasisGrams;
        if (item.minerals.calcium === null)
            unknownGrams += itemBasisGrams || (basisMode === "voer" ? itemGrams : 0);
        else
            calciumG += (itemGrams * item.minerals.calcium) / 100;
        if (item.minerals.fosfor === null) {
            // geen fosfor bekend: verhouding niet zinvol over de hele set
        }
        else {
            fosforG += (itemGrams * item.minerals.fosfor) / 100;
            fosforKnownGrams += itemBasisGrams;
        }
        if (item.minerals.energie !== undefined && item.minerals.energie !== null) {
            energieKcal += (itemGrams * item.minerals.energie) / 100;
            energieKnownGrams += itemBasisGrams;
            if (item.minerals.energieBron === "schatting")
                energieEstimated = true;
        }
    }
    const calciumPer100g = basisGrams > 0 ? (calciumG / basisGrams) * 100 : 0;
    const completeEnergie = basisGrams > 0 && unknownBasisGrams === 0 && energieKnownGrams === basisGrams;
    const calciumPer1000Kcal = completeEnergie && energieKcal > 0 ? (calciumG / energieKcal) * 1000 : null;
    const energiePer100g = completeEnergie && energieKcal > 0 && grams > 0 ? (energieKcal / grams) * 100 : null;
    const energieBron = !completeEnergie
        ? null
        : energieEstimated
            ? "schatting"
            : "opgave";
    const completeFosfor = basisGrams > 0 && unknownBasisGrams === 0 && fosforKnownGrams === basisGrams && fosforG > 0;
    const caP = completeFosfor ? calciumG / fosforG : null;
    const range = basisMode === "drogeStof"
        ? { min: band.calciumMinDm, max: band.calciumMaxDm }
        : calciumRangePer100g(band);
    let status = "ok";
    if (grams <= 0)
        status = "leeg";
    else if (unknownBasisGrams > 0 || unknownGrams > basisGrams * 0.1)
        status = "onbekend";
    else if (calciumPer100g < range.min)
        status = "laag";
    else if (range.max !== null && calciumPer100g > range.max)
        status = "hoog";
    const rangeText = range.max === null
        ? `${formatMineral(range.min)} g of hoger`
        : `${formatMineral(range.min)} – ${formatMineral(range.max)} g`;
    const eenheid = basisMode === "drogeStof" ? "g droge stof" : "g voer";
    const omschrijving = `${formatMineral(calciumPer100g)} g calcium per 100 ${eenheid} (${band.label}: ${rangeText}, ${band.source})`;
    let message;
    if (status === "leeg") {
        message = "Geen gewicht om te rekenen.";
    }
    else if (status === "onbekend") {
        if (unknownBasisGrams > 0) {
            message = `Droge stof onbekend voor ${Math.round(unknownBasisGrams)} van ${Math.round(grams)} g; calcium niet te toetsen.`;
        }
        else {
            message = `Calcium onbekend voor ${Math.round(unknownGrams)} van ${Math.round(basisGrams)} g droge stof; ${omschrijving}.`;
        }
    }
    else if (status === "laag") {
        message = `Onder de norm: ${omschrijving}. Meer calciumrijke botten (kipnek, kippenvleugel) of los calcium toevoegen.`;
    }
    else if (status === "hoog") {
        message = `Boven de norm: ${omschrijving}. Minder bot of calciumarmere botten (lamsbot, rundbot) gebruiken.`;
    }
    else {
        message = `Binnen de norm: ${omschrijving}.`;
    }
    if ((status === "ok" || status === "laag" || status === "hoog") && band.caPMin > 0 && caP !== null) {
        if (caP < band.caPMin)
            message += " Let op de calcium/fosfor-verhouding: die is aan de lage kant.";
        else if (band.caPMax !== null && caP > band.caPMax) {
            message += " Let op de calcium/fosfor-verhouding: die is aan de hoge kant.";
        }
    }
    return {
        grams: round(grams, 1),
        unknownGrams: round(unknownGrams, 1),
        calciumG: round(calciumG, 2),
        fosforG: round(fosforG, 2),
        calciumPer100g: round(calciumPer100g, 3),
        calciumPer1000Kcal: calciumPer1000Kcal === null ? null : round(calciumPer1000Kcal, 2),
        energiePer100g: energiePer100g === null ? null : round(energiePer100g, 1),
        energieBron,
        caP: caP === null ? null : round(caP, 2),
        status,
        message,
    };
}
