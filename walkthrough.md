# Walkthrough

## 2026-11-28 (Voorraadbeheer, seed en picklijst eruit)

- Findings: de eigen productcatalogus kwam mee met de fork (`test/products.csv`, 346 SKU's) en was
  de enige bron van de `products`-tabel. Daar leunden de voorraadpagina, twee voorraadacties en de
  hele picklist-generator op; het publieke advies leunde er niet op.
- Conclusions: op verzoek verwijderd — het is demo-data van de oorspronkelijke repo en de
  productdata komt nu uit de catalogus. Wat blijft: orders (als orderregistratie), adviezen,
  accounts, het dagboek en de catalogus. De tabellen `products` en `picklists` blijven in
  bestaande databases staan (leeg, ongebruikt); droppen kan later als de data zeker weg mag.
- Actions:
  - weg: `src/lib/picklist.ts`, `src/app/(beheer)/beheer/voorraad/`, de CSV-export per order,
    `test/products.csv`, `data/product-nutrition.csv`, de acties `generateAction`,
    `discardPicklistAction`, `setQtyAction` en `adjustQtyAction`, en de types `Product`,
    `ProductRow`, `PicklistItem`, `PicklistWarning`, `PicklistRecord`.
  - `db.ts` — product- en picklistqueries, de seeding en de bijbehorende tabellen uit het schema;
    `deleteOrder` boekt geen voorraad meer terug; `dashboardStats()` telt nu orders, adviezen en
    catalogusproducten.
  - dashboard — kaarten "Open orders", "Afgerond vandaag", "Adviezen" en "Catalogus", plus een
    cataloguskaart met dekking per bron en de laatste scan in plaats van "bijna op".
  - orderdetail — opnieuw opgebouwd als orderregistratie (dier, gewicht, pakket, dieet, notities)
    met printen, afronden en verwijderen; de navigatie heeft geen "Voorraad" meer.
- Gecontroleerd: `tsc --noEmit` en `next build` slagen; via een draaiende build met beheerderssessie
  geven `/`, `/?tab=voercheck`, `/beheer`, `/beheer/orders` en `/beheer/orders/1` 200,
  `/beheer/voorraad` 404, en het dashboard toont de nieuwe kaarten zonder resten van voorraad.

## 2026-11-28 (Voercheck en dieetdagboek)

- Findings: een baasje dat wil weten wat het dier binnenkrijgt had geen plek om dat in te voeren;
  de app rekende alleen vóóruit. De catalogus bevatte daarvoor ook de verkeerde producten: 246
  rauwvoerproducten van leveranciers, en niets van de slager of supermarkt — precies wat de meeste
  mensen voeren.
- Conclusions: de check moet op dezelfde rekenkern draaien als het advies (anders krijg je twee
  waarheden over calcium), per dier en per dag bewaard worden, en de invoer moet zoveel mogelijk
  voorgevuld zijn. Drie verzonnen testrantsoenen laten meteen zien waarom dit nuttig is: kip met bot
  komt op 0,18 g calcium per 100 g (net binnen de norm), een supermarktmix zonder bot op 0,02
  (ver onder de norm) en een complete KVV op 0,87 (bóven de norm).
- Actions:
  - `scripts/maak-ingredienten.py` + `data/ingredient-nutrition.csv` — 40 generieke ingrediënten uit
    USDA SR Legacy, met de gekozen USDA-regel per ingrediënt en de waarden in g per 100 g.
  - `scripts/catalog-scan.mjs` — `--source=usda` leest die CSV in de catalogus (zelfde
    wijzigingenlog en aliassen als de webscanner).
  - `src/lib/voercheck.ts` — totalen, Ca:P, eiwit/vet-aandeel en het oordeel via `summariseMinerals`.
  - `db.ts` + `types.ts` — `diet_items` (per dier, per dag, met de waarden van dat moment) en
    `diet_reports` (deelbare momentopname).
  - `src/app/voercheck-actions.ts` — bewaren in het dagboek, deel-link maken, regel verwijderen.
  - `src/components/voercheck-panel.tsx` + tab op de homepage + `/voercheck/r/[token]`.
- Gecontroleerd: drie rantsoenen doorgerekend (0,18 / 0,02 / 0,87 g per 100 g, met de juiste
  oordelen en Ca:P-opmerkingen), dagboek aggregatie per dag (700 g over twee regels → 1,575 g
  calcium), deel-link opgeslagen en opgevraagd, en via een draaiende build de pagina's opgevraagd:
  `/?tab=voercheck` (200, paneel + disclaimers) en `/voercheck/r/testtoken123` (200, regels en
  totalen). `tsc --noEmit` en `next build` slagen.

## 2026-11-26 (Productcatalogus en scanner)

- Findings: de DARF-sitemap noemt **340 productpagina's**, terwijl de import via vijftien
  categoriepagina's maar 130 producten ophaalde; de rest (ALRODA Bio, MEAT4DOGS, PETT,
  Felichef, snacks) kwam nooit in de app. `robots.txt` van darf.nl staat alles toe.
  De sitemap bevat ook verouderde slugs (2 van de eerste 50 geven 404) en korte slugs die
  met een 301 doorverwijzen naar de volledige productpagina (`alroda-geit` →
  `alroda-puur-bio-geit`) — zonder afhandeling levert dat dubbele producten op.
- Conclusions: een catalogus met historie in plaats van een snapshot-bestand. Dezelfde
  scanner kan later NEVO/USDA als dataset inlezen; die bronnen staan al in `catalog_sources`.
  Wijzigingen in calcium/fosfor/energie worden automatisch overgenomen tot 10% afwijking en
  daarboven ter goedkeuring gezet (`--list-pending`, `--approve`, `--reject`).
- Actions:
  - `db/catalog.sql` — catalogusschema, gedeeld door app en scanner (één bron van waarheid;
    de scanner is een los Node-proces en kan de TypeScript niet importeren).
  - `scripts/lib/darf-parse.mjs` — DARF-pagina's lezen met **cheerio** in plaats van regex,
    plus de afleidingen (deel, heel dier, merk, gewicht, energieraming).
  - `scripts/catalog-scan.mjs` — sitemap-ontdekking, robots-controle, 1,5 s tussen verzoeken,
    retries, hash-diff per product, veldwijzigingen in `catalog_changes`, runs in
    `catalog_runs`, aliassen voor het zoekveld, en `--import-snapshot` voor de bestaande 130.
  - `src/lib/catalog.ts` + `GET /api/catalog/search?q=` — zoeken op naam, merk en alias.
  - `src/lib/db.ts` — `ensureCatalogSchema()` bij het openen van de database en `database()`
    als toegang voor modules die zelf geen verbinding openen.
- Gecontroleerd: parser herschreven en vergeleken met de bestaande snapshot op twaalf
  producten over alle merken en delen — 9 identiek, 3 verklaarbaar beter (volledige
  ingrediëntentekst waar de oude regex bij de eerste `</div>` afkapte; twee gewichten die
  alleen op de categoriekaart staan en niet op de detailpagina). Snapshot-import: 130
  producten, tweede run 130× "gelijk" (idempotent). Proefrun van 5 pagina's: 3 nieuwe
  ALRODA Bio-producten, 2 verouderde sitemap-slugs netjes als "niet gevonden". Wijzigingen
  getest: 42% afwijking → blijft staan als `wacht` en verschijnt in `--list-pending`;
  goedkeuren schrijft de waarde én houdt `analysis_json` gelijk; 4,3% afwijking wordt
  automatisch overgenomen.
## 2026-11-26 (Smaakvoorkeur vult aan, vervangt niet)

- Findings: in `shoppingListFor()` stond `const meatChoices = preferred.length > 0 ? preferred :
  defaultMeatChoices(...)`. Eén aangevinkte smaak verving dus de standaardmix: een advies met
  "kip" leverde 6 regels in plaats van 18, met karkas, orgaan, spier én bot allemaal kip. Dat is
  niet alleen saai, het legt het hele menu ook op kippebot — met de bijbehorende calcium- en
  fosforlast. Zonder likes waren het vier smaken (kip, rund, lam, eend) en 18 regels.
- Conclusions: voorkeur = basis + aanvulling tot vier smaken, met 40% van elk deel voor de
  voorkeurssmaak. In de picklijst matchte een voorkeur alleen de exacte smaakwaarde (`KIP` viel
  niet op `KIP.HART`), dus daar ook op het smaakdeel matchen en het aandeel aftoppen.
- Actions:
  - `src/lib/shopping.ts` — `meatChoicesFor()` (voorkeur vooraan, aanvullen tot `MAX_MEAT_CHOICES`
    = 4), `splitGramsWeighted()` (gewicht 2 voor de voorkeur, 1 voor de rest),
    `wholeAnimalTotals()` gebruikt dezelfde verdeling zodat de heel-dierverpakkingen kloppen.
  - `src/lib/picklist.ts` — `isPreferredTaste()` matcht het smaakdeel; in `fill()` een tweede
    gewogen lijst met alleen niet-voorkeurssmaken, waaruit gekozen wordt zodra het aandeel de
    grens (`PREFERENCE_SHARE` = 0,4) raakt. Eén product mag de grens niet overschrijden: dan
    wordt het een andere smaak.
  - `src/lib/globals.ts` — `PREFERENCE_SHARE`.
- Gecontroleerd: boodschappenlijst hond 20 kg 100% — geen likes 18 regels/4×25%; likes KIP 18
  regels met kip 40% en rund/lam/eend 20%; likes KIP+RUND 33/33/17/17. Picklijst: KIP-voorkeur
  geeft 37% kip in het botdeel (was 100% kip bij een kip-only menu) met 5 smaken in dat deel;
  zes orders × tien seeds: gewicht 10/10 binnen tolerantie, geen waarschuwingen, 10–26 smaken per
  menu. `tsc --noEmit` en `next build` slagen.

## 2026-11-26 (Calcium stuurt de picklijst)

- Findings: de generator koos bot volledig op voorraad en smaakvariatie. Omdat bot (of gemalen
  vlees bij een PLUS-pakket) de restpost van het menu is, hing het calciumgehalte daarmee
  af van de vraag of er toevallig gevogeltekarkas in de lijst zat. Over 30 seeds per order
  kwam een pup van 8 kg in 18 van de 30 gevallen boven de puppennorm van 0,48 g per 100 g uit;
  bij de volwassen honden en de kat viel geen enkel menu buiten de band.
- Conclusions: sturen op het midden van de band (of 1,5× de ondergrens waar de norm geen
  bovengrens noemt, zoals bij katten) via drie lagen — wegingsfactor op het restdeel, een
  calciumterm in `chooseBest` en een reparatiestap die botregels verwisselt met ander bot uit
  de voorraad. Wat niet te repareren valt wordt gemeld, niet verzwegen. De sturing staat
  standaard aan en is met `{ steerCalcium: false }` uit te zetten.
- Actions:
  - `src/lib/picklist.ts` — `targetCalciumPer100g()`, `calciumFit()`,
    `selectionCalciumDeviation()`, `calciumPer100gFor()`, `requiredCalciumForRemainder()`,
    `repairCalcium()`; `collect()`, `selectType()`, `makeList()` en `chooseBest()` kennen nu
    een calciumdoel voor het restdeel; `OrderInput.pup` bepaalt de band.
  - `src/lib/db.ts` geeft `pup` mee aan de generator.
  - Valkuil die hier boven kwam: `calciumPer100gFor()` gebruikte eerst alleen de terugval per
    vleestype, waardoor een menu met eigen analyses alsnog op de terugval werd beoordeeld en de
    reparatie niets deed. Nu telt het calcium van het product zelf mee.
- Gecontroleerd (30 seeds per order, echte voorraad): pup 8 kg 18/30 buiten de band zonder
  sturing → **0/30 met sturing** (0,43–0,48 g/100 g); hond 20 kg 0,45–0,47; kat 0/30. Met
  synthetische analyses van 0,05% calcium slaat de melding aan met "Calcium te laag: 0,07 g per
  100 g voer (norm 0,17 – 0,75 g voor volwassen hond)" en bij 2,5% met "te hoog"; de reparatie
  bracht 2,5%-gevallen van 1,366 naar 1,251 g/100 g. `tsc --noEmit` en `next build` slagen.

## 2026-11-26 (Calcium en fosfor in de berekening)

- Findings: er zat nergens een mineraalwaarde in de app, terwijl calcium de maat is waarop
  een rauw menu wel of niet klopt. Het botpercentage is daar geen bruikbare vervanging voor:
  in de DARF-snapshot loopt calcium bij losse botproducten uiteen van 0,13% (lamsbot) tot
  0,39% (kipnekken) en bij karkassen tot 1,30%. De DARF-analyse bevat wél calcium en fosfor
  (130 van 130 producten), maar geen energie: 118 producten hebben calcium zonder kcal, dus
  een omrekening per 1000 kcal kan nog niet voor alle regels. De eigen voorraad (346 SKU's)
  had geen enkele analyse.
- Conclusions: calcium en fosfor per product vastleggen in g per 100 g product, met een
  terugval per vleestype zodat geen enkele regel stil op nul valt, en de uitkomst toetsen aan
  de FEDIAF-band per dier (hond volwassen, pup, kat, kitten). FEDIAF geeft de normen per
  100 g droge stof en per 1000 kcal; rauw voer is ~30% droge stof, dus de band is omgerekend
  naar g per 100 g voer. Alleen rapporteren, nog niet sturen in de generator: het menu
  verandert niet, de cijfers komen erbij.
- Actions:
  - `src/lib/minerals.ts` — banden (`MINERAL_BANDS` met de FEDIAF-bron per dier), terugval
    per vleestype (`FALLBACK_MINERALS`) en per adviesdeel (`PART_MINERALS`), `productMinerals()`,
    en `summariseMinerals()` dat grammen × gehalte optelt tot g calcium, g fosfor, de
    Ca:P-verhouding en een oordeel (`laag`/`ok`/`hoog`/`onbekend`).
  - `src/lib/db.ts` — kolommen `products.calcium` en `products.fosfor` (additief, via
    `addColumnIfMissing`), seeding van eigen analyses uit `data/product-nutrition.csv`
    (blijft staan bij een herimport van `test/products.csv`).
  - `src/lib/types.ts`, `src/lib/picklist.ts`, `src/lib/darf.ts`, `src/lib/advice.ts`,
    `src/lib/shopping.ts` — mineralen per product, per picklijstregel en per adviesdeel.
  - `src/app/(public)/advies/[id]/page.tsx` — sectie "Mineralen" met calcium per 100 g voer,
    per dag en de Ca:P-verhouding, calcium per samenstellingsdeel, en per boodschappenregel.
  - `src/app/(beheer)/beheer/orders/[id]/page.tsx` — kolom `Ca` per regel en een tegel met
    calcium per 100 g plus het oordeel; `export/route.ts` — kolommen `calcium_pct`,
    `fosfor_pct` en samenvattingsregels in de CSV.
  - `src/components/advice-wizard.tsx` — calcium per dag en het oordeel in het adviespaneel.
  - Gecontroleerd met de echte DARF-snapshot en de eigen voorraad: hond 20 kg (100%-menu)
    komt op 0,47 g calcium per 100 g voer (binnen de norm), puppy 8 kg op 0,46 g maar de
    boodschappenlijst uit op 0,49 g (boven de puppennorm van 0,30 – 0,48), kat 4 kg op
    0,64 g (minimaal 0,16). `tsc --noEmit` en `next build` slagen; adviespagina's en de
    CSV-export zijn via de draaiende app opgehaald en gecontroleerd.
- Open: energiewaarden ontbreken bij 118 DARF-producten, dus `calcium_g_per_1000_kcal` staat
  in de CSV op "onbekend". De DARF-detailpagina's publiceren de analyse (vocht, ruw eiwit,
  ruw vet, vezels, ruwe as) maar geen kcal; die zijn opnieuw te scrapen en dan met de
  Atwater-factoren te schatten, te ijken op de 12 producten die al een energiewaarde hebben.

## 2026-11-26 (Energiewaarden en de analyse gelijktrekken)

- Findings: de aanname dat de DARF-pagina's geen energie publiceren was fout — het zijn de
  labels die verschillen. De analyse-rijen komen binnen onder ~20 spellingen ("Energie",
  "Energie (kcal 100g)", "Energie Kcal / 100g", "Energie KCal / 100g", "Energie/ kcal 100g",
  "Energie Kcal", "Energie Kcal per 100g", "energie (Kcal)", …) en idem voor eiwit, vet,
  vezels/celstof en as, met typefouten als "Clacium", "Ruwe celsof" en "Ruwe eitwit". Daardoor
  stond in de snapshot 1 product met een leesbare energiewaarde terwijl er in werkelijkheid
  120 zijn.
- Conclusions: labels gelijktrekken naar één canonieke set met getallen, en alleen waar de
  fabrikant niets publiceert de energie teruggerekend invullen met de gemodificeerde
  Atwater-factoren (4/9/4) — gemarkeerd als `schatting`, nooit als opgave. Geijkt op de 97
  producten waar beide bekend zijn: gemiddeld 7,4% afwijking (EU-factoren 3,5/8,5/3,5: 11,4%).
  Lamsbot blijft zonder energie: de analyse op de pagina telt op tot 103%, dus een schatting
  zou daar verzonnen zijn.
- Actions:
  - `scripts/import-darf.mjs` — `normaliseAnalysis()`, `analysisValue()`,
    `canonicalAnalysisKey()`, `estimateEnergy()` en `applyEnergy()`; `--normalise-only` werkt
    de bestaande snapshot bij zonder netwerk.
  - `data/darf-products.json` — 130 producten genormaliseerd: energie uit opgave 120, geschat
    3, onbekend 7; `energieBron` per product.
  - `src/lib/darf.ts` — analyse getypeerd op canonieke sleutels, `energieBron` doorgegeven.
  - `src/lib/minerals.ts` — energie per deel en per vleestype, `energiePer100g` en
    `energieBron` in het rapport; `data/product-nutrition.csv` kreeg een optionele
    `energie`-kolom, `products.energie` volgt dezelfde additieve migratie.
  - Advies, beheertegel en CSV tonen nu ook `g calcium per 1000 kcal` met de herkomst van de
    energie erbij.
  - Gecontroleerd: hond 20 kg → 2,65 g Ca/1000 kcal (172,6 kcal/100 g, opgave); picklijst →
    2,62 g/1000 kcal; boodschappenlijst → 3,48 g/1000 kcal, gemarkeerd als schatting omdat
    kipnekken (107 kcal) teruggerekend is. `tsc --noEmit` en `next build` slagen.

## 2026-11-25 (Repo omgezet naar webapp)

- Findings: de repo bevatte een Python 2 / GTK-desktopwizard (`oervoer/`, `gtk/`) plus een
  onaffe Django 1.8-port (`oervoer-django/`). Beide draaien niet meer op een moderne
  omgeving. De kern is waardevol: de picklist-generator met vaste pakketverhoudingen,
  gewogen willekeur en dieetrestricties.
- Conclusions: gekozen voor één zelfstandige Next.js 16-app (TypeScript, Tailwind 4,
  SQLite via `node:sqlite`) in de root, met de oude mappen onaangeroerd als archief.
  Daarmee is er geen Python- of native dependency nodig en blijft de app lokaal én op een
  VPS eenvoudig te draaien. De generator is trouw geport; alleen bewezen fouten zijn
  rechtgezet (eenheden van `SMALLMEAL`/`BIGMEAL` naar kg, maaltijdgrootte niet afgerond op
  0,1 kg, en `in_stock` niet als voorwaarde omdat de bron dit veld onbetrouwbaar vult).
- Actions:
  - `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs` toegevoegd;
    dependencies: next 16.4.6, react 19.3.1, tailwindcss 4.3.5, lucide-react.
  - `src/lib/globals.ts` — constanten uit `oervoer/globals.py`.
  - `src/lib/picklist.ts` — port van `oervoer/oervoer.py`, `product.py`, `order.py` en
    `weighted_random.py`, met seeded RNG voor reproduceerbare picklijsten.
  - `src/lib/db.ts` — SQLite-schema (`products`, `orders`, `picklists`), seeding uit
    `test/products.csv` + zes voorbeeldorders, voorraad terugboeken bij opnieuw genereren
    en bij verwijderen.
  - `src/lib/csv.ts` — quote-bewuste CSV-parser en export.
  - `src/app/` — dashboard, orders (lijst, nieuw, detail, CSV-route), voorraad; server
    actions voor aanmaken, genereren, intrekken, afronden, verwijderen en voorraad.
  - `src/components/` — sidebar, status-/pakketbadges, orderformulier met live
    maaltijdpreview, actieknoppen met bevestiging.
  - `src/app/globals.css` — warme "slagerij"-stijl (bot, mosgroen, roest) en printregels.
  - `README.md` herschreven; `.gitignore` uitgebreid met Node/Next, `.data/` en
    Playwright-output.
  - End-to-end gecontroleerd in de browser: dashboard, orders, order aanmaken, picklijst
    genereren voor hond (PLUS), kat (100%) en hond (COMBI, grote porties, PENS vermijden),
    opnieuw genereren, CSV-export en printweergave. `tsc --noEmit` en `next build` slagen.
- Publicatie:
  - Nieuwe repo `https://github.com/Bojanni050/oervoer` (leeg, publiek) als `origin`
    ingesteld; oude fork blijft bereikbaar als `upstream`.
  - `lib/` en `lib64/` in `.gitignore` verankerd aan de root. Zonder die fix werden
    `src/lib/*.ts` als Python-buildartefact genegeerd en zou de app niet compileen na
    een fresh clone. Gecontroleerd dat alle lib-bestanden nu in de commit zitten.

## 2026-11-25 (Ombouw naar voedingsadvies-app)

- Findings: De app was een picklist-tool voor de slagerij. De wens is een publieke app waarin
  een bezoeker de gegevens van zijn dier invoert en een advies krijgt, waarbij de interne
  pakketten vertaald worden naar gewone taal (meer gemalen, meer karkas, van beide wat).
- Conclusions: De bestaande generator blijft nodig voor de picklijsten, dus die verhuist naar
  `/beheer` in een eigen route group. Het advies is een aparte, pure laag (`advice.ts`) die
  dezelfde verhoudingen gebruikt maar geen producten selecteert. Elk advies wordt opgeslagen
  zodat het een printbare, deelbare link krijgt. De openbare app en het beheer krijgen elk
  hun eigen layout; de rootlayout is weer kaal.
- Actions:
  - `src/app/(public)/` — nieuwe startpagina met hero, wizard, uitleg en stijlenkaarten;
    `advies/[id]` printbare uitslag met samenstellingsbalk, wensen, overgangsschema en
    waarschuwingen; publieke layout met header/footer; eigen not-found.
  - `src/app/(beheer)/beheer/` — dashboard, orders en voorraad verplaatst; eigen layout met
    sidebar en metadata. Alle interne links en revalidatiepaden naar `/beheer/...`.
  - `src/lib/advice.ts` — dagrantsoen (35/25 g per kg), maaltijden (2 of 3 bij pup/kitten),
    aanbevolen pakketgrootte, menu-opbouw met dezelfde recepten, vertaling van de stijlen,
    notities bij vermijden van vis/pens en waarschuwingen bij pup/kitten en zware katten.
  - `src/lib/types.ts`, `db.ts`, `actions.ts` — `advices`-tabel, `createAdvice`, `getAdvice`
    en `createAdviceAction`; id van 12 tekens.
  - `src/components/advice-wizard.tsx` — driegestappenformulier met live samenvatting.
  - `src/components/shell.tsx` — navigatie naar `/beheer`, link terug naar de adviesapp,
    `PawMark` geëxporteerd voor de publieke header.
  - Percentageafronding en grammen in `compositionFor` gecorrigeerd: eerst procenten
    afronden, totaal op 100 brengen en daar de grammen van afleiden. Zonder die volgorde
    verscheen `17.799999999999997%` in beeld.
  - README herschreven voor de nieuwe opzet.

## 2026-11-25 (Accounts, dieren en foto's)

- Findings: het advies was anoniem en een bezoeker kon een dier of eerder advies niet terugvinden.
  Er was behoefte aan een account met opgeslagen dieren (inclusief foto) en een adviesgeschiedenis.
- Conclusions: auth zonder externe dependency (scrypt + sessietokens waarvan alleen de hash in
  SQLite staat), foto's als BLOB in dezelfde database zodat er geen losse uploadmap ontstaat bij
  back-ups of deploys, en een optionele koppeling: anoniem advies blijft werken. De wizard vult
  zich vanuit een opgeslagen dier, maar een advies blijft een snapshot van de gegevens op dat
  moment.
- Actions:
  - `src/lib/auth.ts`, `src/lib/photo.ts` toegevoegd; `src/lib/db.ts` uitgebreid met `users`,
    `pets`, `sessions`, `photos`, migratie van `advices.user_id`/`pet_id` en alle queries.
  - `src/app/account-actions.ts` voor registreren, inloggen, uitloggen, profiel en dieren.
  - `src/app/(public)/inloggen`, `/registreren` en `/account` (inclusief dierformulieren);
    `src/app/foto/[id]/route.ts` voor foto's uit de database.
  - `src/components/photo-field.tsx`, `auth-forms.tsx`, `pet-form.tsx`, `profile-form.tsx`,
    `confirm-button.tsx`; publieke header toont avatar of inloglink.
  - `AdviceWizard` accepteert opgeslagen dieren en geeft het gekozen dier mee aan het advies.
  - Getest: registreren met foto, dier opslaan met foto, voorgevulde wizard, advies automatisch
    in het account, uitloggen/inloggen, data-isolatie tussen accounts en 404 bij een dier van
    een ander. `tsc --noEmit` en `next build` slagen.

## 2026-11-25 (Deploy op Plesk / Strato)

- Findings: De app moest naar `oer.studiovanderheide.nl` op de bestaande Plesk-server.
  Poort 3000 was bezet en Plesk gebruikt 80/443 (nginx), 7080/7081 (Apache) en 8443/8880
  (panel). Plesk-nginx bleek niet naar Apache te proxyen maar met `vhost_nginx.conf`
  rechtstreeks naar de Node-app, waardoor Basic auth in de Apache-vhost geen effect had.
- Conclusions: Node op 127.0.0.1:4310 achter de bestaande Plesk-nginx, als systemd-unit
  onder de subscription-user. Basic auth voor `/beheer` in nginx (`location ^~ /beheer`),
  met de Apache-Location als tweede laag. Geen extra webserver of poort naast Plesk.
- Actions:
  - Subdomein en Let's Encrypt-certificaat via Plesk aangemaakt; documentroot
    `/var/www/vhosts/studiovanderheide.nl/oer.studiovanderheide.nl`.
  - Repo gecloned naar `.../app`, gebouwd met Plesk Node 22. `npm ci --include=dev` en
    `runuser ... env -C` nodig omdat anders devDependencies en de werkmap ontbreken.
  - `/etc/systemd/system/oervoer.service` toegevoegd en geënabileerd.
  - Proxy's in `conf/vhost.conf`, `conf/vhost_ssl.conf` en `conf/vhost_nginx.conf`;
    Basic auth met `/root/oervoer-beheer.txt` en `conf/beheer.htpasswd`. Na elke wijziging
    `plesk repair web oer.studiovanderheide.nl -y`.
  - Gecontroleerd: homepage en inloggen 200; `/beheer`, `/beheer/orders` en
    `/beheer/voorraad` 401 zonder en 200 met auth; registreren en inloggen over HTTPS werken.
  - README voorzien van deploy-, update- en backupprocedure.

## 2026-11-25 (Dagelijkse databasebackup)

- Findings: De SQLite-database draait in WAL-modus; een gewone `cp` kan een incomplete of
  inconsistente kopie opleveren. Er was alleen een handmatige `.backup`-instructie.
- Conclusions: Een root-script met `sqlite3 .backup` plus `PRAGMA integrity_check` vóór
  rotatie. Dagelijks om 03:15, 14 dagen bewaren. Zo kan een corrupte kopie nooit de goede
  backups verdringen.
- Actions: `/usr/local/sbin/oervoer-backup.sh` en `/etc/cron.d/oervoer-backup` op de server;
  backups in `/root/backups/oervoer-YYYY-MM-DD.db` met log in `/var/log/oervoer-backup.log`.
  README-sectie Backup bijgewerkt. Handmatige testrun geslaagd (143.360 bytes, integrity ok).

## 2026-11-25 (Inloggen voor beheer)

- Findings: `/beheer` was op de server afgeschermd met HTTP Basic auth. Dat gaf een
  browserpopup in plaats van een normaal inlogscherm, en de inloggegevens stonden los van
  de accounts in de app.
- Conclusions: beheer achter de bestaande app-login gezet met een `admin`-rol. Geen
  automatische eerste beheerder, omdat de site publiek is; een bestaand account wordt
  expliciet gepromoveerd. De role-check zit ook in de server actions, niet alleen in de
  layout, zodat formulieren niet buiten de UI om aanroepbaar zijn.
- Actions:
  - `users.role` toegevoegd (migratie + `UserRole`), `requireAdmin()` in `auth.ts`.
  - Beheer-layout is async en roept `requireAdmin()` aan; alle zeven beheer-actions doen
    hetzelfde. Niet-admins gaan naar `/account?fout=geen-toegang`.
  - `scripts/set-admin.mjs` + `npm run admin -- <e-mail>` om te promoveren.
  - Accountpagina toont een beheerlink voor admins en een uitleg bij geweigerde toegang.
  - README bijgewerkt; Basic auth op de server verwijderd.

## 2026-11-25 (Smaakvoorkeur en boodschappenlijst)

- Findings: Het advies gaf alleen grammen en verhoudingen. Daardoor bleef het abstract: een
  bezoeker weet wel hoeveel karkas en spier er in het pakket zit, maar niet wat hij daarvoor
  in huis moet halen. De pakketten zijn wel vertaald naar "meer gemalen" en "meer karkas",
  maar er stonden geen concrete producten bij.
- Conclusions: De smaak van het dier bepaalt welke producten logisch zijn. Daarom is
  `likes` een onderdeel van het advies geworden en verdeelt de boodschappenlijst de grammen
  per samenstellingsdeel over de gekozen smaken. De catalogus noemt bewust gangbare
  ingrediënten (supermarkt, slager, visboer, online) in plaats van vaste SKU's: een advies
  moet bruikbaar blijven als een winkel iets niet heeft. Zonder smaakvoorkeur valt de lijst
  terug op een mix van vier gangbare smaken: kip, rund, lam en eend.
- Actions:
  - `src/lib/shopping.ts` toegevoegd met catalogus per eiwit en per deel (gemalen, karkas,
    spier, bot, orgaan), vis- en pensproducten, verdeling van grammen en winkelsamenvatting.
  - `AdviceInput` en `AdviceRecord` hebben `likes`; de adviestabel kreeg een `likes`-kolom
    met migratie voor bestaande databases.
  - Wizard stap 2 heeft een chipsblok "Waar is je dier dol op?"; de keuze wordt niet bij een
    opgeslagen dier bewaard, omdat smaak per advies kan verschillen.
  - Adviespagina toont een printbare boodschappenlijst met afvinkbare producten en een rij
    "Dol op" bij de wensen.
  - README en homepage-copy bijgewerkt.
  - Typecheck en build slagen; lokaal gecontroleerd met een hond (kip + eend, rund vermeden,
    meer karkas, 10 kg): de rundregel ontbreekt en de grammen zijn over kip en eend verdeeld.

## 2026-11-25 (DARF-producten in de boodschappenlijst)

- Findings: De boodschappenlijst noemde alleen generieke ingredienten. De DARF-catalogus
  (kof=107) bevat 130 producten, maar de oude import las alleen de ankertekst: gewicht en
  prijs waren daardoor onbetrouwbaar en "Niet leverbaar" belandde in de productnaam. De
  detailpagina's bevatten wel de ingrediënten en samenstelling, maar die werden niet gebruikt.
- Conclusions: Een ALRODA Puur-product is één dier met karkas, spier en orgaan; dat is de
  smaakbasis voor de delen gemalen, karkas en spier. Pens, orgaan, bot en vis moeten echte
  losse delen zijn, anders klopt de koppeling met de berekening niet. Complete KVV-maaltijden
  (DARF, MEAT4DOGS) blijven buiten beeld: die zouden de samenstelling vervangen in plaats van
  invullen. Zonder passend DARF-product blijft de generieke catalogus als fallback staan.
- Actions:
  - `scripts/import-darf.mjs` herschreven: productkaarten via `pcard-brand`, `pcard-name`,
    `pcard-weight`, `pcard-price` en labels; gewicht uit de kaart of slug; prijs uit de kaart
    of `pdp-price`. Detailpagina's leveren ingrediënten, samenstelling (`dc-hero`, `dc-otile`)
    en analyse (`dc-arow`) en worden gecachet in `.data/darf-cache`.
  - Classificatie toegevoegd: `heel` (ALRODA Puur), `pens`, `orgaan`, `bot`, `vis`, `spier`,
    `karkas`, `gemalen`, `compleet`, `vet`, `onbekend`; 130 producten in
    `data/darf-products.json` en `shop_products`, 128 leverbaar.
  - `src/lib/darf.ts` kiest per deel: heel dier op smaak (grootste verpakking die past),
    los orgaan (lever vóór hart vóór long), los bot (nek vóór kop vóór rib), pens op
    voorkeurssmaak en vis (zalm alleen als gekozen).
  - `src/lib/shopping.ts` koppelt elke regel eerst aan een DARF-product en valt anders terug
    op de generieke catalogus. De grammen en verhoudingen zijn niet aangepast.
  - Adviespagina toont per product gewicht, prijs en een externe link; `heel dier` staat als
    toelichting. Printbaarheid blijft: de linkiconen zijn `no-print`.
  - README bijgewerkt met de DARF-import, classificatie en het onderscheid tussen snapshot en
    rekenregels.
  - Getest: `npm run typecheck` en `npm run build` slagen. Lokaal een advies zonder likes
    (hond, 10 kg, PLUS) geeft 4 smaken en 6 concrete producten; een advies met kip + eend
    (10 kg, meer karkas) geeft kip/eend-karkas, kip/eend-spier, kip-orgaan, kip-bot en de
    generieke eend-orgaan-fallback; een advies met 6 smaken (kip, rund, lam, eend, hert,
    konijn, 10 kg, meer karkas) geeft voor elke smaak een heel-dierproduct en echte losse
    delen waar beschikbaar. De samenstelling bleef 15/15/35/5,3/11,9/17,8% (1500/1500/3500/
    530/1190/1780 g).

## 2026-12-06 (Alaska-producten in de boodschappenlijst)

- Findings: De checkout stond 18 commits achter `origin/master`; het Alaska-werk was
  ongecommit en op de oude basis gebouwd. Op origin waren inmiddels mineralen per
  boodschappenregel, de voercheck en de catalogus bijgekomen en was voorraad/picklist
  verdwenen; `shopping.ts` en `advice.ts` waren daar allebei gewijzigd. In het oude recept
  had `100%` 17,9% los bot naast 35% karkas, terwijl de lijst bij karkas, spier en gemalen
  hetzelfde heel-dierproduct zet: het bot in het karkas werd zo dubbel geteld.
- Conclusions: Alaska Pure is, net als ALRODA Puur, één dier met spiervlees, bot en orgaan.
  Daarom is het een smaakbasis voor gemalen, karkas en spier en geen vervanging van de
  berekende samenstelling; de Complete-lijnen blijven eruit. Karkas rekenen we als deel met
  45% bot, zodat het losse bot alleen aanvult tot 15% bot per stijl; pens en orgaan samen
  zijn ook 15%. De mineralen moeten van het product komen dat op de lijst staat, anders
  toetst de calciumcheck een ander rantsoen dan de klant koopt. Volgorde blijft Alaska,
  dan DARF, dan de generieke catalogus; de visregel pakt Alaska alleen bij een visvoorkeur.
- Actions:
  - `data/versvoer-products.json` toegevoegd: 21 Alaska-producten (14 hond, 7 kat), met
    gewicht, prijs, samenstelling en analyse. De snapshot is met de hand van versvoer.nl
    gecontroleerd; later die dag is hij ook als catalogusbron ingelezen (zie de volgende entry).
  - `src/lib/versvoer.ts` toegevoegd: `alaskaTasteBasisFor` (zelfde smaak en dier),
    `alaskaFishFor` en `alaskaMinerals` (calcium, fosfor en energie per 100 g).
  - `src/lib/shopping.ts` uitgebreid: `fromVersvoer` met `minerals`, Alaska als eerste keuze
    voor gemalen/karkas/spier op de totale grammen per smaak (`wholeAnimalTotals`), en de
    visregel. Zonder Alaska-match blijven DARF en de generieke lijst ongewijzigd.
  - `src/lib/advice.ts`: `recipe100`, `recipePlus` en `average` vervangen door één
    `recipeFor(kind)` met `CARCASS_SHARE` (0 / 30 / 15%) en `CARCASS_BONE_RATIO` (0,45).
  - README: recepttabel bijgewerkt naar de nieuwe opbouw, sectie "Alaska-producten"
    toegevoegd en de projectstructuur aangevuld.
  - Getest: `npm run typecheck` en `npm run build` slagen. Een script met tien adviezen
    (hond en kat, drie stijlen, zonder pens/vis, pup, zalmvoorkeur) laat de samenstelling
    optellen tot 100%, calcium tussen 0,29 en 0,63 g per 100 g (binnen de FEDIAF-band voor
    volwassen dieren) en Ca/P tussen 1,16 en 1,51. Pup + `Gemalen Plus` blijft boven de
    pup-band (0,58 tegen maximaal 0,48), maar zat onder het oude recept (0,66).
  - Katten krijgen voor lam en eend geen Alaska (die smaken bestaan niet voor de kat) en
    vallen terug op ALRODA; honden krijgen voor elke aangeboden smaak de Alaska Pure.

## 2026-12-06 (Alaska-producten in de catalogus)

- Findings: de catalogustabellen bestonden lokaal nog niet (`.data/oervoer.db` was van 25
  november, van vóór de catalogus). Lokaal stonden 130 DARF-producten uit de oude snapshot,
  tegen 246 productpagina's in de sitemap; productie had er al 286 (246 DARF + 40 USDA) via
  de wekelijkse timer. De 21 Alaska-producten zaten in geen van beide databases: ze leefden
  alleen in `data/versvoer-products.json` voor de boodschappenlijst, dus de voercheck kon ze
  niet vinden. De scanner kende maar één bron en had het snapshotpad hardcoded.
- Conclusions: geen tweede importscript naast `catalog-scan.mjs`, maar de bestaande
  schrijfweg (`upsertProduct`, wijzigingenlog, aliassen) hergebruiken met een per-bron
  snapshot en een omzetter per bron. Versvoer heeft geen sitemap die we mogen volgen, dus
  die bron is snapshot-only. De productnamen zijn Engels ("Pure Chicken") terwijl een baasje
  "kip" typt; de Nederlandse smaak en samenstelling gaan daarom als alias mee. Aliassen
  worden voortaan ook gezet op een product dat zelf niet is gewijzigd, anders zou een later
  toegevoegde alias nooit aankomen.
- Actions:
  - `db/catalog.sql`: bron `versvoer` ('versvoer.nl (Alaska)') toegevoegd.
  - `scripts/catalog-scan.mjs`: `SNAPSHOT_FILES` per bron, `SNAPSHOT_ONLY` (versvoer),
    `snapshotProduct` (analyse-labels naar kleine letters + `applyEnergy`) en
    `versvoerAliases` (smaak en samenstelling); de live sitemap-scan draait alleen nog voor
    DARF. `addAliases` ook bij een ongewijzigd product.
  - README: bronnen en commando's bijgewerkt, Alaska-sectie vertelt dat de snapshot ook de
    catalogus in gaat.
  - Getest: lokale DARF-scan 130 → 246 (116 nieuw, 51 gewijzigd, 0 fouten), daarna
    `--source=versvoer --import-snapshot` → 21 producten. Catalogus 267 actief, 221 met
    calcium, 222 met fosfor, 233 met energie. Zoeken op "paard", "vis" en "fazant" vindt de
    Alaska-producten via de nieuwe aliassen; "kip" en "rund" geven ze verderop in de lijst.

## 2026-12-06 (animalfoodexpress.nl als KVV-bron)

- Findings: de Alaska-snapshot van versvoer.nl gaf 21 producten en was niet te verversen
  zonder handwerk. AFE verkoopt de hele KVV-lijn (hond en kat, alle merken in het assortiment),
  zet per product een analysedtabel neer met calcium, fosfor en energie, en is per worst 0,70
  tot 1,55 euro goedkoper. Bo koos: AFE vervangt versvoer in de catalogus, AFE komt ook op de
  boodschappenlijst, en de scope is de hele KVV, niet alleen de Alaska-lijn.
- Conclusions: AFE is een gewone catalogusbron met de artikelnummer als product-id, geen
  momentopname meer. De scanner crawlt `/kvv/hond` en `/kvv/kat`, schrijft de rijen naar de
  database en schrijft aan het eind van een volledige run ook `data/afe-products.json`, waar de
  boodschappenlijst uit leest. versvoer wordt in `db/catalog.sql` op inactief gezet (idempotent,
  dus ook op productie bij de eerstvolgende start).
  In de praktijk levert AFE vooral complete mixen: van de 176 producten zijn er 146 compleet. Los
  zijn er 10 Pure-worsten, 13 visdelen, 4 pens, 1 orgaanmix en 2 spiermixen; bot, karkas en
  gemalen vlees bestaan er niet als los product en blijven dus uit DARF of de generieke lijst
  komen. Complete mixen doen niet mee in de boodschappenlijst, want de wizard stelt bot, orgaan
  en vitaminen zelf samen.
  Een AFE-deel moet dezelfde smaak hebben als de regel. Zonder die eis kwam dezelfde orgaanmix
  van 1 kg vier keer op de lijst (kip, rund, lam, eend) en telde zijn calcium vier keer mee.
- Actions:
  - `scripts/lib/afe-parse.mjs` (nieuw): categoriepagina's en productpagina's lezen met cheerio;
    prijs zonder euroteken, analysedtabel als label/waarde, artikelnummer als slug, samenstelling
    als tekst (AFE geeft geen percentages per orgaan), `partOf` met "Compleet/Combi/Menu" vóór
    een deelwoord, "pens" vóór vis, en "Mix" niet als complete maaltijd.
  - `scripts/catalog-scan.mjs`: bron `afe` met `crawlAfe` (robots.txt, paginering, dedupe op
    artikelnummer, `--limit`), `deactivateMissing` als helper, en `writeAfeSnapshot` dat alleen
    bij een volledige run schrijft.
  - `db/catalog.sql`: bronrij `afe` ('animalfoodexpress.nl (KVV)'), versvoer-bron en -rijen op
    inactief.
  - `src/lib/afe.ts` (nieuw, vervangt `versvoer.ts`): kiezen per deel en dier, Pure als
    smaakbasis, visproduct bij visvoorkeur, mineralen uit de analyse, grootste passende
    verpakking.
  - `src/lib/shopping.ts`: `fromAfe` in plaats van `fromVersvoer`; pens-, orgaan- en botregel
    proberen eerst een AFE-deel van dezelfde smaak, daarna DARF, daarna de generieke lijst.
  - README: Alaska-sectie vervangen door "KVV-producten (animalfoodexpress.nl)", bronnen,
    commando's en projectstructuur bijgewerkt.
  - Getest: crawl 239 pagina's in 248 s (239 gevonden, 6 nieuw, 6 gewijzigd, 0 fouten),
    catalogus 424 actief (246 darf, 178 afe, versvoer inactief), 376 met calcium, 375 met
    fosfor, 382 met energie. Snapshot 176 producten. Boodschappenlijsten voor hond en kat in
    alle drie de stijlen: calcium binnen de band, geen dubbele producten, AFE levert de
    Pure-worsten, de pens en de vis. `tsc --noEmit` en `npm run build` groen, zoeken op
    "paard", "pens", "orgaan", "zalm" en "alaska" vindt de nieuwe producten.

## 2026-12-16 (Brokvoer en volledige FEDIAF-toets in de voercheck)

- Findings: De voercheck toetste alleen calcium/fosfor per 100 g voer met een vaste 30% droge
  stof. DARF Vol (koudgeperste brok) stond al in de catalogus maar als `compleet` en met ~95%
  droge stof, waardoor het calciumoordeel onterecht "boven de norm" werd. Daarnaast was er geen
  volledige nutriëntentoets. Bo wil brokvoer kunnen toevoegen om te zien of een dier voldoende
  voedingsstoffen binnenkrijgt, met ontbrekende waarden expliciet als onbekend.
- Conclusions: De voercheck rekent voortaan op droge stof (g per 100 g DS) en gebruikt daarvoor
  de vochtwaarde per product; rauw zonder vocht valt terug op 30% DS, brok zonder vocht krijgt
  "onbekend". De calciumband komt uit dezelfde FEDIAF-kolommen als het advies. DARF Vol krijgt
  `part = brok` en zoekaliassen. Voor de volledige toets staan de FEDIAF 2025-tabellen (hond/kat,
  volwassen/pup) in `fediaf.ts`; elk nutriënt wordt alleen getoetst als alle regels een waarde
  hebben, anders staat het op onbekend. Bij brok gelden de droge-voedingminima voor seleen/taurine.
- Actions:
  - `src/lib/fediaf.ts` (nieuw): FEDIAF 2025-nutriënten, eenheden, groepen en normen per 100 g DS.
  - `src/lib/minerals.ts`: `summariseMinerals` ondersteunt nu basis `drogeStof` met `drogeStof`
    per regel en geeft calcium per 100 g DS; advies blijft ongewijzigd op as-fed.
  - `src/lib/voercheck.ts`: droge-stofberekening, `FediafReport`, `VoercheckTotals` met
    `calciumPer100gDm`/`dryMatterGrams`, en samenvatting met aantal getoetste nutriënten.
  - `src/lib/catalog.ts`: cataloguszoekresultaat geeft de volledige `analysis` mee (vocht, eiwit,
    vet, as, celstof).
  - `src/components/fediaf-table.tsx` (nieuw) + `src/components/voercheck-panel.tsx`: brok
    herkennen, vocht/eiwit/vet meesturen, calcium per 100 g DS tonen en de FEDIAF-tabel renderen.
  - `src/app/voercheck-actions.ts`, `src/app/voercheck/r/[token]/page.tsx`, `src/lib/db.ts`,
    `src/lib/types.ts`: deelmomentopname bewaart nu het volledige `VoercheckResult`; oudere
    momentopnames vallen terug op het oude `MineralReport`. `diet_items.vocht` toegevoegd met
    migratie.
  - `scripts/lib/darf-parse.mjs`, `scripts/catalog-scan.mjs`, `db/catalog.sql`: DARF Vol is
    `brok`, aliassen `brok`/`brokken`/`brokvoer`/`droogvoer`. Lokale database bijgewerkt (28
    Vol-rijen).
  - `README.md`: voercheck, droge stof, FEDIAF-toets en projectstructuur bijgewerkt.
  - Getest: `npm run typecheck` en `npm run build` slagen. Rekenkern: 100 g DARF Vol Regular
    (4% vocht) geeft 1,38 g Ca per 100 g DS en "binnen de norm"; zonder vocht "onbekend".
    Playwright: `brok` zoeken vindt DARF Vol, toevoegen toont 96 g DS, 1,38 g Ca/100 g DS,
    Ca:P 1,65:1, 4 van 43 nutriënten getoetst, rest onbekend; deel-link `/voercheck/r/...`
    toont dezelfde tabel.

## 2026-12-16 (Jumbo, Open Pet Food Facts en vierde stijl Gemengd)

- Findings: Bo wil naast DARF ook Jumbo en Open Pet Food Facts als catalogusbron, en een
  vierde menustijl voor gemengd brok + vlees. Jumbo-pagina's zijn server-rendered en hebben een
  voedingswaardentabel; de categorieën droogvoer-hond en droogvoer-kat bevatten samen 90
  producten. OPFF is een open JSONL-export (ODbL) maar bevat vrijwel geen nutritionele velden;
  de Nederlandse droogvoerfilter levert 27 producten zonder analyse. Half-half op gewicht bij
  brok en rauw zou de calorieën bijna verdubbelen; daarom is de vierde stijl op energie verdeeld.
- Conclusions: Jumbo en OPFF zijn eigen catalogusbronnen (`jumbo`, `opff`) met eigen parsers;
  ontbrekende analyses blijven leeg/onbekend. De stijl `GEMENGD` gebruikt DARF Vol
  (Regular/Kat/Pup) voor 50% van de energie en het Combi-rauwe menu voor de andere 50%; de
  grammen worden met kcal omgerekend, het pakket blijft het rauwe pakket en brok wordt voor
  dezelfde periode meegerekend. De mineralen- en boodschappenlijsttoets gebruikt bij Gemengd
  droge stof.
- Actions:
  - `scripts/lib/jumbo-parse.mjs` + `crawlJumbo` in `scripts/catalog-scan.mjs`: 90
    Jumbo-droogvoerproducten geïmporteerd (jumbo: 90, 0 fouten); alleen analytische
    bestanddelen, natvoer in de categorie op `compleet` gezet.
  - `scripts/lib/opff-parse.mjs` + `importOpff` in `scripts/catalog-scan.mjs`: Nederlandse
    droogvoerproducten uit de OPFF-export geïmporteerd (opff: 27); analyses ontbreken nog in
    de bron en blijven dus onbekend.
  - `db/catalog.sql`: bronnen `jumbo` en `opff` toegevoegd; `src/lib/catalog.ts` ongewijzigd
    nodig (analyse werd al meegegeven).
  - `src/lib/types.ts`, `src/lib/globals.ts`: `PackageKind` uitgebreid met `GEMENGD`.
  - `src/lib/advice.ts`: stijl `Gemengd brok en vlees`, `MixedAdvice`, brokkeuze per dier,
    50/50 op energie, `adviceMinerals` op droge stof voor gemengd.
  - `src/lib/shopping.ts`: brokregel in de boodschappenlijst, `drogeStof` op de regel,
    `shoppingMineralReport` ondersteunt nu droge stof.
  - `src/components/advice-wizard.tsx`, `src/app/(public)/advies/[id]/page.tsx`,
    `src/app/(public)/page.tsx`, `src/components/order-form.tsx`, `src/components/voercheck-panel.tsx`:
    vierde stijl in wizard en orderformulier, dagverdeling rauw+brok, pakketduur,
    mineralenweergave per 100 g DS, brokregel in de boodschappenlijst, onbekend-calcium toont
    nu "—" in plaats van 0,00.
  - `README.md`: stijltabel, bronnen, commando's en uitleg bijgewerkt.
  - Getest: `npm run typecheck` en `npm run build` slagen. Playwright: advies 20 kg hond,
    Gemengd, 10 kg → 250 g rauw + 112 g DARF Vol Regular per dag, 40 dagen, 1,67 g Ca per
    100 g DS binnen de norm; Jumbo-zoekresultaat (Frolic) toont 2 van 43 nutriënten en
    calcium onbekend; OPFF-zoekresultaat (IAMS) verschijnt als bron opff.

## 2026-12-16 (Catalogustimer op Strato uitgebreid)

- Findings: De systemd-service `oervoer-catalog.service` op Strato draaide wekelijks DARF, USDA en
  AFE, maar nog niet Jumbo en OPFF. Voor OPFF moet eerst de export van ongeveer 20 MB worden
  opgehaald; die hoort niet in de scanner zelf.
- Conclusions: `scripts/fetch-opff.mjs` haalt de export atomair op naar
  `.data/opff-products.jsonl.gz`; bij een mislukte download blijft de vorige export staan en
  gaat de run daarmee verder. De service draait nu wekelijks DARF, USDA, AFE, Jumbo, OPFF-download
  en OPFF-import achter elkaar. De oude unit is op de server bewaard als
  `oervoer-catalog.service.bak-20261216`; daarna is `systemctl daemon-reload` uitgevoerd.
- Actions:
  - `scripts/fetch-opff.mjs` (nieuw), `package.json` script `catalog:opff-download`.
  - `README.md`: timer-unit gelijkgetrokken met de server en uitgebreid met Jumbo/OPFF;
    downloadcommando en projectstructuur bijgewerkt.
  - `/etc/systemd/system/oervoer-catalog.service` op Strato bijgewerkt (backup ernaast).

## 2026-12-17 (Beheer alleen voor bojan@studiovanderheide.nl)

- Findings: `/beheer` was toegankelijk voor elk account met rol `admin`; de Beheer-link stond
  bovendien voor iedereen in de publieke navigatie. Bo wil beheer uitsluitend voor het account
  `bojan@studiovanderheide.nl`.
- Conclusions: `isAdminAccount()` in `src/lib/auth.ts` eist zowel rol `admin` als exact dat
  e-mailadres (genormaliseerd, hoofdletterongevoelig). `requireAdmin` gebruikt die check, dus ook
  alle serveracties voor orders; de publieke layout en accountpagina tonen de Beheer-link alleen
  voor dat account.
- Actions:
  - `src/lib/auth.ts`: `BEHEER_EMAIL` en `isAdminAccount`; `requireAdmin` aangepast.
  - `src/app/(public)/layout.tsx`, `src/app/(public)/account/page.tsx`: Beheer-link/knop alleen
    voor het toegestane account.
  - `README.md`: beheerregel bijgewerkt.
  - Getest: `npm run typecheck` en `npm run build` slagen.

## 2026-12-17 (Orders eruit, productgrid in beheer)

- Findings: Beheer bestond vooral uit het orderboek (dashboard met open orders, orderlijst,
  orderdetail en nieuw order). Bo wil de orders verwijderen en daarvoor een productgrid tonen.
- Conclusions: De orderroutes, het orderformulier, de orderacties, de orderbadges en de
  orderserveracties zijn verwijderd; de `orders`-tabel wordt niet meer aangemaakt of gebruikt,
  maar bestaande rijen in bestaande databases blijven ongemoeid. Het beheer toont nu een
  productgrid uit de catalogus: zoeken op naam/merk/alias, filteren per bron, paginering en
  kaarten met calcium, fosfor, energie, deel, dier, gewicht, prijs en vocht. Daarbij nog vier
  cijfers (producten, met calcium, met energie, adviezen). Ook zijn de OPFF-spamrecords uit de
  import gefilterd en lokaal verwijderd.
- Actions:
  - `src/lib/catalog.ts`: `listCatalogProducts` met zoek- en bronfilter en paginering.
  - `src/app/(beheer)/beheer/page.tsx`: volledig vervangen door productcatalogus-grid.
  - `src/app/(beheer)/beheer/orders/` verwijderd; `order-form.tsx` en `order-actions.tsx`
    verwijderd; `print-button.tsx` overgebleven voor het advies.
  - `src/app/actions.ts`: alleen `createAdviceAction` over.
  - `src/lib/db.ts`: orders-tabel, seedorders, orderfuncties en ordercijfers verwijderd;
    `dashboardStats` telt alleen adviezen.
  - `src/components/shell.tsx`, `src/components/ui.tsx`, `src/lib/types.ts`: ordernav, badges en
    ordertypes verwijderd.
  - `scripts/lib/opff-parse.mjs`: spam/treats/verse producten uit OPFF-filter; lokale OPFF-bron
    opnieuw ingelezen (13 echte droogvoerproducten).
  - `README.md`: beheer, projectstructuur, database en OPFF-filter bijgewerkt.
  - Getest: `npm run typecheck` en `npm run build` slagen. Playwright met tijdelijke admin:
    `/beheer` toont 48 kaarten van 826 producten, bronfilter en zoekopdracht `frolic` geven
    2 Jumbo-producten, `/beheer/orders` geeft 404, nav bevat alleen Productcatalogus.

## 2026-12-17 (Tabblad Gebruikers in beheer)

- Findings: Beheer had na het vervangen van de orders alleen de productcatalogus. Bo wil op een
  ander tabblad de geregistreerde mensen met hun dieren en adviezen zien.
- Conclusions: `/beheer/gebruikers` toont per account een kaart met avatar/naam/e-mail/rol en
  lid sinds, daaronder de opgeslagen dieren (soort, gewicht, pup, vermijdingen) en de gemaakte
  adviezen (stijl, pakket, gram per dag, datum, link naar `/advies/<id>`). Bovenin totalen van
  mensen, dieren en adviezen. `listUserOverviews()` in `db.ts` levert de gegevens; de sidebar
  heeft nu twee tabs (Productcatalogus en Gebruikers) met een exacte active-check voor
  `/beheer`.
- Actions:
  - `src/lib/db.ts`: `UserOverview` en `listUserOverviews()`.
  - `src/app/(beheer)/beheer/gebruikers/page.tsx` (nieuw).
  - `src/components/shell.tsx`: nav uitgebreid en active-check aangepast.
  - `README.md`: beheer en projectstructuur bijgewerkt.
  - Getest: `npm run typecheck` en `npm run build` slagen; `/beheer/gebruikers` lokaal met
    tijdelijke admin gecontroleerd.

## 2026-12-17 (Zin uit footer verwijderd)

- Findings: In de publieke footer stond nog "OerVoer maakt rauw voer voor honden en katten."
- Conclusions: Die zin is verwijderd; de disclaimer erachter blijft staan.
- Actions: `src/app/(public)/layout.tsx` aangepast; `npm run typecheck` en `npm run build` slagen.

## 2026-12-17 (Twee uitlegzinnen van de homepage verwijderd)

- Findings: Op de homepage stonden nog de zinnen over de berekening van de slagerij/picklijsten
  en over de interne pakketnamen van OerVoer.
- Conclusions: Beide zinnen verwijderd; de koppen en de rest van de uitleg blijven staan.
- Actions: `src/app/(public)/page.tsx` aangepast; `npm run typecheck` en `npm run build` slagen.

## 2026-12-17 (Melding account nodig voor dagboek en bewaren)

- Findings: Bezoekers zagen de accountvoorwaarde alleen verspreid in de voercheck en aan het
  einde van de wizard.
- Conclusions: Boven de wizard/voercheck staat nu voor uitgelogde bezoekers één duidelijke
  melding: een account is nodig voor het voerdagboek en om je advies en dier(en) voor later te
  bewaren, met directe links naar inloggen en account aanmaken.
- Actions: `src/app/(public)/page.tsx` uitgebreid; `npm run typecheck` en `npm run build` slagen.

## 2026-12-17 (Link naar voedingdagboek bij dier)

- Findings: Op de accountpagina had elk dier een knop "Advies maken", maar geen directe link
  naar het voercheck-dagboek van dat dier.
- Conclusions: De dierkaart heeft nu een knop "Voedingdagboek" die naar
  `/?tab=voercheck&dier=<publicId>#advies` gaat, waar het dieetdagboek van dat dier direct
  opent.
- Actions: `src/app/(public)/account/page.tsx` uitgebreid; `npm run typecheck` en
  `npm run build` slagen.

## 2026-12-17 (Voercheck: gewicht, portie en dagelijkse minima)

- Findings: De voercheck ("Wat voer je nu?") telde alleen op wat er binnenkwam en toetste
  nutriënten per 100 g DS; het gewicht van het dier en de aangeraden portie ontbraken, en
  tekorten/overschotten stonden niet apart.
- Conclusions: De voercheck krijgt het gewicht van het gekozen dier mee (en voor gasten een
  gewichtveld). De aangeraden portie is de bestaande rauwe portie (25/35 g per kg) omgerekend
  naar ongeveer 177 kcal per 100 g; de werkelijke energie wordt daartegen vergeleken (<85% te
  weinig, 85–115% goed, >115% te veel). De FEDIAF-toets rekent per nutriënt de dagelijkse
  inname en het minimaal nodige per dag uit (norm per 100 g DS × aangeraden kcal / 400), toetst
  daarnaast per 100 g DS en noemt tekorten en overschotten expliciet; onbekend blijft onbekend.
- Actions:
  - `src/lib/advice.ts`: `RAW_MENU_KCAL_PER_100G` en `recommendedDailyKcalFor`.
  - `src/lib/voercheck.ts`: `PortionReport`, `dailyAmount`/`dailyMin` op `FediafRow`,
    portievergelijking en optie `weightKg` op `voercheckTotals`.
  - `src/components/fediaf-table.tsx`: dagelijkse kolommen, tekort/te veel-samenvatting en
    duidelijke scheiding met onbekend.
  - `src/components/voercheck-panel.tsx`, `src/app/(public)/page.tsx`,
    `src/app/voercheck-actions.ts`, `src/app/voercheck/r/[token]/page.tsx`: gewicht van dier
    (en gastveld), portiemelding, verborgen gewicht voor deel-link en weergave op de deelpagina.
  - `README.md`: voercheckuitleg bijgewerkt.
  - Getest: `npm run typecheck` en `npm run build` slagen. Rekenkern: 100 g DARF Vol Regular
    bij 20 kg hond → 395 van 885 kcal (45%, te weinig), eiwit 24 vs min. 46 g (tekort);
    224 g → 885 kcal (goed). Playwright met 12,5 kg hond: portiemelding "Te weinig gevoerd:
    395 kcal (71% van 553 kcal; 313 g rauw)" en FEDIAF-tabel toont tekort eiwit (24 vs min. 29 g).

## 2026-12-17 (Wachtwoord vergeten)

- Findings: De app verstuurt geen e-mail en had geen wachtwoord-resetflow; de enige optie was
  handmatig in de database. Op de inlogpagina ontbrak een "Wachtwoord vergeten?"-link.
- Conclusions: Zonder e-mailkoppeling is een selfservice-tokenlink niet veilig. Daarom vraagt de
  gebruiker op `/wachtwoord-vergeten` een reset aan; de aanvraag wordt in
  `password_reset_requests` vastgelegd (alleen als het account bestaat, met generieke melding).
  De beheerder ziet open aanvragen bovenaan `/beheer/gebruikers`, stelt daar een nieuw wachtwoord
  in en de gebruiker wordt uitgelogd. Wachtwoord wordt met scrypt gehasht; de aanvraag wordt
  afgehandeld.
- Actions:
  - `src/lib/db.ts`: tabel `password_reset_requests` + `createPasswordResetRequest`,
    `listOpenPasswordResetRequests`, `resolvePasswordReset`.
  - `src/app/account-actions.ts`: `requestPasswordResetAction`; `AuthFormState` heeft nu ook
    `success`.
  - `src/app/beheer-actions.ts` (nieuw): `handlePasswordResetAction` (admin-only, minimaal 8
    tekens).
  - `src/app/(public)/wachtwoord-vergeten/page.tsx` (nieuw) en
    `src/components/auth-forms.tsx`: formulier, succesmelding en link "Wachtwoord vergeten?" op
    de inlogpagina.
  - `src/app/(beheer)/beheer/gebruikers/page.tsx`: openstaande aanvragen met formulier om een
    nieuw wachtwoord in te stellen, plus succes/foutmelding.
  - `README.md`: account, beheer, projectstructuur, database en bewust-niet-gedaan bijgewerkt.
  - Getest: `npm run typecheck` en `npm run build` slagen.
