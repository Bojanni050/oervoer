"use strict";
/**
 * Constanten uit de originele wizard (oervoer/globals.py).
 * De getallen zijn ongewijzigd overgenomen; ze bepalen de samenstelling
 * van een pakket en de maaltijdgrootte per dier.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PORTIES = exports.PACKAGE_LABELS = exports.PACKAGE_KINDS = exports.KARKAS_DICT = exports.KARKASSEN = exports.PORTIE_TYPEN = exports.VLEES_DEELBAAR = exports.VLEES_TYPES = exports.ORGAAN = exports.KARKAS_HARD = exports.KARKAS_MIDDEL = exports.KARKAS_ZACHT = exports.HEAD = exports.LEVER = exports.BOT = exports.KARKAS = exports.GEMALEN = exports.HARD_BOT = exports.MIDDEL_BOT = exports.ZACHT_BOT = exports.SPIER = exports.PENS = exports.VIS_GEMALEN = exports.VIS = exports.LIVER_SHARE = exports.MAX_TRIES = exports.BIG_MEAL = exports.SMALL_MEAL = exports.PREFERENCE_SHARE = exports.LIKE_FACTOR = exports.TRIES = exports.MEAL_FACTOR_FIXED = exports.MEAL_FACTOR_SMALL = exports.MEAL_FACTOR = exports.DOG_FACTOR = exports.CAT_FACTOR = void 0;
exports.factorFor = factorFor;
exports.CAT_FACTOR = 0.035; // 35 gram voeding per kg lichaamsgewicht per dag
exports.DOG_FACTOR = 0.025; // 25 gram voeding per kg lichaamsgewicht per dag
exports.MEAL_FACTOR = 4; // deelbare producten: max 4x maaltijd
exports.MEAL_FACTOR_SMALL = 0.19; // deelbare producten: min 0.19x maaltijd
exports.MEAL_FACTOR_FIXED = 1.5; // ondeelbare producten: max 1.5x maaltijd
exports.TRIES = 20; // aantal gegenereerde menu's per vleessoort
exports.LIKE_FACTOR = 4; // smaakvoorkeur weegt 4x zwaarder
/**
 * Een smaakvoorkeur mag niet het hele menu worden: maximaal dit deel van elk
 * menuonderdeel (en van de boodschappenlijst) mag uit de voorkeurssmaak komen.
 */
exports.PREFERENCE_SHARE = 0.4;
exports.SMALL_MEAL = 0.251; // kg, bovengrens kleine portie
exports.BIG_MEAL = 0.499; // kg, ondergrens grote portie
exports.MAX_TRIES = 150; // vullingspogingen voordat we opgeven
exports.LIVER_SHARE = 0.4; // max aandeel lever in de orgaangroep
exports.VIS = "VIS";
exports.VIS_GEMALEN = "GEMALEN VIS";
exports.PENS = "PENS";
exports.SPIER = "SPIERVLEES";
exports.ZACHT_BOT = "ZACHT BOT";
exports.MIDDEL_BOT = "MIDDEL BOT";
exports.HARD_BOT = "HARD BOT";
exports.GEMALEN = "COMPLEET GEMALEN";
exports.KARKAS = "COMPLEET KARKAS";
exports.BOT = "BOT";
exports.LEVER = "LEVER";
exports.HEAD = "KOP";
exports.KARKAS_ZACHT = "COMPLEET KARKAS.ZACHT BOT";
exports.KARKAS_MIDDEL = "COMPLEET KARKAS.MIDDEL BOT";
exports.KARKAS_HARD = "COMPLEET KARKAS.HARD BOT";
exports.ORGAAN = "ORGAAN";
/** Volgorde waarin de picklijst wordt gegroepeerd. */
exports.VLEES_TYPES = [
    exports.VIS,
    exports.VIS_GEMALEN,
    exports.PENS,
    "SPIERVLEES",
    exports.ZACHT_BOT,
    exports.MIDDEL_BOT,
    exports.HARD_BOT,
    exports.KARKAS,
    exports.KARKAS_ZACHT,
    exports.KARKAS_MIDDEL,
    exports.KARKAS_HARD,
    exports.ORGAAN,
    exports.GEMALEN,
];
/** Types die in porties te verdelen zijn (factoren 4 / 0.19). */
exports.VLEES_DEELBAAR = [
    exports.BOT,
    exports.ZACHT_BOT,
    exports.MIDDEL_BOT,
    exports.HARD_BOT,
    exports.GEMALEN,
    exports.VIS_GEMALEN,
    exports.ORGAAN,
    exports.PENS,
    "SPIERVLEES",
];
/** Types waarbij de portiegrootte-voorkeur van de klant geldt. */
exports.PORTIE_TYPEN = [exports.GEMALEN, exports.PENS, "SPIERVLEES"];
exports.KARKASSEN = [exports.KARKAS_HARD, exports.KARKAS_MIDDEL, exports.KARKAS_ZACHT, exports.KARKAS];
exports.KARKAS_DICT = {
    KAT: [exports.KARKAS, exports.KARKAS_ZACHT],
    HOND: exports.KARKASSEN,
};
exports.PACKAGE_KINDS = ["100", "PLUS", "COMBI", "GEMENGD"];
exports.PACKAGE_LABELS = {
    "100": "100% OerVoer",
    PLUS: "Gemalen Plus",
    COMBI: "Combinatie",
    GEMENGD: "Gemengd brok en vlees",
};
exports.PORTIES = ["beide", "kleine porties", "grote porties"];
function factorFor(ras) {
    return ras === "KAT" ? exports.CAT_FACTOR : exports.DOG_FACTOR;
}
