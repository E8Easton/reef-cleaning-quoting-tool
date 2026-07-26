import { Store } from "./store.js";
import { parseRequest, resetScopeForParse } from "./parse-request.js";

const C = {
  blue: ["#d3e3fb", "#3f6fae", "#1d3f6b"],
  mint: ["#c5eed2", "#2f8f5c", "#175236"],
  lav: ["#ddcefa", "#6146ad", "#38246e"],
  peach: ["#fde0ab", "#a8741a", "#664408"],
  pink: ["#fbcedd", "#b04a70", "#6d2743"],
  coral: ["#ffd6d1", "#d64b41", "#8d2a22"],
  sky: ["#cdeaf3", "#2c7f95", "#14505f"],
};
const cvars = (k) => `--c:${C[k][0]};--cb:${C[k][1]};--cd:${C[k][2]}`;

const INDUSTRY = [
  { id: "res", name: "Residential", d: "Homes and apartments", col: "blue" },
  { id: "com", name: "Commercial", d: "Offices and facilities", col: "peach" },
];
const SERVICES = [
  { id: "standard", name: "Standard clean", d: "Routine upkeep", mult: 1.0, col: "sky" },
  { id: "deep", name: "Deep clean", d: "First visit or buildup", mult: 1.6, col: "mint" },
  { id: "movein", name: "Move-in clean", d: "Empty home", mult: 1.5, col: "lav" },
  { id: "moveout", name: "Move-out clean", d: "Deposit standard", mult: 1.75, col: "peach" },
  { id: "hourly", name: "Hourly rate", d: "Billed by the hour", mult: 1.0, col: "pink", hourly: true },
];
const FREQ = [
  { id: "once", name: "One-time", disc: 0, col: "coral" },
  { id: "week", name: "Weekly", disc: 0.2, col: "mint" },
  { id: "biweek", name: "Every 2 weeks", disc: 0.15, col: "lav" },
  { id: "month", name: "Monthly", disc: 0.1, col: "peach" },
];
const ACCESS = [
  { id: "home", name: "Someone will be home", d: "No key handling needed", col: "mint" },
  { id: "inside", name: "Key will be inside", d: "Lockbox or hidden key", col: "sky" },
  { id: "keep", name: "Provider keeps key", d: "Recurring clients only", col: "lav" },
];
const EXTRAS = [
  { id: "oven", name: "Inside oven", p: 35, h: 0.5 },
  { id: "fridge", name: "Inside fridge", p: 35, h: 0.5 },
  { id: "cabinets", name: "Inside cabinets", p: 40, h: 0.6 },
  { id: "kitchen", name: "Deep kitchen", p: 45, h: 0.7 },
  { id: "blinds", name: "Inside blinds", p: 40, h: 0.6 },
  { id: "windows", name: "Windows + tracks", p: 50, h: 0.8 },
  { id: "pets", name: "I have pets", p: 15, h: 0.2 },
  { id: "garage", name: "Garage", p: 50, h: 0.8 },
  { id: "patio", name: "Patio", p: 35, h: 0.5 },
  { id: "dishes", name: "Load dishwasher", p: 10, h: 0.15 },
];
const LOCATIONS = [
  { n: "Lincoln", z: "NE", lat: 40.8136, lng: -96.7026 },
  { n: "Waverly", z: "NE", lat: 40.9169, lng: -96.53 },
  { n: "Hickman", z: "NE", lat: 40.6222, lng: -96.6289 },
  { n: "Eagle", z: "NE", lat: 40.8194, lng: -96.4306 },
  { n: "Crete", z: "NE", lat: 40.6283, lng: -96.9614 },
  { n: "Seward", z: "NE", lat: 40.9069, lng: -97.0994 },
  { n: "Roca", z: "NE", lat: 40.6717, lng: -96.6642 },
  { n: "Denton", z: "NE", lat: 40.7386, lng: -96.8511 },
  { n: "Malcolm", z: "NE", lat: 40.9014, lng: -96.8567 },
  { n: "Bennet", z: "NE", lat: 40.6717, lng: -96.5075 },
  { n: "Ashland", z: "NE", lat: 41.0389, lng: -96.3683 },
  { n: "Milford", z: "NE", lat: 40.7742, lng: -97.0522 },
];
const COUNTS = [
  { k: "beds", n: "Bedrooms", s: "", min: 0, max: 12, def: 0 },
  { k: "baths", n: "Bathrooms", s: "Full baths only", min: 0, max: 10, def: 0 },
  { k: "half", n: "Half baths", s: "Toilet and sink", min: 0, max: 8, def: 0 },
];
const BLANK = {
  industry: null,
  svc: null,
  svcCustom: "",
  freq: null,
  beds: 0,
  baths: 0,
  half: 0,
  sqft: 0,
  basement: false,
  hours: 3,
  crew: 1,
  access: null,
};

const PRICING_IDS = [
  "pBase",
  "pBed",
  "pBath",
  "pHalf",
  "pSq",
  "pBasement",
  "pHourly",
  "cWage",
  "cBurden",
  "cSup",
  "cDrive",
  "cFees",
];

const S = { loc: null, ...BLANK, extras: new Set() };
let quotes = [];

const $ = (id) => document.getElementById(id);
const v = (id) => parseFloat($(id).value) || 0;
const money = (n) => "$" + Math.round(n).toLocaleString();

function resolveSvc(st = S) {
  if (!st.svc) return null;
  if (st.svc === "custom") {
    const name = (st.svcCustom || "").trim() || "Custom service";
    return { id: "custom", name, d: "", mult: 1.0, hourly: false, col: "pink" };
  }
  return SERVICES.find((s) => s.id === st.svc) || null;
}

function resolveFreq(st = S) {
  if (!st.freq) return null;
  return FREQ.find((f) => f.id === st.freq) || null;
}

function isEmpty() {
  const svc = resolveSvc();
  if (!svc) return true;
  if (svc.hourly) return false;
  return S.beds === 0 && S.baths === 0 && S.half === 0 && !S.sqft && !S.basement && S.extras.size === 0;
}

function calc() {
  const svc = resolveSvc();
  const fq = resolveFreq();
  if (!svc || !fq) {
    return {
      sub: 0,
      total: 0,
      disc: 0,
      hours: 0,
      cleaner: 0,
      profit: 0,
      margin: 0,
      svc,
      fq,
      empty: true,
    };
  }
  if (isEmpty()) {
    return { sub: 0, total: 0, disc: 0, hours: 0, cleaner: 0, profit: 0, margin: 0, svc, fq, empty: true };
  }
  let sub = 0;
  let hrs = 0;
  if (svc.hourly) {
    const rate = v("pHourly");
    sub = rate * S.hours * S.crew;
    hrs = S.hours;
  } else {
    const sqUnits = Math.max(0, Math.ceil((S.sqft - 1000) / 500));
    let core =
      v("pBase") + S.beds * v("pBed") + S.baths * v("pBath") + S.half * v("pHalf") + sqUnits * v("pSq");
    if (S.basement) core += v("pBasement");
    core *= svc.mult;
    sub = core;
    hrs =
      (1.0 +
        S.beds * 0.35 +
        S.baths * 0.45 +
        S.half * 0.2 +
        (S.basement ? 0.5 : 0) +
        Math.max(0, (S.sqft - 1000) / 1200)) *
      svc.mult;
  }
  EXTRAS.forEach((e) => {
    if (S.extras.has(e.id)) {
      sub += e.p;
      hrs += e.h;
    }
  });
  const disc = svc.hourly ? 0 : fq.disc;
  const total = Math.round(sub * (1 - disc));
  const cleaner = (hrs + v("cDrive")) * v("cWage") * (svc.hourly && S.crew > 1 ? S.crew : 1);
  const labor = cleaner * (1 + v("cBurden") / 100);
  const profit = total - labor - v("cSup") - total * (v("cFees") / 100);
  return {
    sub: Math.round(sub),
    total,
    disc,
    hours: hrs,
    cleaner,
    profit,
    margin: total ? profit / total : 0,
    svc,
    fq,
  };
}

function render() {
  const r = calc();
  const svc = r.svc;
  $("scopeSec").style.display = svc && svc.hourly ? "none" : "";
  $("hourlySec").style.display = svc && svc.hourly ? "" : "none";

  const ind = S.industry ? INDUSTRY.find((i) => i.id === S.industry) : null;
  const rows = [
    ["Location", S.loc ? S.loc.n + ", " + S.loc.z : "—"],
    ["Industry", ind ? ind.name : "—"],
    ["Service", svc ? svc.name : "—"],
  ];
  if (svc && !svc.hourly && r.fq) rows.push(["Frequency", r.fq.name]);
  if (svc && svc.hourly) {
    rows.push(["Hours", S.hours], ["Cleaners", S.crew]);
  } else if (svc) {
    rows.push(
      ["Bedrooms", S.beds],
      ["Bathrooms", S.baths],
      ["Half baths", S.half],
      ["Square footage", (+S.sqft).toLocaleString()],
      ["Basement", S.basement ? "Yes" : "No"]
    );
  }
  let h = rows
    .map(([k, val]) => `<div class="sum-row"><span class="k">${k}</span><span class="v">${val}</span></div>`)
    .join("");
  const ex = EXTRAS.filter((e) => S.extras.has(e.id));
  if (ex.length) {
    h +=
      '<div class="sum-div"></div>' +
      ex.map((e) => `<div class="sum-row item"><span class="k">${e.name}</span><span class="v">+${money(e.p)}</span></div>`).join("");
  }
  if (r.disc && r.fq) {
    h +=
      '<div class="sum-div"></div>' +
      `<div class="sum-row sub"><span class="k">Subtotal</span><span class="v">${money(r.sub)}</span></div>` +
      `<div class="sum-row disc"><span class="k">${r.fq.name} discount</span><span class="v">−${Math.round(r.disc * 100)}%</span></div>`;
  }
  $("sum").innerHTML = h;

  $("total").textContent = money(r.total);
  $("mTotal").textContent = money(r.total);
  $("was").textContent = r.disc ? money(r.sub) : "";
  $("per").textContent = r.empty
    ? svc
      ? "Add home details to price it"
      : "Choose service and frequency to price"
    : svc && svc.hourly
      ? "Flat, billed hourly"
      : r.disc
        ? "Per visit"
        : "One-time total";
  $("mPay").textContent = money(r.cleaner);
  $("mProfit").textContent = money(r.profit);
  const mm = $("mMargin");
  mm.textContent = Math.round(r.margin * 100) + "%";
  mm.className = "v " + (r.margin < 0.3 ? "bad" : r.margin < 0.4 ? "warn" : "good");
  $("mHours").textContent = r.hours.toFixed(1) + "h";

  if (document.activeElement !== $("sqNum")) $("sqNum").value = S.sqft ? S.sqft : "";
  $("sqft").value = S.sqft ? Math.min(7000, Math.max(400, S.sqft)) : 400;
  paintExtras();
  paintChoiceTiles();
  COUNTS.forEach((c) => {
    const el = $("v_" + c.k);
    if (el) el.textContent = S[c.k];
  });
  $("vHours").textContent = S.hours;
  $("vCrew").textContent = S.crew;
  document.querySelectorAll(".stp button").forEach((b) => {
    const k = b.dataset.k;
    const d = +b.dataset.d;
    const cfg = COUNTS.find((c) => c.k === k);
    const min = cfg ? cfg.min : 1;
    const max = cfg ? cfg.max : k === "crew" ? 4 : 12;
    b.disabled = (d < 0 && S[k] <= min) || (d > 0 && S[k] >= max);
  });
  let w = "";
  if (r.margin < 0.3 && r.total > 0) {
    w +=
      '<div class="warnb">This quote keeps under 30% margin. After ads and insurance that is close to working for free.</div>';
  }
  if (v("cBurden") === 0) {
    w +=
      '<div class="warnb">Payroll burden is zero. That only holds for true 1099 contractors — W-2 needs 15–22%.</div>';
  }
  $("warns").innerHTML = w;
  refreshMsg();
  if (layoutMode === "cards") updateCardStep(cardStep);
}

function paintIndustry() {
  $("industry").innerHTML = INDUSTRY.map(
    (i) =>
      `<button type="button" class="tile" style="${cvars(i.col)}" data-id="${i.id}" aria-pressed="${S.industry === i.id}">
       <span class="t">${i.name}</span><span class="d">${i.d}</span></button>`
  ).join("");
}

function paintService() {
  const items = [
    ...SERVICES,
    { id: "custom", name: "Custom", d: "Type your own service", col: "coral" },
  ];
  $("service").innerHTML = items
    .map(
      (i) =>
        `<button type="button" class="tile" style="${cvars(i.col)}" data-id="${i.id}" aria-pressed="${S.svc === i.id}">
       <span class="t">${i.name}</span><span class="d">${i.d}</span></button>`
    )
    .join("");
  const customEl = $("svcCustom");
  if (customEl) {
    const show = S.svc === "custom";
    customEl.hidden = !show;
    if (show && document.activeElement !== customEl) customEl.value = S.svcCustom || "";
  }
}

function paintFreq() {
  $("freq").innerHTML = FREQ.map(
    (f) =>
      `<button type="button" class="pill" style="${cvars(f.col)}" data-id="${f.id}" aria-pressed="${S.freq === f.id}">
     ${f.name}${f.disc ? `<span class="off">−${Math.round(f.disc * 100)}%</span>` : ""}</button>`
  ).join("");
}

function paintAccess() {
  $("access").innerHTML = ACCESS.map(
    (i) =>
      `<button type="button" class="tile" style="${cvars(i.col)}" data-id="${i.id}" aria-pressed="${S.access === i.id}">
       <span class="t">${i.name}</span><span class="d">${i.d}</span></button>`
  ).join("");
}

function paintExtras() {
  const noneOn = S.extras.size === 0 && !S.basement;
  let h = `<button type="button" class="ex ex-none" id="extrasNone" aria-pressed="${noneOn}">None selected</button>`;
  h += `<button type="button" class="ex" data-id="basement" aria-pressed="${S.basement}">Basement<span class="p">+$40</span></button>`;
  h += EXTRAS.map(
    (e) =>
      `<button type="button" class="ex" data-id="${e.id}" aria-pressed="${S.extras.has(e.id)}">${e.name}<span class="p">+$${e.p}</span></button>`
  ).join("");
  $("extras").innerHTML = h;
}

function paintChoiceTiles() {
  paintIndustry();
  paintService();
  paintFreq();
  paintAccess();
}

function toggleField(cur, id) {
  return cur === id ? null : id;
}

$("industry").onclick = (e) => {
  const b = e.target.closest(".tile");
  if (!b) return;
  S.industry = toggleField(S.industry, b.dataset.id);
  paintIndustry();
  render();
};

$("service").onclick = (e) => {
  const b = e.target.closest(".tile");
  if (!b) return;
  S.svc = toggleField(S.svc, b.dataset.id);
  if (S.svc !== "custom") S.svcCustom = "";
  paintService();
  render();
};

$("svcCustom")?.addEventListener("input", (e) => {
  S.svcCustom = e.target.value;
  if (!msgEdited) refreshMsg();
});

$("freq").onclick = (e) => {
  const b = e.target.closest(".pill");
  if (!b) return;
  S.freq = toggleField(S.freq, b.dataset.id);
  paintFreq();
  render();
};

$("access").onclick = (e) => {
  const b = e.target.closest(".tile");
  if (!b) return;
  S.access = toggleField(S.access, b.dataset.id);
  paintAccess();
  render();
};

$("extras").onclick = (e) => {
  const noneBtn = e.target.closest("#extrasNone");
  if (noneBtn) {
    S.extras.clear();
    S.basement = false;
    render();
    return;
  }
  const b = e.target.closest(".ex");
  if (!b || b.id === "extrasNone") return;
  if (b.dataset.id === "basement") {
    S.basement = !S.basement;
    render();
    return;
  }
  const on = S.extras.has(b.dataset.id);
  on ? S.extras.delete(b.dataset.id) : S.extras.add(b.dataset.id);
  render();
};

$("counts").innerHTML = COUNTS.map(
  (c) =>
    `<div class="count"><div class="n">${c.n}${c.s ? `<span>${c.s}</span>` : ""}</div>
   <div class="stp"><button data-k="${c.k}" data-d="-1">−</button><span class="v" id="v_${c.k}">${c.def}</span><button data-k="${c.k}" data-d="1">+</button></div></div>`
).join("");

document.addEventListener("click", (e) => {
  const b = e.target.closest(".stp button");
  if (!b) return;
  const k = b.dataset.k;
  const d = +b.dataset.d;
  const cfg = COUNTS.find((c) => c.k === k);
  const min = cfg ? cfg.min : 1;
  const max = cfg ? cfg.max : k === "crew" ? 4 : 12;
  S[k] = Math.min(max, Math.max(min, S[k] + d));
  render();
});
$("sqft").oninput = (e) => {
  S.sqft = +e.target.value;
  render();
};
$("sqNum").oninput = (e) => {
  const n = parseInt(e.target.value, 10);
  S.sqft = isNaN(n) || n < 0 ? 0 : n;
  render();
};
$("sqNum").onblur = (e) => {
  let n = parseInt(e.target.value, 10);
  if (isNaN(n) || n <= 0) S.sqft = 0;
  else S.sqft = Math.min(50000, n);
  render();
};

let pricingSaveTimer;
function collectPricing() {
  const o = {};
  PRICING_IDS.forEach((id) => {
    o[id] = $(id).value;
  });
  return o;
}
function applyPricing(settings) {
  if (!settings) return;
  PRICING_IDS.forEach((id) => {
    if (settings[id] != null && settings[id] !== "") $(id).value = settings[id];
  });
}
document.querySelectorAll(".drawer input").forEach((i) =>
  i.addEventListener("input", () => {
    render();
    clearTimeout(pricingSaveTimer);
    pricingSaveTimer = setTimeout(() => Store.savePricing(collectPricing()), 600);
  })
);

function setLoc(l, auto) {
  S.loc = l;
  $("tbArea").textContent = l.n + (l.z && l.z !== "—" ? ", " + l.z : "");
  $("tbTag").textContent = auto ? "Detected automatically" : "Service area";
  $("geoDot").className = "dot" + (auto ? "" : " off");
  render();
}

function locList(filter = "") {
  const f = filter.trim().toLowerCase();
  const match = LOCATIONS.filter((l) => l.n.toLowerCase().includes(f));
  let h = match
    .map(
      (l) =>
        `<button class="loc" data-n="${l.n}" data-z="${l.z}" aria-pressed="${S.loc && S.loc.n === l.n}">
      <span>${l.n}</span><span class="z">${l.z}</span></button>`
    )
    .join("");
  if (f && !match.length) {
    h = `<button class="loc" data-n="${filter.trim()}" data-z="—" aria-pressed="false">
      <span>Use "${filter.trim()}"</span><span class="z">New area</span></button>`;
  }
  $("locList").innerHTML = h;
}

const openModal = (on) => {
  $("locModal").classList.toggle("on", on);
  $("scrim").classList.toggle("on", on);
  if (on) {
    locList($("locSearch").value);
    setTimeout(() => $("locSearch").focus(), 120);
  }
};
$("tbChange").onclick = () => openModal(true);
$("locX").onclick = () => openModal(false);
$("locSearch").oninput = (e) => locList(e.target.value);
$("locList").onclick = (e) => {
  const b = e.target.closest(".loc");
  if (!b) return;
  setLoc({ n: b.dataset.n, z: b.dataset.z }, false);
  openModal(false);
};

function detect(manual) {
  if (!navigator.geolocation) {
    fallback();
    return;
  }
  $("geoDot").className = "dot searching";
  if (manual) $("tbArea").textContent = "Locating…";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude: la, longitude: lo } = pos.coords;
      let best = null;
      let bd = 1e9;
      LOCATIONS.forEach((l) => {
        const dx = (l.lng - lo) * Math.cos((la * Math.PI) / 180) * 69;
        const dy = (l.lat - la) * 69;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < bd) {
          bd = d;
          best = l;
        }
      });
      if (best && bd < 60) {
        setLoc(best, true);
        if (manual) openModal(false);
      } else fallback("Outside service area");
    },
    () => fallback(),
    { timeout: 9000, maximumAge: 300000 }
  );
}
function fallback(msg) {
  $("geoDot").className = "dot off";
  if (!S.loc) {
    $("tbArea").textContent = msg || "Choose your area";
    $("tbTag").textContent = "Tap change";
  }
  render();
}
$("geoBtn").onclick = () => detect(true);

const openSet = (on) => {
  $("drawer").classList.toggle("on", on);
  $("scrim").classList.toggle("on", on);
};
$("setBtn").onclick = () => openSet(true);
$("setClose").onclick = () => {
  openSet(false);
  Store.savePricing(collectPricing());
};
$("scrim").onclick = () => {
  openModal(false);
  openSet(false);
  closeQuote();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    openModal(false);
    openSet(false);
    closeQuote();
  }
});
$("mineBtn").onclick = () => {
  const on = $("mine").classList.toggle("on");
  $("mineBtn").setAttribute("aria-expanded", on ? "true" : "false");
  const lab = $("mineBtn").querySelector(".mine-toggle-label");
  if (lab) lab.textContent = on ? "Hide my numbers" : "Show my numbers";
};

const LOGO_KEY = "reef:logo";
const LAYOUT_KEY = "reef:layout";
const STEP_KEY = "reef:cardStep";
const CARD_STEPS = 9;
let layoutMode = localStorage.getItem(LAYOUT_KEY) || "scroll";
let cardStep = Math.min(CARD_STEPS - 1, Math.max(0, parseInt(localStorage.getItem(STEP_KEY) || "0", 10) || 0));

function applyLogo(src) {
  document.querySelectorAll("[data-brand=logo]").forEach((el) => {
    el.src = src;
  });
  const icon = document.querySelector('link[rel="icon"]');
  if (icon) icon.href = src;
}
function loadStoredLogo() {
  const stored = localStorage.getItem(LOGO_KEY);
  if (stored) applyLogo(stored);
}
$("logoUpload")?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    localStorage.setItem(LOGO_KEY, reader.result);
    applyLogo(reader.result);
    toast("Logo updated");
  };
  reader.readAsDataURL(file);
});

function setSyncStatus(synced, error) {
  const el = $("syncLine");
  if (!el) return;
  if (synced) {
    el.textContent = "Backed up to Supabase — quotes are stored in the cloud.";
    el.className = "sync-line ok";
  } else {
    el.textContent = error
      ? `On this device only (${error}). Add Supabase env vars and restart netlify dev to sync.`
      : "On this device only — connect Supabase to back up quotes.";
    el.className = "sync-line warn";
  }
}

function renderCardProgress() {
  const bar = $("cardProgress");
  if (!bar) return;
  bar.innerHTML = Array.from({ length: CARD_STEPS }, (_, i) => {
    const cls = i < cardStep ? "dot done" : i === cardStep ? "dot on" : "dot";
    return `<span class="${cls}" data-jump="${i}" title="Step ${i + 1}"></span>`;
  }).join("");
  bar.onclick = (e) => {
    const d = e.target.closest("[data-jump]");
    if (!d) return;
    const target = +d.dataset.jump;
    if (target > cardStep) {
      for (let s = cardStep; s < target; s++) {
        const check = validateCardStep(s);
        if (!check.ok) {
          showStepHint(check.msg);
          toast(check.msg);
          updateCardStep(s);
          return;
        }
      }
    }
    updateCardStep(target);
  };
}

function validateCardStep(step) {
  switch (step) {
    case 0:
      return { ok: true };
    case 1:
      if (!S.industry) return { ok: false, msg: "Choose Residential or Commercial to continue." };
      return { ok: true };
    case 2:
      if (!S.svc) return { ok: false, msg: "Choose a service, or pick Custom and describe it." };
      if (S.svc === "custom" && !(S.svcCustom || "").trim()) {
        return { ok: false, msg: "Enter what the custom service includes." };
      }
      return { ok: true };
    case 3:
      if (!S.freq) return { ok: false, msg: "Choose a frequency — one-time, weekly, every 2 weeks, or monthly." };
      return { ok: true };
    case 4:
    case 5:
      return { ok: true };
    case 6:
      if (!$("fname").value.trim()) return { ok: false, msg: "Enter the customer's first name to continue." };
      return { ok: true };
    default:
      return { ok: true };
  }
}

function showStepHint(msg) {
  const el = $("stepHint");
  if (!el) return;
  if (msg) {
    el.textContent = msg;
    el.hidden = false;
  } else {
    el.textContent = "";
    el.hidden = true;
  }
}

function updateCardStep(n) {
  cardStep = Math.max(0, Math.min(CARD_STEPS - 1, n));
  localStorage.setItem(STEP_KEY, String(cardStep));
  const svc = resolveSvc();
  document.querySelectorAll(".bstep").forEach((el) => {
    const step = parseInt(el.dataset.step, 10);
    let show = step === cardStep;
    if (step === 4) {
      show = cardStep === 4 && (svc && svc.hourly ? el.id === "hourlySec" : el.id === "scopeSec");
    }
    el.classList.toggle("card-on", show && layoutMode === "cards");
  });
  if ($("stepIndicator")) $("stepIndicator").textContent = `Step ${cardStep + 1} of ${CARD_STEPS}`;
  if ($("stepBack")) $("stepBack").disabled = cardStep === 0;
  if ($("stepNext")) $("stepNext").textContent = cardStep >= CARD_STEPS - 1 ? "Finish" : "Next step";
  showStepHint("");
  renderCardProgress();
}

function setLayout(mode) {
  layoutMode = mode;
  localStorage.setItem(LAYOUT_KEY, mode);
  const main = $("mainBuild");
  if (main) main.classList.toggle("cards-mode", mode === "cards");
  if ($("stepNav")) $("stepNav").hidden = mode !== "cards";
  if ($("cardProgress")) $("cardProgress").hidden = mode !== "cards";
  $("layoutScroll")?.classList.toggle("active", mode === "scroll");
  $("layoutCards")?.classList.toggle("active", mode === "cards");
  if (mode === "cards") updateCardStep(cardStep);
  else document.querySelectorAll(".bstep").forEach((el) => el.classList.remove("card-on"));
}
$("layoutScroll")?.addEventListener("click", () => setLayout("scroll"));
$("layoutCards")?.addEventListener("click", () => setLayout("cards"));
$("stepBack")?.addEventListener("click", () => updateCardStep(cardStep - 1));
$("stepNext")?.addEventListener("click", () => {
  if (cardStep >= CARD_STEPS - 1) {
    toast("Last step — save when you're ready");
    return;
  }
  const check = validateCardStep(cardStep);
  if (!check.ok) {
    showStepHint(check.msg);
    toast(check.msg);
    return;
  }
  updateCardStep(cardStep + 1);
});

function quoteFacts(st) {
  const svc = resolveSvc(st);
  const fq = resolveFreq(st) || FREQ[0];
  if (!svc) {
    return { svc: null, fq, ex: [], disc: 0, total: 0, subR: 0, scope: "" };
  }
  const exSet = st.extras instanceof Set ? st.extras : new Set(st.extras || []);
  const ex = EXTRAS.filter((e) => exSet.has(e.id)).map((e) => e.name);
  const disc = svc.hourly ? 0 : fq.disc;
  let sub = 0;
  if (svc.hourly) sub = v("pHourly") * st.hours * st.crew;
  else {
    const u = Math.max(0, Math.ceil((st.sqft - 1000) / 500));
    let core = v("pBase") + st.beds * v("pBed") + st.baths * v("pBath") + st.half * v("pHalf") + u * v("pSq");
    if (st.basement) core += v("pBasement");
    core *= svc.mult;
    sub = core;
  }
  EXTRAS.forEach((e) => {
    if (exSet.has(e.id)) sub += e.p;
  });
  const total = Math.round(sub * (1 - disc));
  const subR = Math.round(sub);
  const scope = svc.hourly
    ? `${st.hours} hours × ${st.crew} cleaner${st.crew > 1 ? "s" : ""}`
    : `${st.beds} bed / ${st.baths} bath${st.half ? ` / ${st.half} half bath` : ""}${st.sqft ? ` at ${(+st.sqft).toLocaleString()} sq ft` : ""}`;
  return { svc, fq, ex, disc, total, subR, scope };
}

function svcSpecificLine(id) {
  if (id === "moveout")
    return `The goal on a move-out is your deposit, so we clean to a landlord's standard: inside every cabinet and drawer, inside the oven and fridge, interior windows and sills, baseboards, and floors last. I photograph every room before and after so you've got documentation if anything gets disputed.`;
  if (id === "deep")
    return `A deep clean covers everything in a standard clean plus baseboards, door frames, vents, cabinet fronts, and built-up soap scum and hard water — right for a first visit or a home that's been a while.`;
  if (id === "movein")
    return `We'll get the whole place move-in ready — inside every cabinet, drawer and appliance, so it's genuinely clean before your furniture arrives.`;
  if (id === "hourly")
    return `We'll work straight through your list for the booked time, hitting whatever matters most to you first.`;
  if (id === "custom")
    return `We'll tailor the visit to exactly what you described — same flat price, supplies included, and before-and-after photos when we're done.`;
  return `We'll cover the full home — kitchen and bathrooms scrubbed, floors vacuumed and mopped, dusting, surfaces and mirrors, beds made and trash out.`;
}

function svcQuestions(id) {
  if (id === "moveout")
    return `A couple of quick questions:\n• When's your walkthrough or lease-end date?\n• Will the unit be empty when we get there?\n• Did your landlord give you a cleaning checklist? Send it and I'll work straight off it.`;
  if (id === "deep")
    return `To lock it in, just let me know your preferred day and how we'll get in — someone home, a door code, or a lockbox all work.`;
  if (id === "movein") return `Just let me know your move-in date and how we'll get access, and I'll get you scheduled.`;
  return `To get you booked, let me know your preferred day and how we'll get in — someone home, a door code, or a lockbox.`;
}

function buildMessage(st, cust, variant) {
  variant = variant || "a";
  const f = quoteFacts(st);
  if (!f.svc) return "Finish the quote (service and frequency) and your message will appear here.";
  const fn = ((cust && cust.fname) || "").trim();
  const hi = fn ? `Hi ${fn}! ` : "Hi! ";
  const price = `$${f.total.toLocaleString()}`;
  const svcLabel = f.svc.name.toLowerCase();
  const disc = f.disc ? ` on a ${f.fq.name.toLowerCase()} plan (${Math.round(f.disc * 100)}% off every visit)` : "";

  if (variant === "b") {
    let t = `${hi}Thanks for reaching out.\n\n`;
    t += `${price} flat for the ${svcLabel}, ${f.scope}${disc}. All supplies included, no deposit to book, and your card is only charged after the job's done.\n\n`;
    t += svcSpecificLine(f.svc.id);
    if (f.ex.length) t += `\n\nYou also asked for: ${f.ex.join(", ")} — all included in that price.`;
    t += `\n\nIf anything gets missed, tell me within 24 hours and we come back and re-clean it free.\n\n`;
    if (f.svc.id === "moveout")
      t += `And if you need the new place cleaned before you move in, I can quote that too — a lot of people do both.\n\n`;
    t += `I have openings this week. What day works for you?`;
    return t;
  }
  let t = `${hi}Thanks for reaching out — happy to take care of this for you.\n\n`;
  t += `Your price is ${price} flat for a ${svcLabel} on a ${f.scope}${disc}. That's all supplies and equipment, plus before-and-after photos of every room texted to you when we finish. No deposit, and your card isn't charged until the job's done.\n\n`;
  t += svcSpecificLine(f.svc.id);
  if (f.ex.length) t += `\n\nI've included what you asked for: ${f.ex.join(", ")}.`;
  t += `\n\n${svcQuestions(f.svc.id)}\n\n`;
  t += `We have openings this week — what day works best for you?`;
  return t;
}

function curCust() {
  return {
    fname: $("fname").value,
    lname: $("lname").value,
    email: $("email").value,
    phone: $("phone").value,
    addr: $("addr").value,
    apt: $("apt").value,
    notes: $("notes").value,
    special: $("special").value,
  };
}

let msgVariant = "a";
let msgEdited = false;
$("msgText").addEventListener("input", () => {
  msgEdited = true;
});
function refreshMsg() {
  if (!msgEdited) $("msgText").value = buildMessage(S, curCust(), msgVariant);
}
function setVariant(v) {
  msgVariant = v;
  msgEdited = false;
  $("mtA").classList.toggle("active", v === "a");
  $("mtB").classList.toggle("active", v === "b");
  $("msgKind").textContent =
    v === "b"
      ? "Direct — states the price and closes, one light question"
      : "Warm open, ends with a question to keep the thread alive";
  refreshMsg();
}
$("mtA").onclick = () => setVariant("a");
$("mtB").onclick = () => setVariant("b");

["fname", "lname", "email", "phone", "addr", "apt"].forEach((id) => {
  $(id).addEventListener("input", () => {
    if (!msgEdited) refreshMsg();
  });
});

$("pbParse").onclick = () => {
  const raw = $("pbText").value.trim();
  if (!raw) {
    $("pbResult").textContent = "Paste the customer's message first.";
    $("pbResult").className = "pb-result warn";
    return;
  }
  resetScopeForParse(S, BLANK);
  const found = parseRequest(raw, S, { LOCATIONS, setLoc });
  msgEdited = false;
  syncUI();
  if (found.length) {
    $("pbResult").textContent = "Filled: " + found.join(", ") + ".";
    $("pbResult").className = "pb-result";
    toast("Message read — " + found.length + " details filled");
    if (layoutMode === "cards") updateCardStep(1);
  } else {
    $("pbResult").textContent = "Couldn't find clear details — set them manually below.";
    $("pbResult").className = "pb-result warn";
  }
  if (layoutMode !== "cards") document.getElementById("service").scrollIntoView({ behavior: "smooth", block: "center" });
};
$("pbClear").onclick = () => {
  $("pbText").value = "";
  $("pbResult").textContent = "";
};

function toast(m) {
  $("toast").textContent = m;
  $("toast").classList.add("on");
  setTimeout(() => $("toast").classList.remove("on"), 1700);
}
function copyText(txt, btn) {
  navigator.clipboard
    .writeText(txt)
    .then(() => {
      toast("Message copied");
      if (btn) {
        const o = btn.textContent;
        btn.textContent = "Copied ✓";
        btn.classList.add("ok");
        setTimeout(() => {
          btn.textContent = o;
          btn.classList.remove("ok");
        }, 1400);
      }
    })
    .catch(() => toast("Copy failed"));
}
$("msgCopy").onclick = () => copyText($("msgText").value, $("msgCopy"));

async function saveQuote() {
  const r = calc();
  const cust = curCust();
  const quote = {
    id: Date.now(),
    created_at: new Date().toISOString(),
    when: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    name: [cust.fname.trim(), cust.lname.trim()].filter(Boolean).join(" ") || "No name",
    total: r.total,
    state: { ...S, extras: [...S.extras] },
    cust,
    msg: $("msgText").value,
    msgs: { a: buildMessage(S, cust, "a"), b: buildMessage(S, cust, "b") },
    variant: msgVariant,
    label: (r.svc ? r.svc.name : "Quote") + (r.disc && r.fq ? " · " + r.fq.name : ""),
  };
  quotes.unshift(quote);
  if (quotes.length > 60) quotes.length = 60;
  try {
    await Store.upsertQuote(quote, quotes);
    setSyncStatus(true);
    renderHist();
    toast("Quote saved to Supabase");
  } catch (e) {
    setSyncStatus(false, e.message);
    renderHist();
    toast("Saved on this device — cloud sync failed");
  }
}
$("saveBtn").onclick = saveQuote;
$("saveBtn2").onclick = saveQuote;

function showView(v) {
  $("viewBuild").classList.toggle("on", v === "build");
  $("viewSaved").classList.toggle("on", v === "saved");
  $("viewSaved").classList.toggle("solo", v === "saved");
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.v === v));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => showView(t.dataset.v)));

function renderHist() {
  $("tabCount").textContent = quotes.length;
  const val = quotes.reduce((a, q) => a + q.total, 0);
  const rec = quotes.filter((q) => q.state && q.state.freq && q.state.freq !== "once").length;
  $("stCount").textContent = quotes.length;
  $("stValue").textContent = money(val);
  $("stAvg").textContent = quotes.length ? money(val / quotes.length) : "$0";
  $("stRec").textContent = rec;

  const f = ($("qSearch").value || "").trim().toLowerCase();
  const list = quotes.filter(
    (q) => !f || q.name.toLowerCase().includes(f) || (q.label || "").toLowerCase().includes(f)
  );
  if (!list.length) {
    $("qrows").innerHTML = `<div class="empty-state"><div class="big">${quotes.length ? "No matches" : "No saved quotes yet"}</div>
      ${quotes.length ? "Try a different name." : "Build a quote and hit Save to track it here."}</div>`;
    return;
  }
  $("qrows").innerHTML = list
    .map((q) => {
      const s = q.state || {};
      const scope =
        s.svc === "hourly"
          ? `${s.hours}h × ${s.crew}`
          : `${s.beds || 0} bd · ${s.baths || 0} ba${s.half ? " · " + s.half + " half" : ""}${s.sqft ? " · " + (+s.sqft).toLocaleString() + " sqft" : ""}`;
      const initials = (q.name || "?")
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      return `<div class="qrow" data-open="${q.id}" style="cursor:pointer">
      <div class="qavatar" aria-hidden="true">${initials}</div>
      <div>
        <div class="who">${q.name}</div>
        <div class="meta">
          <span><b>${q.label || ""}</b></span>
          ${s.loc ? `<span>${s.loc.n}</span>` : ""}
          <span>${scope}</span>
          <span>${q.when}</span>
          ${q.cust && q.cust.phone ? `<span>${q.cust.phone}</span>` : ""}
        </div>
      </div>
      <div class="qright">
        <span class="qamt">${money(q.total)}</span>
        <span class="qacts">
          <button class="qbtn" data-a="view" data-id="${q.id}">View &amp; copy</button>
          <button class="qbtn del" data-a="del" data-id="${q.id}">Delete</button>
        </span>
      </div>
    </div>`;
    })
    .join("");
}

function loadQuote(q) {
  Object.assign(S, q.state);
  S.extras = new Set(q.state.extras || []);
  if (S.svcCustom == null) S.svcCustom = q.state.svcCustom || "";
  ["fname", "lname", "email", "phone", "addr", "apt", "notes", "special"].forEach(
    (k) => ($(k).value = (q.cust && q.cust[k]) || "")
  );
  if (S.loc) setLoc(S.loc, false);
  msgVariant = q.variant || "a";
  $("mtA").classList.toggle("active", msgVariant === "a");
  $("mtB").classList.toggle("active", msgVariant === "b");
  msgEdited = !!q.msg;
  syncUI();
  if (q.msg) $("msgText").value = q.msg;
  else if (q.msgs?.[msgVariant]) $("msgText").value = q.msgs[msgVariant];
  showView("build");
  toast("Quote loaded");
}

let qmCurrent = null;
let qmVariant = "a";
function qmSetVariant(v) {
  qmVariant = v;
  $("qmTabA").classList.toggle("active", v === "a");
  $("qmTabB").classList.toggle("active", v === "b");
  if (!qmCurrent) return;
  const stored = qmCurrent.msgs?.[v];
  $("qmMsg").value = stored || qmCurrent.msg || buildMessage(qmCurrent.state || {}, qmCurrent.cust || {}, v);
}
$("qmTabA").onclick = () => qmSetVariant("a");
$("qmTabB").onclick = () => qmSetVariant("b");

function openQuote(q) {
  qmCurrent = q;
  const s = q.state || {};
  const svc = resolveSvc(s) || { name: "—", id: "", hourly: false };
  $("qmWho").textContent = q.name;
  $("qmMeta").textContent = `${q.label || ""} · ${q.when}`;
  $("qmAmt").textContent = money(q.total);
  qmVariant = q.variant || "a";
  $("qmTabA").classList.toggle("active", qmVariant === "a");
  $("qmTabB").classList.toggle("active", qmVariant === "b");
  $("qmMsg").value =
    q.msg ||
    q.msgs?.[qmVariant] ||
    buildMessage(s, q.cust || {}, qmVariant);

  const scope = svc.hourly
    ? `${s.hours} hours · ${s.crew} cleaner${s.crew > 1 ? "s" : ""}`
    : `${s.beds || 0} bed / ${s.baths || 0} bath${s.half ? ` / ${s.half} half` : ""}`;
  const ex = EXTRAS.filter((e) => (s.extras || []).includes(e.id))
    .map((e) => e.name)
    .join(", ") || "None";
  const det = [
    ["Location", s.loc ? s.loc.n + (s.loc.z && s.loc.z !== "—" ? ", " + s.loc.z : "") : "—"],
    ["Service", svc.name],
    ["Frequency", (FREQ.find((f) => f.id === s.freq) || FREQ[0]).name],
    ["Scope", scope],
  ];
  if (!svc.hourly) {
    det.push(["Square footage", s.sqft ? (+s.sqft).toLocaleString() + " sq ft" : "—"]);
    det.push(["Basement", s.basement ? "Yes" : "No"]);
  }
  det.push(["Extras", ex, true]);
  $("qmDetails").innerHTML = det
    .map(([k, val, full]) => `<div class="qm-cell${full ? " full" : ""}"><div class="k">${k}</div><div class="v">${val}</div></div>`)
    .join("");

  const c = q.cust || {};
  const cust = [
    ["Name", [c.fname, c.lname].filter(Boolean).join(" ") || "—"],
    ["Phone", c.phone || "—"],
    ["Email", c.email || "—"],
    ["Address", [c.addr, c.apt].filter(Boolean).join(", ") || "—"],
  ];
  let ch = cust
    .map(([k, val]) => `<div class="qm-cell"><div class="k">${k}</div><div class="v">${val}</div></div>`)
    .join("");
  if (c.notes) ch += `<div class="qm-cell full"><div class="k">Provider notes</div><div class="v">${c.notes}</div></div>`;
  if (c.special)
    ch += `<div class="qm-cell full"><div class="k">Special instructions</div><div class="v">${c.special}</div></div>`;
  $("qmCust").innerHTML = ch;

  $("qModal").classList.add("on");
  $("scrim").classList.add("on");
}
function closeQuote() {
  $("qModal").classList.remove("on");
  $("scrim").classList.remove("on");
  qmCurrent = null;
}
$("qmX").onclick = closeQuote;
$("qmCopy").onclick = () => copyText($("qmMsg").value, $("qmCopy"));
$("qmLoad").onclick = () => {
  if (qmCurrent) {
    const q = qmCurrent;
    closeQuote();
    loadQuote(q);
  }
};
$("qmDelete").onclick = async () => {
  if (!qmCurrent) return;
  const id = qmCurrent.id;
  quotes = quotes.filter((x) => x.id != id);
  try {
    await Store.deleteQuote(id, quotes);
    setSyncStatus(true);
  } catch (e) {
    setSyncStatus(false, e.message);
  }
  closeQuote();
  renderHist();
  toast("Quote deleted");
};

$("qrows").onclick = async (e) => {
  const del = e.target.closest(".qbtn.del");
  if (del) {
    const q = quotes.find((x) => x.id == del.dataset.id);
    if (q) {
      quotes = quotes.filter((x) => x.id != q.id);
      try {
        await Store.deleteQuote(q.id, quotes);
        setSyncStatus(true);
      } catch (err) {
        setSyncStatus(false, err.message);
      }
      renderHist();
      toast("Quote deleted");
    }
    e.stopPropagation();
    return;
  }
  const row = e.target.closest("[data-open]") || e.target.closest('.qbtn[data-a="view"]');
  const id = row ? row.dataset.open || row.dataset.id : null;
  const q = quotes.find((x) => x.id == id);
  if (q) openQuote(q);
};
$("qSearch").oninput = renderHist;
$("clearBtn").onclick = async () => {
  quotes = [];
  try {
    await Store.clearQuotes();
    setSyncStatus(true);
  } catch (e) {
    setSyncStatus(false, e.message);
  }
  renderHist();
  toast("History cleared");
};
function resetQuote() {
  const loc = S.loc;
  Object.assign(S, { ...BLANK, loc });
  S.extras = new Set();
  $("pbText").value = "";
  $("pbResult").textContent = "";
  ["fname", "lname", "email", "phone", "addr", "apt", "notes", "special"].forEach((k) => ($(k).value = ""));
  msgEdited = false;
  setVariant("a");
  cardStep = 0;
  localStorage.setItem(STEP_KEY, "0");
  if (layoutMode === "cards") updateCardStep(0);
  paintChoiceTiles();
  paintExtras();
  render();
  toast("Builder reset");
}
$("newBtn").onclick = resetQuote;
$("resetBtn")?.addEventListener("click", resetQuote);

function syncUI() {
  paintChoiceTiles();
  paintExtras();
  render();
}

(async () => {
  loadStoredLogo();
  const pricing = await Store.loadPricing();
  applyPricing(pricing);
  const loadResult = await Store.loadQuotes();
  quotes = loadResult.quotes;
  setSyncStatus(loadResult.synced, loadResult.error);
  setLayout(layoutMode);
  renderHist();
  render();
  detect(false);
})();
