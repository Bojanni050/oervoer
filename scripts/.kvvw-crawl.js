() => {
  if (window.__kvvwRunning) return "al bezig";
  window.__kvvwRunning = true;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const DELAY = 30000;
  const CATEGORIES = [
    ["/c-4015266/bandit-diervoeding/", "Bandit", "HOND"],
    ["/c-4105783/runner/", "Runner", "HOND"],
    ["/c-6643136/tammenga/", "Tammenga", "HOND"],
    ["/c-6281724/carnibest/", "Carnibest", "HOND"],
    ["/c-7637588/nutriment/", "Nutriment", "HOND"],
    ["/c-4015255/alaska/", "Alaska", "HOND"],
    ["/c-4015248/kivo/", "Kivo", "HOND"],
    ["/c-4254225/farm-food/", "Farm Food", "HOND"],
    ["/c-4541139/raw4dogs/", "Raw4Dogs", "HOND"],
    ["/c-4992065/kb-raw-kiezebrink/", "KB-Raw", "HOND"],
    ["/c-4015264/daily-meat/", "Daily Meat", "HOND"],
    ["/c-4851675/darf/", "Darf", "HOND"],
    ["/c-4105890/energique/", "Energique", "HOND"],
    ["/c-6281727/carnibest/", "Carnibest", "KAT"],
    ["/c-4603185/kivo/", "Kivo", "KAT"],
    ["/c-4603190/bandit-diervoeding/", "Bandit", "KAT"],
    ["/c-5499555/kb-raw-kiezebrink/", "KB-Raw", "KAT"],
    ["/c-5499559/daily-meat/", "Daily Meat", "KAT"],
    ["/c-4603199/alaska/", "Alaska", "KAT"],
    ["/c-4990717/darf/", "Darf", "KAT"],
    ["/c-6662600/tammenga/", "Tammenga", "KAT"],
    ["/c-4509693/runner/", "Runner", "HOND"],
    ["/c-5404142/kivo/", "Kivo", "HOND"],
    ["/c-7426936/tammenga/", "Tammenga", "HOND"]
  ];
  const load = (key) => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } };
  const state = load("kvvw-state") || { records: [], done: [], chunk: 0 };
  const done = new Set(state.done);
  const save = () => localStorage.setItem("kvvw-state", JSON.stringify(state));
  const log = (msg) => { localStorage.setItem("kvvw-progress", msg); console.log("kvvw " + msg); };
  const download = (chunkIndex, products) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ chunk: chunkIndex, products })], { type: "application/json" }));
    a.download = "kvvw-chunk-" + chunkIndex + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 120000);
  };
  const get = async (url) => {
    const res = await fetch(url);
    const html = await res.text();
    if (res.status !== 200 || /Just a moment|cf-challenge|challenge-platform/i.test(html.slice(0, 4000))) throw new Error("geblokkeerd " + res.status + " " + url);
    return html;
  };
  const docOf = (html) => new DOMParser().parseFromString(html, "text/html");
  const textOf = (doc) => doc.body ? doc.body.textContent.replace(/\s+/g, " ").trim() : "";
  const parseProduct = (html, meta) => {
    const doc = docOf(html);
    const text = textOf(doc);
    const h1 = doc.querySelector("h1") ? doc.querySelector("h1").textContent.replace(/\s+/g, " ").trim() : "";
    const priceEl = doc.querySelector(".price, .pricetag");
    const stockEl = doc.querySelector(".stock");
    const record = {
      url: meta.url,
      animal: meta.animal,
      category: meta.category,
      brand: meta.brand,
      name: h1,
      price: priceEl ? priceEl.textContent.replace(/\s+/g, " ").trim().slice(0, 40) : "",
      analysisText: "",
      compositionText: "",
      stockText: stockEl ? stockEl.textContent.replace(/\s+/g, " ").trim().slice(0, 120) : "",
      optionsText: Array.from(doc.querySelectorAll("select option")).map((o) => o.textContent.replace(/\s+/g, " ").trim()).filter((t) => /gram|\bkg\b/i.test(t)).join(" | ").slice(0, 400),
      jsonLd: ""
    };
    const ia = text.indexOf("Analyse");
    const is = text.indexOf("Samenstelling");
    if (ia >= 0) record.analysisText = text.slice(ia, ia + 400);
    if (is >= 0) record.compositionText = text.slice(is, is + 900);
    const ld = doc.querySelector('script[type="application/ld+json"]');
    if (ld) record.jsonLd = ld.textContent.replace(/\s+/g, " ").slice(0, 1500);
    return record;
  };
  (async () => {
    try {
      const products = [];
      const index = new Map();
      for (const cat of CATEGORIES) {
        try {
          const doc = docOf(await get(cat[0]));
          for (const a of doc.querySelectorAll("ul.flex-products a.title")) {
            const href = a.getAttribute("href");
            if (!href) continue;
            if (index.has(href)) {
              const known = index.get(href);
              if (known.animal !== cat[2]) known.animal = "BEIDE";
            } else {
              const entry = { url: href, animal: cat[2], category: cat[0], brand: cat[1] };
              index.set(href, entry);
              products.push(entry);
            }
          }
          log("categorie klaar " + cat[1] + " " + cat[2] + ", producten " + products.length);
        } catch (e) {
          log("categorie fout " + cat[0] + ": " + e.message);
        }
        save();
        await sleep(DELAY);
      }
      let pending = [];
      for (const meta of products) {
        if (done.has(meta.url)) continue;
        let html = null;
        for (let attempt = 0; attempt < 3 && html === null; attempt++) {
          try {
            html = await get(meta.url);
          } catch (e) {
            log("poging " + (attempt + 1) + " faalt " + meta.url + ": " + e.message);
            await sleep(60000);
          }
        }
        if (html === null) throw new Error("te vaak geblokkeerd bij " + meta.url);
        const record = parseProduct(html, meta);
        state.records.push(record);
        state.done.push(meta.url);
        done.add(meta.url);
        pending.push(record);
        if (pending.length === 10) {
          download(state.chunk++, pending);
          pending = [];
        }
        save();
        log("product " + done.size + "/" + products.length + " " + record.name.slice(0, 40));
        await sleep(DELAY);
      }
      if (pending.length) download(state.chunk++, pending);
      save();
      log("KLAAR " + state.records.length);
    } catch (e) {
      log("GESTOPT: " + e.message);
    } finally {
      window.__kvvwRunning = false;
    }
  })();
  return "gestart, al binnen: " + state.records.length;
}
