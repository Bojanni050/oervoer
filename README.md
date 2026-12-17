# OerVoer voedingsadvies

Webapp waarmee bezoekers een voedingsadvies voor hun hond of kat maken, en waarmee ze kunnen
narekenen wat hun dier op dit moment binnenkrijgt (de voercheck met een dieetdagboek per dier).
Bezoekers kunnen een account maken om hun dieren (met foto), adviezen en het dagboek te bewaren;
zonder account werkt de wizard ook en houdt elk advies een eigen deelbare link. Gebouwd met Next.js
16, TypeScript, Tailwind CSS 4 en SQLite (via `node:sqlite`, geen native dependency).

De oorspronkelijke repo was een Python 2 / GTK-desktopwizard met een halfaffe Django-port. De
rekenregels voor het advies zijn naar TypeScript vertaald (`src/lib/advice.ts`). De oude mappen
blijven staan als referentie en zijn niet nodig om de app te draaien.

## Snel starten

Vereist Node.js 22 of nieuwer (de app gebruikt de ingebouwde SQLite-module).

```bash
npm install
npm run dev
```

Open <http://localhost:3000> voor de adviesapp en <http://localhost:3000/beheer> voor het
beheer. Bij de eerste start wordt `.data/oervoer.db` aangemaakt; de catalogus wordt daarna
gevuld door de scanner (`npm run catalog:scan`).

Productie:

```bash
npm run build
npm start
```

## Wat de app doet

### Advies (openbaar)

- **Drie stappen** — dier (soort, gewicht, pup/kitten), wensen (waar je dier dol op is, wat het
  niet eet en de voorkeur voor kleine of grote stukken) en stijl (menu-opbouw en pakketgrootte).
- **Direct resultaat** — gram per dag, gram per maaltijd, hoe lang het pakket meegaat en de
  procentuele samenstelling met grammen.
- **Smaakvoorkeur** — kies waar je dier dol op is. Die keuze bepaalt welke producten in de
  boodschappenlijst komen en hoe de grammen over de smaken worden verdeeld.
- **Boodschappenlijst** — bij elk advies horen concrete producten per samenstellingsdeel, met
  winkeltype (supermarkt, slager, visboer of online). Waar mogelijk staat er een echt
  product bij van animalfoodexpress.nl of DARF, met gewicht, prijs en link; ontbreekt dat, dan
  valt de regel terug op een generieke suggestie. Afvinkbaar op papier en printbaar met het
  advies mee.
- **Eigen link** — elk advies wordt opgeslagen en is printbaar via `/advies/<id>`. Handig om
  mee te geven of later terug te zoeken.
- **Account** — registreren met naam, e-mail en een optionele profielfoto. Daarna kun je je
  dieren opslaan met foto, gewicht en wensen, en al je adviezen terugvinden op `/account`.
  Een dier kiezen in de wizard vult de gegevens voor je in.
- **Wachtwoord vergeten** — via de link op de inlogpagina vraag je een nieuw wachtwoord aan.
  De app verstuurt geen automatische e-mail; de beheerder ziet de aanvraag bij Gebruikers in
  beheer, stelt een nieuw wachtwoord in en laat weten hoe je weer kunt inloggen.
- **Uitleg in gewone taal** — de interne pakketnamen zijn vertaald naar wat ze betekenen:
  *meer gemalen*, *meer karkas*, *van beide wat* en *gemengd brok en vlees*.

### Beheer

- **Productcatalogus** — het beheer opent op een productgrid van alle actieve producten:
  kaarten met bron, merk, deel, calcium, fosfor, energie, dier, gewicht, prijs en vocht,
  met een link naar de bronpagina. Je kunt zoeken op naam, merk of alias, filteren per
  catalogusbron en bladeren door de resultaten.
- **Cijfers** — het aantal producten, hoeveel er calcium en energie hebben, en het aantal
  adviezen; daarnaast de laatste catalogusscan.
- **Gebruikers** — tweede tabblad met alle geregistreerde mensen: per account de opgeslagen
  dieren (soort, gewicht, pup, vermijdingen) en de gemaakte adviezen (stijl, pakket, gram per
  dag, datum) met een link naar het advies, plus totalen van mensen, dieren en adviezen.
  Openstaande wachtwoordaanvragen staan bovenaan; de beheerder stelt daar een nieuw wachtwoord
  in (minimaal 8 tekens), waarna de gebruiker wordt uitgelogd en de aanvraag verdwijnt.
- **Geen orders meer** — de orderpagina's, het orderformulier en de orderserveracties zijn
  verwijderd. Alleen het account `bojan@studiovanderheide.nl` met rol `admin` kan bij beheer;
  de Beheer-link is voor andere bezoekers niet zichtbaar.

## Hoe het rekent

Het dagrantsoen is lichaamsgewicht × factor, met 35 gram per kg voor katten en 25 gram per kg
voor honden. Puppy's en kittens krijgen drie maaltijden per dag, volwassen dieren twee. De
aanbevolen pakketgrootte is het kleinste pakket dat ongeveer vier weken meegaat.

De menu-opbouw volgt de originele generator, maar rekent karkas als een deel met bot erin:

| Intern | Voor de bezoeker | Opbouw |
| --- | --- | --- |
| `Gemalen Plus` | Meer gemalen | 15% vis, 7,5% pens (alleen hond), 7,5% orgaan, 15% los bot, rest gemalen vlees |
| `100% OerVoer` | Meer karkas | 15% vis, 7,5% pens (alleen hond), 30% karkas, 7,5% orgaan, 1,5% los bot, rest spiervlees |
| `Combinatie` | Van beide wat | 15% vis, 7,5% pens (alleen hond), 15% karkas, 7,5% orgaan, 8,2% los bot, rest gemalen vlees |
| `Gemengd` | Gemengd brok en vlees | 50% van de energie uit DARF Vol brok (Regular/Kat/Pup), 50% uit het `Combinatie`-menu |

Karkas is geen puur vleesdeel: 45% ervan telt als bot. Daarom zakt het losse bot zodra er
karkas in het menu zit, zodat elke stijl op 15% bot uitkomt — bij `100%` zit dat bot vooral in
het karkas, bij `Gemalen Plus` ligt het los. Pens en orgaan samen zijn ook 15%.

Bij `Gemengd` is het dagrantsoen niet zomaar half-half op gewicht: de helft van de **energie**
komt uit brok en de helft uit het rauwe menu. De grammen worden daarom omgerekend met de
kcal-waarden (brok ~395–462 kcal/100 g, rauw menu ~170 kcal/100 g); de getoonde
pakketgrootte en het aantal dagen gelden voor het rauwe pakket, de brok wordt voor dezelfde
periode meegerekend. Het advies en de boodschappenlijst tonen de brok apart, met de opmerking
om brok en rauw in aparte maaltijden te geven.

Bij het advies worden vis en pens overgeslagen als de bezoeker die uitsluit; de ruimte gaat
naar de overige onderdelen (zonder pens naar orgaan en spiervlees of gemalen vlees). Katten
krijgen standaard geen pens. De percentages worden op één decimaal afgerond en de grammen
daarvan afgeleid, zodat de samenstelling altijd optelt tot 100%.

### Calcium en fosfor

Bij elk advies en elke voercheck wordt het calcium- en fosforgehalte berekend. Bij het advies
gebeurt dat per 100 g voer; de voercheck toetst op **droge stof** (g per 100 g DS), omdat daar
zowel rauw voer (~30% DS) als brok (~90% DS) in voorkomt. Botpercentage is geen maat voor
calcium: in de DARF-catalogus bevat kipnek 0,39% calcium en lamsbot 0,13%, en karkassen lopen op
tot 1,30%. Een menu met veel lam- of rundbot kan dus evenveel "bot" hebben als een menu met
gevogeltebot en toch te weinig calcium leveren.

| bron | waar |
| --- | --- |
| rauwvoerproducten | analyse per product in de catalogus (`catalog_products.calcium` / `.fosfor`) |
| generieke ingrediënten | `data/ingredient-nutrition.csv` (USDA), ingelezen als catalogusbron |
| ontbreekt een waarde | terugval per vleestype in `src/lib/minerals.ts` |

De uitkomst wordt getoetst aan de band van FEDIAF (2025): calcium in g per 100 g droge stof en
per 1000 kcal. Het advies rekent de DS-band om naar g per 100 g voer bij ~30% droge stof; de
voercheck gebruikt de vochtwaarde per product en anders voor rauw voer dezelfde 30%-aanname.
Heeft brok geen vochtwaarde, dan blijft het calciumoordeel "onbekend" in plaats van een
schatting.

| dier | calcium per 100 g voer | calcium per 1000 kcal |
| --- | --- | --- |
| volwassen hond | 0,17 – 0,75 | 1,45 – 6,25 |
| pup (vroege groei, < 14 weken) | 0,30 – 0,48 | 2,50 – 4,00 |
| volwassen kat | vanaf 0,16 | vanaf 1,33 |
| kitten | vanaf 0,30 | vanaf 2,50 |

De calcium/fosfor-verhouding hoort tussen 1:1 en 2:1 te liggen (bij groei tot 1,8:1). Het
advies toont de cijfers naast de samenstelling en de boodschappenlijst toont ze per regel.

De DARF-detailpagina's gebruiken per product andere labels voor dezelfde analyse ("Ruw eiwit",
"Ruw Eiwit", "Ruwe as", "Vezels", "Ruwe celstof", "Energie Kcal / 100g", "Clacium"). Het
importscript trekt die labels gelijk naar één canonieke set met getallen, waardoor de energie
bij 120 van de 130 producten uit de opgave komt. Waar de fabrikant geen energie publiceert
vult het script die aan met de gemodificeerde Atwater-factoren (4/9/4 uit vocht, eiwit, vet,
celstof en as) en markeert dat als `schatting`; op de 97 producten waar beide bekend zijn wijkt
die schatting gemiddeld 7,4% af van de opgave (de EU-factoren 3,5/8,5/3,5 komen op 11,4% uit).
Het advies en de voercheck melden de herkomst erbij. Een bestaande snapshot bijwerken kan
zonder netwerk met `node scripts/import-darf.mjs --normalise-only`.

De omrekening per 1000 kcal lukt alleen als elke regel een energiewaarde heeft. Ontbreekt die
(bij 7 DARF-producten, waaronder lamsbot waarvan de analyse zelf niet sluitend is), dan staat
die regel op "onbekend". Ontbreekt een energiewaarde, dan geldt de terugval per vleestype.

### Smaakvoorkeur vult aan, vervangt niet

Een voorkeur is een voorkeur, geen filter. In de boodschappenlijst van het advies gebeurde dat
wel: met alleen "kip" aangevinkt bestond het hele menu uit kip — karkas, orgaan, spier én bot —
en viel de standaardmix van vier smaken weg. Nu geldt:

- de aangevinkte smaak komt **vooraan** en de standaardmix vult aan tot vier smaken
  (`meatChoicesFor` in `src/lib/shopping.ts`);
- die smaak krijgt **40% van elk deel**, de andere drie verdelen de rest
  (`splitGramsWeighted`, gewicht 2 tegen 1);
- bij twee voorkeuren krijgt elk 33% en de rest 17%.

## DARF-producten

De boodschappenlijst verwijst naar echte producten uit de KVV-catalogus van
animalfoodexpress.nl en de DARF Versvoer-catalogus. Die catalogus wordt met een script ingelezen
en als snapshot in `data/darf-products.json` bewaard.

```bash
node scripts/import-darf.mjs              # 15 categoriepagina's, detailpagina's uit cache
node scripts/import-darf.mjs --refresh    # detailpagina's opnieuw ophalen
node scripts/import-darf.mjs --no-details # alleen kaartdata (snel, zonder ingrediënten)
```

Het script leest per productkaart merk, naam, gewicht en prijs, en haalt van de detailpagina
de ingrediënten, samenstelling en analyse op. Op basis daarvan krijgt elk product een deel:

| Deel | Betekenis |
| --- | --- |
| `heel` | ALRODA Puur van één dier (karkas, spier en orgaan in één product) |
| `pens`, `orgaan`, `bot`, `vis` | Echte losse delen uit de BARF- en ALRODA-lijn |
| `spier`, `karkas`, `gemalen` | Overige losse delen |
| `compleet` | Kant-en-klare KVV-maaltijd; doet niet mee in het advies |
| `vet`, `onbekend` | Niet bruikbaar of niet meer leverbaar |

`shoppingListFor` gebruikt een heel-dierproduct als smaakbasis voor de delen gemalen, karkas
en spier. Pens, orgaan, bot en vis komen uit de losse delen, eerst bij AFE en daarna bij DARF.
Zo blijft de berekende samenstelling leidend en worden er geen complete KVV-maaltijden als
vervanging getoond. Als een product voor een smaak of deel ontbreekt, valt de regel terug op de
generieke catalogus.

Prijzen en gewichten zijn een momentopname van darf.nl. De app toont ze als voorbeeld; de
grammen uit het advies blijven de norm. De detailpagina's worden lokaal gecachet in
`.data/darf-cache` (git-ignored) zodat opnieuw importeren snel gaat.

## KVV-producten (animalfoodexpress.nl)

De boodschappenlijst verwijst naar echte producten. De grootste bron is animalfoodexpress.nl
(AFE): die verkoopt de hele KVV-lijn, hond en kat, van alle merken in het assortiment. De
scanner loopt twee categorieën langs — `/kvv/hond` (14 pagina's) en `/kvv/kat` (7) — en leest
per product de analysedtabel: vocht, eiwit, vet, celstof, as, calcium, fosfor en energie, plus
de samenstelling, het merk, het artikelnummer, de prijs en de voorraad. Het artikelnummer is
het product-id en blijft gelijk als de URL verandert.

Die gegevens gaan twee kanten op: als catalogusbron `afe` de productdatabase in (zodat de
voercheck ze vindt) en als momentopname naar `data/afe-products.json`, waar `src/lib/afe.ts`
de boodschappenlijst mee vult. De scanner schrijft die snapshot zelf aan het eind van een
volledige run.

AFE verving de Alaska-snapshot van versvoer.nl: dezelfde producten, per worst 0,70 tot 1,55
euro goedkoper, en zeven producten meer (de 400-grams varianten en twee Complete-dozen). De
bron `versvoer` staat nog in de database maar is op inactief gezet, zodat oude rijen de
zoekresultaten niet vervuilen.

| Deel | Betekenis |
| --- | --- |
| `heel` | Pure-lijn van één dier: spiervlees, bot en orgaan in één worst, aanvullend voer net als ALRODA Puur |
| `pens`, `orgaan`, `bot`, `vis`, `spier`, `karkas`, `gemalen` | Losse delen, voor zover de winkel ze zo verkoopt |
| `compleet` | Kant-en-klare KVV-maaltijd; doet niet mee in het advies |

De selectie per regel is:

1. een AFE-product voor dat deel, bij voorkeur van dezelfde smaak en hetzelfde dier (hond
   krijgt geen kat-product en andersom);
2. anders het DARF-product;
3. anders de generieke catalogus.

Voor gemalen, karkas en spier is dat een Pure-worst van dezelfde smaak: de smaak klopt dan en
de berekende samenstelling blijft leidend. De visregel pakt een visproduct van AFE als de
bezoeker zalm of vis als voorkeur koos. Complete KVV-maaltijden doen niet mee, want de wizard
stelt bot, orgaan en vitaminen zelf samen en een complete mix zou dat dubbel toevoegen.

In de praktijk verkoopt AFE vooral complete mixen: van de 176 producten zijn er 146 compleet. Los
levert de winkel de Pure-lijn (10), visdelen (13), pens (4), een orgaanmix (1) en twee
spiermixen. Bot, karkas en gemalen vlees staan er niet als los product, dus die regels komen uit
DARF of uit de generieke lijst. Een los deel van AFE moet dezelfde smaak hebben als de regel;
zonder die eis zou de orgaanmix van kip ook voor rund, lam en eend op de lijst komen.

De analyse van elk product (calcium, fosfor en energie per 100 g) gaat mee de boodschappenlijst
in, net als bij DARF. Zo telt de calciumtoets met de waarde van het product dat daadwerkelijk op
de lijst staat. De lijst kiest de grootste verpakking die binnen de grammen past en anders de
kleinste.

## KVV-producten (kvvwebwinkel.nl)

animalfoodexpress.nl is niet de enige KVV-winkel. kvvwebwinkel.nl verkoopt vers vlees voor hond
en kat van 21 merken (Bandit, Runner, Tammenga, Carnibest, Nutriment, Alaska, Kivo, Farm Food,
Raw4Dogs, KB-Raw, Daily Meat, Darf, Energique, …) plus houdbaar vlees. Die site staat achter een
Cloudflare-challenge, dus een gewone HTTP-request van de scanner komt er niet door: de crawl
draait in een echte browser.

`scripts/.kvvw-crawl.js` loopt de 24 categoriepagina's langs en daarna elke productpagina, met
30 seconden tussen de requests (de crawl-delay die robots.txt vraagt) en bewaart per product de
analyse, de samenstelling, de prijs en de JSON-LD. Elke 10 producten downloadt de pagina een
chunk met de ruwe gegevens; de chunks landen in `.data/kvvw/` (git-ignored). Een crawl over
ongeveer 285 producten duurt daardoor meer dan twee uur. De crawl is herstartbaar: wat al klaar
is staat in `localStorage` en wordt overgeslagen.

Na een crawl leest de scanner de chunks in:

```bash
npm run catalog:scan -- --source=kvvw --import-chunks              # ruwe chunks invoeren
npm run catalog:scan -- --source=kvvw --import-chunks --complete   # + afschrijven en snapshot
```

Zonder `--complete` worden alleen nieuwe en gewijzigde producten bijgewerkt; met `--complete`
worden gemiste producten afgeschreven en wordt `data/kvvw-products.json` opnieuw geschreven.
Die vlag mag pas als de crawl helemaal klaar is, anders valt een half ingelezen assortiment uit
de boodschappenlijst. `src/lib/kvvw.ts` leest die snapshot, net zoals `src/lib/afe.ts` die van
AFE leest. Houdbaar vlees komt wel in de catalogus maar niet in de boodschappenlijst, want dat
zijn geen verse delen.

## Voercheck en dieetdagboek

Naast het advies ("wat heeft je dier nodig") is er de voercheck: het baasje voert in wat het dier
op dit moment eet en de app telt op wat daarvan binnenkomt. Te vinden als tab boven de wizard op
de homepage (`/?tab=voercheck`).

- **Invoer** — zoeken in de catalogus (`/api/catalog/search`), grammen invullen, regels toevoegen.
  Rauw voer en brok (o.a. DARF Vol) kunnen door elkaar; brok staat als `part = brok` in de
  catalogus en krijgt de zoekaliassen `brok`, `brokken`, `brokvoer` en `droogvoer`.
  Per regel staat de herkomst: `catalogus`, `USDA` of `eigen opgave`.
- **Uitkomst** — totaal gram, droge stof, calcium en fosfor per 100 g droge stof, Ca:P, energie,
  eiwit en vet, en het oordeel tegen de band van dat dier. Dezelfde rekenkern als het advies
  (`src/lib/minerals.ts`), dus geen tweede waarheid over calcium.
- **Portie** — het gewicht van het gekozen dier (of een gastgewicht) bepaalt de aangeraden
  rauwe portie en energie (`dailyGramsFor` en 177 kcal/100 g rauw menu). De check vergelijkt de
  werkelijk gevoerde energie: onder 85% is "te weinig", boven 115% is "te veel", daartussen
  "goed". Ontbreekt een energiewaarde, dan blijft de portie onbekend.
- **Volledige FEDIAF-toets** — `src/lib/fediaf.ts` bevat de FEDIAF 2025-tabellen (hond/kat,
  volwassen/pup) per 100 g DS: eiwit, vet, aminozuren, vetzuren, mineralen en vitaminen. De
  voercheck toont per nutriënt de dagelijkse inname, het dagelijkse minimum op basis van de
  aangeraden energie en de toets per 100 g DS, en noemt tekorten en overschotten apart. Elk
  nutriënt dat voor alle regels bekend is wordt getoetst; de rest staat expliciet op `onbekend`
  en telt nooit als nul, tekort of "compleet". Bij aanwezigheid van brok gelden de
  droge-voedingminima voor seleen en taurine.
- **Bewaren** — per dier en per dag in `diet_items`, met de waarden van dat moment (een latere
  cataloguswijziging verandert het verleden niet). Het dagboek staat onder de check.
- **Delen** — een momentopname met een eigen, niet te raden link (`/voercheck/r/<token>`, tabel
  `diet_reports`), zodat een klant het met de dierenarts kan delen.
- **Toon** — feitelijk, met één regel "overleg met je dierenarts"; geen diagnose en geen claim.

### Generieke ingrediënten (USDA)

De catalogus bevat de producten van de rauwvoerleveranciers; wat een baasje bij de slager of
supermarkt haalt staat daar niet in. Daarvoor is er `data/ingredient-nutrition.csv` met 40
ingrediënten (kipfilet, rundergehakt, runderlever, zalm, ei, wortel, rijst, olie, …), met per regel
de gebruikte USDA-regel zodat elk cijfer herleidbaar is.

```bash
# eenmalig: CSV opnieuw maken uit de USDA SR Legacy bulk-CSV
python3 scripts/maak-ingredienten.py /pad/naar/FoodData_Central_sr_legacy_food_csv_2018-04.zip
# en in de catalogus zetten
npm run catalog:scan -- --source=usda
```

Bron: USDA FoodData Central, SR Legacy (2018), publiek domein; calcium en fosfor omgerekend van mg
naar g per 100 g. NEVO (RIVM) is de Nederlandse aanvulling, maar dat bestand komt via een formulier
vrij — de bron staat al klaar in `catalog_sources`.

## Catalogus

De catalogus is de productdatabase waar de app voedingswaarden uit haalt: welke producten
bestaan er, wat zit erin, en wat is de analyse. Hij wordt gevuld door een scanner die de bron
bijhoudt en is de bron voor het zoekveld van de voercheck.

**Bronnen.** `darf.nl`, `animalfoodexpress.nl`, `kvvwebwinkel.nl`, `jumbo.com` en
`Open Pet Food Facts` zijn de bronnen die de scanner bijhoudt. Darf levert 246 productpagina's
via de sitemap, tegen de 130 die de oude import via vijftien categoriepagina's ophaalde. AFE
verkoopt de hele KVV-lijn en heeft geen sitemap die we mogen volgen; de scanner pagineert
daarom de categorieën `/kvv/hond` en `/kvv/kat` (samen ongeveer 240 producten).
kvvwebwinkel.nl staat achter Cloudflare en wordt daarom via een browsercrawl binnengehaald (zie
KVV-producten hierboven). `versvoer.nl` was de vorige KVV-bron en staat op inactief.

Jumbo levert 90 droogvoerproducten via de categorieën `droogvoer-hond` en `droogvoer-kat`
(gepagineerd met `?offSet=24`); alleen analytische bestanddelen gaan mee, toegevoegde vitaminen
zijn geen totaalgehalte en blijven eruit. Open Pet Food Facts (ODbL) wordt ingelezen uit de
nachtelijke JSONL-export; alleen Nederlandse droogvoerproducten voor hond/kat komen erin. OPFF
is vrijwilligersdata: ontbrekende analyses blijven leeg en tellen in de voercheck als onbekend.
Dezelfde scanner kan later NEVO (RIVM) en USDA FoodData Central als dataset inlezen en Bo's
eigen producten als handmatige bron; die bronnen staan al in `catalog_sources`.

**Bijhouden.**

```bash
npm run catalog:scan                     # hele darf-sitemap langs (≈10 min, 1,5 s per pagina)
npm run catalog:scan -- --source=afe     # de KVV-categorieën van animalfoodexpress.nl
npm run catalog:scan -- --source=kvvw --import-chunks  # chunks van kvvwebwinkel.nl invoeren
npm run catalog:scan -- --source=jumbo   # droogvoer hond/kat bij jumbo.com (≈90 producten)
npm run catalog:opff-download            # OPFF-export ophalen naar .data/opff-products.jsonl.gz
npm run catalog:scan -- --source=opff --file=.data/opff-products.jsonl.gz
npm run catalog:scan -- --limit 20       # eerste 20 (proefrun)
npm run catalog:scan -- --only=<slug>    # één product opnieuw
npm run catalog:scan -- --import-snapshot  # bestaande data/darf-products.json inlezen
npm run catalog:scan -- --dry-run        # laten zien wat er zou gebeuren
npm run catalog:stats                    # stand: aantallen en laatste run
npm run catalog:pending                  # wijzigingen die op goedkeuring wachten
npm run catalog:scan -- --approve 12     # goedkeuren (of --reject 12)
```

**Wat de scanner wel en niet doet.** Hij leest `robots.txt` (darf.nl staat alles toe), wacht
1,5 s tussen verzoeken, gebruikt een herkenbare user-agent en probeert een mislukte pagina
drie keer opnieuw. Elke wijziging wordt per veld in `catalog_changes` vastgelegd. Een nieuwe
waarde voor calcium, fosfor of energie wordt overgenomen als de afwijking ≤ 10% is; is die
groter, dan blijft de oude waarde staan en wacht de nieuwe op goedkeuring. Een getal wordt
nooit met leeg overschreven, en een product dat uit de sitemap verdwijnt gaat pas na drie
gemiste runs op inactief. Doorverwijzingen (darf.nl stuurt korte slugs door naar de volledige
productpagina) worden op de canonieke slug geschreven en de korte slug wordt een alias, zodat
er geen dubbele producten ontstaan.

**Zoeken.** `GET /api/catalog/search?q=kipnek` geeft producten met calcium, fosfor, energie en
de herkomst (`opgave`, of leeg als de bron niets noemt). Elk woord uit de zoekterm moet in de
naam of een alias voorkomen, dus "kip nek" en "alroda geit" werken ook.

De scanner draait op de server als systemd-timer `oervoer-catalog.timer` (wekelijks, zondag
03:30 met spreiding, als gebruiker `espenvdh`). Handmatig dezelfde run starten:

```bash
sudo systemctl start oervoer-catalog.service
journalctl -u oervoer-catalog.service -n 20
```

De units hieronder staan ook echt zo op de server:

```ini
# /etc/systemd/system/oervoer-catalog.service
[Unit]
Description=OerVoer catalogus bijwerken
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
User=espenvdh
Group=psacln
WorkingDirectory=/var/www/vhosts/studiovanderheide.nl/oer.studiovanderheide.nl/app
Environment=HOME=/var/www/vhosts/studiovanderheide.nl
Environment=NODE_ENV=production
Environment=NEXT_TELEMETRY_DISABLED=1
Environment=PATH=/opt/plesk/node/22/bin:/usr/local/bin:/usr/bin:/bin
ExecStart=/opt/plesk/node/22/bin/node scripts/catalog-scan.mjs --quiet
# Ook de generieke ingrediënten (USDA) bijwerken.
ExecStart=/opt/plesk/node/22/bin/node scripts/catalog-scan.mjs --source=usda --quiet
# AFE-crawl: de KVV-producten van animalfoodexpress.nl.
ExecStart=/opt/plesk/node/22/bin/node scripts/catalog-scan.mjs --source=afe --quiet
# Jumbo droogvoer en Open Pet Food Facts (eerst de export verversen).
ExecStart=/opt/plesk/node/22/bin/node scripts/catalog-scan.mjs --source=jumbo --quiet
ExecStart=/opt/plesk/node/22/bin/node scripts/fetch-opff.mjs --quiet
ExecStart=/opt/plesk/node/22/bin/node scripts/catalog-scan.mjs --source=opff --quiet
Nice=10
IOSchedulingClass=idle

# /etc/systemd/system/oervoer-catalog.timer
[Unit]
Description=Wekelijks de OerVoer-catalogus bijwerken

[Timer]
OnCalendar=Sun 03:30
Persistent=true
RandomizedDelaySec=1800
Unit=oervoer-catalog.service

[Install]
WantedBy=timers.target
```

De timer draait dus wekelijks achter elkaar: DARF, USDA, AFE, Jumbo, OPFF-export
verversen en OPFF inlezen. De OPFF-export is ongeveer 20 MB en wordt atomair vervangen;
mislukt de download, dan blijft de vorige export staan en gaat de run daarmee verder.

## Projectstructuur

```
src/
  app/
    (public)/
      page.tsx               advieswizard en uitleg
      advies/[id]/page.tsx   printbaar advies
      inloggen/page.tsx      inloggen
      wachtwoord-vergeten/page.tsx  wachtwoordaanvraag versturen
      registreren/page.tsx   account aanmaken
      account/page.tsx       profiel, dieren en adviezen
      account/dieren/        dier toevoegen en bewerken
      layout.tsx             publieke header en footer
      not-found.tsx
    foto/[id]/route.ts       foto's uit de database
    (beheer)/beheer/
      page.tsx               productcatalogus (grid, zoeken, bronfilter, paginering)
      gebruikers/page.tsx    geregistreerde mensen met dieren en adviezen
      layout.tsx             sidebar
    actions.ts               server action (advies opslaan)
    beheer-actions.ts        server action (wachtwoordaanvraag afhandelen)
    voercheck-actions.ts     server actions (dagboek, deel-link)
    account-actions.ts       server actions (registreren, inloggen, wachtwoord vergeten, dieren, profiel)
  components/                wizard, voercheck, fediaf-tabel, formulieren, printknop, foto-upload, UI
  lib/
    advice.ts                dagrantsoen en menu-opbouw voor het advies
    shopping.ts              boodschappenlijst per smaak, met AFE, DARF en fallback
    darf.ts                  DARF-producten kiezen per samenstellingsdeel
    afe.ts                   KVV-producten van animalfoodexpress.nl kiezen per deel
    kvvw.ts                  KVV-producten van kvvwebwinkel.nl kiezen per deel
    kvv-source.ts            gedeelde KVV-selectie (verpakking, deel, smaak, mineralen)
    catalog.ts               catalogus: schema, zoeken, productgrid, statistieken, wijzigingen
    auth.ts                  wachtwoorden, sessies en cookie
    photo.ts                 uploadvalidatie en opslag als BLOB
    db.ts                    SQLite-schema en queries (adviezen, dieren, dagboek, accounts)
    globals.ts               constanten uit globals.py
    minerals.ts              calciumbanden, terugvalwaarden en de mineralenberekening
    fediaf.ts                FEDIAF 2025-nutriënten en -normen per 100 g droge stof
    voercheck.ts             voercheck: droge stof, mineralen en volledige FEDIAF-toets
    csv.ts                   CSV-parser/exporter
scripts/import-darf.mjs      DARF-catalogus scrapen naar de JSON-snapshot
scripts/catalog-scan.mjs     catalogus bijhouden (sitemap, categorieën, wijzigingen, goedkeuring)
scripts/fetch-opff.mjs       Open Pet Food Facts-export atomair downloaden
scripts/lib/darf-parse.mjs   DARF-pagina's lezen (cheerio) en producten afleiden
scripts/lib/afe-parse.mjs    AFE-pagina's lezen (cheerio) en producten afleiden
scripts/lib/kvvw-parse.mjs   kvvwebwinkel-chunks lezen en producten afleiden
scripts/lib/jumbo-parse.mjs  Jumbo-droogvoerpagina's lezen (voedingswaardentabel)
scripts/lib/opff-parse.mjs   Open Pet Food Facts-export lezen en filteren
scripts/.kvvw-crawl.js       browsercrawl van kvvwebwinkel.nl (30 s per request)
scripts/.kvvw-send.sh        de crawl naar de browser sturen (base64-stukjes)
scripts/set-admin.mjs        account promoveren tot beheerder
db/catalog.sql               opbouw van de catalogustabellen (app én scanner)
data/darf-products.json      snapshot van de DARF-producten voor de app
data/afe-products.json       snapshot van de KVV-producten voor de app
data/kvvw-products.json      snapshot van de kvvwebwinkel-producten voor de app
oervoer/, gtk/               originele Python 2 / GTK-app (archief)
data/                        DARF-snapshot en archiefbestanden
oervoer-django/              originele Django-poging (archief)
```

## Database

De SQLite-database staat in `.data/oervoer.db` en is git-ignored. Verwijder het bestand om
opnieuw te beginnen; de volgende start maakt de tabellen opnieuw aan (de catalogus moet daarna
opnieuw gescand worden).

De tabellen zijn `advices`, `users`, `pets`, `sessions`, `password_reset_requests`, `photos`,
`diet_items`, `diet_reports` en de catalogustabellen `catalog_sources`, `catalog_products`, `catalog_runs`,
`catalog_changes` en `catalog_aliases`. De tabel `orders` is niet langer onderdeel van het schema
en wordt niet meer gebruikt; in bestaande databases kan hij met oude rijen blijven staan, net als
de oude tabellen `products`, `picklists` en `shop_products`. In `advices.likes` staan de gekozen
smaken; `users.role` en het e-mailadres bepalen wie beheer mag openen. Een advies bewaart de
volledige uitkomst en het dagboek bewaart per regel
de voedingswaarden van dat moment, zodat printen en terugkijken altijd hetzelfde resultaat geven
als de catalogus of de rekenregels daarna veranderen. Een advies van een ingelogde bezoeker verwijst naar het
account en, indien gekozen, naar het opgeslagen dier.

Wachtwoorden worden met scrypt gehasht; de sessiecookie is httpOnly en bevat alleen een token
waarvan de hash in de database staat. Profielfoto's worden verkleind tot maximaal 720 px en als
BLOB in SQLite bewaard. Ze zijn bereikbaar via `/foto/<id>` met een willekeurige id, zodat ze
niet te raden zijn maar wel op een gedeeld advies kunnen worden getoond.

## Deployment

De app draait op de Plesk-server van Strato als subdomein van `studiovanderheide.nl`:

- **URL:** https://oer.studiovanderheide.nl
- **App-map:** `/var/www/vhosts/studiovanderheide.nl/oer.studiovanderheide.nl/app`
- **Node:** `/opt/plesk/node/22/bin/node` (Plesk-node 22)
- **Proces:** systemd-unit `oervoer`, geluisterd op `127.0.0.1:4310`
- **Proxy:** Plesk-nginx (80/443) → Node. De regel staat in
  `/var/www/vhosts/system/oer.studiovanderheide.nl/conf/vhost_nginx.conf`.

`/beheer` is alleen toegankelijk voor het account `bojan@studiovanderheide.nl` met rol `admin`
(`isAdminAccount` in `src/lib/auth.ts`); andere accounts, ook met rol `admin`, worden naar
`/account?fout=geen-toegang` gestuurd. Uitgelogde bezoekers gaan naar `/inloggen` en de
Beheer-link in de navigatie is alleen voor dat account zichtbaar. Een account de admin-rol geven
doe je op de server:

```bash
cd /var/www/vhosts/studiovanderheide.nl/oer.studiovanderheide.nl/app
npm run admin -- iemand@voorbeeld.nl
```

Het account moet zich eerst via de site hebben geregistreerd. De rol staat in `users.role`;
er wordt bewust geen eerste gebruiker automatisch admin gemaakt.

### Bijwerken

```bash
cd /var/www/vhosts/studiovanderheide.nl/oer.studiovanderheide.nl/app
runuser -u espenvdh -- git pull
runuser -u espenvdh -- env -C "$PWD" HOME=/var/www/vhosts/studiovanderheide.nl \
  PATH=/opt/plesk/node/22/bin:/usr/local/bin:/usr/bin:/bin npm ci --include=dev
runuser -u espenvdh -- env -C "$PWD" HOME=/var/www/vhosts/studiovanderheide.nl \
  PATH=/opt/plesk/node/22/bin:/usr/local/bin:/usr/bin:/bin npm run build
systemctl restart oervoer
```

`--include=dev` is nodig: zonder de devDependencies wordt Tailwind niet gebouwd. De `env -C`
voorkomt dat npm in de subscription-root terechtkomt en PostCSS zijn plugin niet vindt.

### Backup

De database staat in `.data/oervoer.db` (WAL-modus). Een consistente kopie maak je met
`sqlite3 ... ".backup ..."`; gewoon `cp` is niet betrouwbaar zolang de app schrijft.

Op de server draait daarvoor een dagelijkse cron:

- **Script:** `/usr/local/sbin/oervoer-backup.sh`
- **Cron:** `/etc/cron.d/oervoer-backup`, elke dag om 03:15
- **Bestemming:** `/root/backups/oervoer-YYYY-MM-DD.db` (14 dagen bewaard)
- **Log:** `/var/log/oervoer-backup.log`

Het script controleert na het kopiëren de integriteit en verwijdert daarna pas de oude
backups. Handmatig een extra backup maken kan met:

```bash
/usr/local/sbin/oervoer-backup.sh
```

## Bewust niet gedaan

- De berekening blijft bij grammen en verhoudingen. De boodschappenlijst noemt concrete
  DARF-producten als voorbeeld, maar dat is een momentopname van de webshop en geen
  onderdeel van de rekenregels. De slagerij gebruikt voor de picklijst nog steeds de eigen
  voorraad.
- Het advies is een berekening, geen medisch advies. Bij puppy's, kittens en dieren met een
  aandoening staat een waarschuwing om met de dierenarts te overleggen.
- Accounts zijn bewust eenvoudig: geen e-mailverificatie, automatische e-mail-reset of inloggen
  via een externe provider. Een vergeten wachtwoord gaat via een aanvraag op de inlogpagina die
  de beheerder in beheer afhandelt.
- De originele brieven (de begeleidende brief per pakkettype) en de Magento-import zijn nog
  niet overgezet. De briefteksten staan in `data/brief*.txt` en de Django-templates in
  `oervoer-django/oervoer/src/wizard/templates/`.
