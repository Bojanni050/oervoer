"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.voercheckTotals = voercheckTotals;
exports.voercheckSamenvatting = voercheckSamenvatting;
const minerals_1 = require("./minerals");
const fediaf_1 = require("./fediaf");
const advice_1 = require("./advice");
function sumBy(items, field) {
    return items.reduce((sum, item) => {
        const value = item[field];
        if (value === null || value === undefined)
            return sum;
        return sum + (item.grams * value) / 100;
    }, 0);
}
/** g droge stof per 100 g product, of null als die voor brok ontbreekt. */
function dryMatterShare(item) {
    const vocht = item.vocht;
    if (typeof vocht === "number" && Number.isFinite(vocht) && vocht >= 0 && vocht < 100) {
        return (100 - vocht) / 100;
    }
    // Rauw voer zonder vochtwaarde: dezelfde aanname als het advies (~30% DS).
    if (item.brok)
        return null;
    return minerals_1.DRY_MATTER_SHARE;
}
function nutrientValue(item, key) {
    if (key === "eiwit")
        return item.eiwit ?? null;
    if (key === "vet")
        return item.vet ?? null;
    if (key === "calcium")
        return item.calcium;
    if (key === "fosfor")
        return item.fosfor;
    const value = item.nutrients?.[key];
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function fediafReport(items, ras, pup, dryMatterGrams, recommendedKcal) {
    const dryFood = items.some((item) => item.brok === true);
    const standards = (0, fediaf_1.fediafStandards)((0, minerals_1.dietKeyFor)(ras, pup), dryFood);
    const rows = standards.map((standard) => {
        const values = items.map((item) => nutrientValue(item, standard.key));
        const allKnown = values.every((value) => value !== null);
        const dailyAmount = allKnown
            ? items.reduce((sum, item, index) => sum + (item.grams * values[index]) / 100, 0)
            : null;
        const dailyMin = standard.min !== null && recommendedKcal !== null && recommendedKcal > 0
            ? (standard.min * recommendedKcal) / 400
            : null;
        const value = dailyAmount !== null && dryMatterGrams !== null && dryMatterGrams > 0
            ? (dailyAmount / dryMatterGrams) * 100
            : null;
        let status = "onbekend";
        if (value !== null && dailyAmount !== null && (standard.min !== null || standard.max !== null)) {
            status = "ok";
            if (standard.min !== null &&
                (value < standard.min - 1e-6 ||
                    (dailyMin !== null && dailyAmount < dailyMin - 1e-6))) {
                status = "laag";
            }
            else if (standard.max !== null && value > standard.max + 1e-6) {
                status = "hoog";
            }
        }
        return { ...standard, value, dailyAmount, dailyMin, status };
    });
    const known = rows.filter((row) => row.status !== "onbekend").length;
    const low = rows.filter((row) => row.status === "laag").length;
    const high = rows.filter((row) => row.status === "hoog").length;
    const summary = items.length === 0
        ? "Nog niets ingevuld."
        : known === 0
            ? "Van dit rantsoen is nog geen enkel nutriënt met een FEDIAF-norm te toetsen."
            : low > 0 || high > 0
                ? `${known} van ${rows.length} nutriënten te toetsen: ${low} tekort, ${high} te veel.`
                : `${known} van ${rows.length} nutriënten te toetsen; die vallen binnen de FEDIAF-norm.`;
    return { rows, known, total: rows.length, dryFood, summary };
}
function portionReport(items, ras, weightKg) {
    const weight = typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg >= 0.5 && weightKg <= 90
        ? weightKg
        : null;
    const recommendedRawGrams = weight !== null ? Math.round((0, advice_1.dailyGramsFor)(ras, weight)) : null;
    const recommendedKcal = weight !== null ? Math.round((0, advice_1.recommendedDailyKcalFor)(ras, weight)) : null;
    const zonderEnergie = items.filter((item) => item.energie === null || item.energie === undefined).length;
    const actualKcal = items.length > 0 && zonderEnergie === 0 ? Math.round(sumBy(items, "energie")) : null;
    if (items.length === 0) {
        return {
            weightKg: weight,
            recommendedRawGrams,
            recommendedKcal,
            actualKcal: null,
            ratio: null,
            status: "onbekend",
            message: "Vul eerst in wat je dier eet.",
        };
    }
    if (weight === null) {
        return {
            weightKg: null,
            recommendedRawGrams: null,
            recommendedKcal: null,
            actualKcal,
            ratio: null,
            status: "onbekend",
            message: "Vul het gewicht van je dier in om de aangeraden portie te beoordelen.",
        };
    }
    if (actualKcal === null || recommendedKcal === null || recommendedKcal <= 0) {
        return {
            weightKg: weight,
            recommendedRawGrams,
            recommendedKcal,
            actualKcal: null,
            ratio: null,
            status: "onbekend",
            message: `Energiewaarde ontbreekt voor ${zonderEnergie} regel(s): de portie is niet te beoordelen.`,
        };
    }
    const ratio = actualKcal / recommendedKcal;
    const percent = Math.round(ratio * 100);
    const basis = `${actualKcal} kcal binnen (ca. ${percent}% van de aangeraden ${recommendedKcal} kcal per dag; ${recommendedRawGrams} g rauw)`;
    if (ratio < 0.85) {
        return {
            weightKg: weight,
            recommendedRawGrams,
            recommendedKcal,
            actualKcal,
            ratio,
            status: "weinig",
            message: `Te weinig gevoerd: ${basis}.`,
        };
    }
    if (ratio > 1.15) {
        return {
            weightKg: weight,
            recommendedRawGrams,
            recommendedKcal,
            actualKcal,
            ratio,
            status: "veel",
            message: `Te veel gevoerd: ${basis}.`,
        };
    }
    return {
        weightKg: weight,
        recommendedRawGrams,
        recommendedKcal,
        actualKcal,
        ratio,
        status: "goed",
        message: `Goed gevoerd: ${basis}.`,
    };
}
function voercheckTotals(items, ras, pup, options = {}) {
    const grams = items.reduce((sum, item) => sum + Math.max(0, item.grams), 0);
    const calcium = sumBy(items, "calcium");
    const fosfor = sumBy(items, "fosfor");
    const energie = sumBy(items, "energie");
    const eiwit = sumBy(items, "eiwit");
    const vet = sumBy(items, "vet");
    let dryMatterGrams = 0;
    for (const item of items) {
        const share = dryMatterShare(item);
        if (share === null) {
            dryMatterGrams = null;
            break;
        }
        if (dryMatterGrams !== null)
            dryMatterGrams += Math.max(0, item.grams) * share;
    }
    const report = (0, minerals_1.summariseMinerals)(items.map((item) => {
        const share = dryMatterShare(item);
        return {
            grams: item.grams,
            minerals: { calcium: item.calcium, fosfor: item.fosfor, energie: item.energie },
            drogeStof: share === null ? null : share * 100,
        };
    }), (0, minerals_1.bandFor)(ras, pup), { basis: "drogeStof" });
    const portion = portionReport(items, ras, options.weightKg);
    const fediaf = fediafReport(items, ras, pup, dryMatterGrams, portion.recommendedKcal);
    const totals = {
        grams,
        calcium,
        fosfor,
        energie,
        eiwit,
        vet,
        calciumPer100g: grams > 0 ? (calcium / grams) * 100 : 0,
        calciumPer100gDm: dryMatterGrams !== null && dryMatterGrams > 0 ? (calcium / dryMatterGrams) * 100 : null,
        dryMatterGrams,
        calciumPer1000kcal: energie > 0 ? (calcium / energie) * 1000 : null,
        caP: fosfor > 0 ? calcium / fosfor : null,
        eiwitPct: energie > 0 ? ((eiwit * 4) / energie) * 100 : null,
        vetPct: energie > 0 ? ((vet * 9) / energie) * 100 : null,
    };
    return {
        totals,
        report,
        fediaf,
        portion,
        zonderCalcium: items.filter((item) => item.calcium === null || item.calcium === undefined).length,
    };
}
/** Korte, feitelijke samenvatting onder de cijfers. */
function voercheckSamenvatting(result) {
    const { totals, report, fediaf } = result;
    if (totals.grams <= 0)
        return "Vul eerst in wat je dier eet.";
    if (result.zonderCalcium > 0) {
        return `${result.zonderCalcium} regel(s) zonder eigen analyse: die tellen niet mee in het calciumtotaal.`;
    }
    const basis = report.status === "onbekend" ? "" : ` ${fediaf.summary}`;
    return `${report.message}${basis}`;
}
