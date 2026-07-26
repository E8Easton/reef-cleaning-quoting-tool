const NUM_WORD = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  a: 1,
  an: 1,
};

function toNum(w) {
  if (w == null) return null;
  const n = parseFloat(String(w).replace(".5", ""));
  if (!Number.isNaN(n) && String(w).match(/^\d/)) return n;
  return NUM_WORD[String(w).toLowerCase()] ?? null;
}

/** Text within ~45 chars before a match that means "do not apply". */
const NEGATION =
  /\b(no|not|without|zero|none|never|dont|don't|doesnt|doesn't|wont|won't|need\s+no|free\s+of)\s*$/i;

function isNegatedBefore(text, matchIndex) {
  const start = Math.max(0, matchIndex - 48);
  const before = text.slice(start, matchIndex);
  if (NEGATION.test(before)) return true;
  if (/\bno\s+$/.test(before)) return true;
  return false;
}

function hasAffirmative(text, re) {
  const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
  const rg = new RegExp(re.source, flags);
  let m;
  while ((m = rg.exec(text)) !== null) {
    if (!isNegatedBefore(text, m.index)) return true;
  }
  return false;
}

/** Whole-line / phrase negation for pets and similar. */
function explicitNoPets(t) {
  return (
    /\b(no|without|zero|none)\s+(pets?|dogs?|cats?|animals?)\b/.test(t) ||
    /\b(don't|dont|do not)\s+have\s+(any\s+)?(pets?|dogs?|cats?)\b/.test(t) ||
    /\bpet[\s-]*free\b/.test(t) ||
    /\bno\s+pet\s+hair\b/.test(t)
  );
}

function wantsPets(t) {
  if (explicitNoPets(t)) return false;
  if (/\b(pets?\s+in\s+(?:the\s+)?home|have\s+pets?|with\s+pets?|pet\s+hair|shedding\s+pets?)\b/.test(t)) {
    return true;
  }
  if (hasAffirmative(t, /\bpets?\b/)) return true;
  if (hasAffirmative(t, /\b(dogs?|cats?|puppies|kittens)\b/)) return true;
  return false;
}

function wantsBasement(t) {
  if (/\b(no|without)\s+basement\b/.test(t)) return false;
  return hasAffirmative(t, /\bbasement\b/);
}

const EXTRA_RULES = [
  ["oven", /\b(inside\s+(?:the\s+)?oven|oven\s+clean(?:ing)?)\b|\boven\b/],
  ["fridge", /\b(inside\s+(?:the\s+)?(?:fridge|refrigerator)|fridge|refrigerator)\b/],
  ["cabinets", /\binside\s+(?:the\s+)?cabinets?\b/],
  ["kitchen", /\bdeep\s+kitchen\b|\bkitchen\s+deep\b/],
  ["blinds", /\binside\s+blinds?\b|\bblinds?\s+clean/],
  [
    "windows",
    /\b(window\s+clean(?:ing)?|windows?\s*(?:\+|and)\s*tracks?|interior\s+windows?|inside\s+windows?|window\s+tracks?)\b/,
  ],
  ["garage", /\bgarage\s+clean|\bclean\s+(?:the\s+)?garage\b|\bgarage\b/],
  ["patio", /\b(patio|deck)\s+clean|\bclean\s+(?:the\s+)?(?:patio|deck)\b|\bpatio\b|\bdeck\b/],
  ["dishes", /\b(load\s+)?dishwasher\b|\bwash\s+dishes\b|\bdo\s+dishes\b/],
];

/**
 * Parse a Thumbtack-style request into quote state fields.
 * Only toggles extras when the text clearly asks for them (never on negations like "no pets").
 */
export function parseRequest(raw, S, { LOCATIONS, setLoc }) {
  const t = (" " + raw + " ").toLowerCase().replace(/[\u2022\u2013\u2014|]/g, " ");
  const found = [];

  let m = t.match(
    /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:\+)?\s*(?:bed\b|beds\b|bedroom|bedrooms|br\b|bd\b)/
  );
  if (m) {
    const n = toNum(m[1]);
    if (n != null) {
      S.beds = Math.min(12, n);
      found.push("bedrooms");
    }
  } else if (/\bstudio\b/.test(t)) {
    S.beds = 0;
    found.push("studio");
  }

  m = t.match(
    /(\d+(?:\.5)?|one|two|three|four|five|six|seven|eight)\s*(?:full\s*)?(?:bath\b|baths\b|bathroom|bathrooms|ba\b)/
  );
  if (m) {
    let n = toNum(m[1].replace(".5", ""));
    const isHalf = /\.5/.test(m[1]);
    if (n != null) {
      S.baths = Math.min(10, Math.floor(n));
      found.push("bathrooms");
      if (isHalf) {
        S.half = Math.max(S.half, 1);
        found.push("half bath");
      }
    }
  }

  m = t.match(/(\d+|one|two|three|four)\s*half\s*(?:bath|baths|bathroom)/);
  if (m) {
    const n = toNum(m[1]);
    if (n != null) {
      S.half = Math.min(8, n);
      if (!found.includes("half bath")) found.push("half bath");
    }
  } else if (/\bhalf\s*bath\b/.test(t) && !found.includes("half bath")) {
    S.half = Math.max(S.half, 1);
    found.push("half bath");
  }

  m = t.match(/([\d,]{3,6})\s*(?:sq\.?\s*(?:ft|feet)|square\s*(?:ft|feet|foot)|sqft|sf\b)/);
  if (m) {
    const n = parseInt(m[1].replace(/,/g, ""), 10);
    if (n >= 100 && n <= 50000) {
      S.sqft = n;
      found.push("square footage");
    }
  }

  if (/move[\s-]*out|moving out|end of lease|lease end/.test(t)) {
    S.svc = "moveout";
    found.push("move-out");
  } else if (/move[\s-]*in|moving in/.test(t)) {
    S.svc = "movein";
    found.push("move-in");
  } else if (/deep[\s-]*clean|deep cleaning|first[\s-]*time|first clean/.test(t)) {
    S.svc = "deep";
    found.push("deep clean");
  } else if (/post[\s-]*construction|after construction|renovation clean|remodel clean/.test(t)) {
    S.svc = "deep";
    found.push("post-construction → deep (verify)");
  } else if (/standard|regular|routine|general clean|basic clean|maintenance/.test(t)) {
    S.svc = "standard";
    found.push("standard");
  } else if (/hourly|by the hour|per hour/.test(t)) {
    S.svc = "hourly";
    found.push("hourly");
  }

  if (/\b(commercial|office|retail|storefront|business property|business)\b/.test(t)) {
    S.industry = "com";
    found.push("commercial");
  } else if (/\b(residential|home|house|apartment|condo|townhome)\b/.test(t)) {
    S.industry = "res";
    found.push("residential");
  }

  if (/every two weeks|every other week|bi[\s-]*weekly|biweekly|every 2 weeks|fortnight/.test(t)) {
    S.freq = "biweek";
    found.push("biweekly");
  } else if (/every week|weekly|once a week/.test(t)) {
    S.freq = "week";
    found.push("weekly");
  } else if (/every month|monthly|once a month/.test(t)) {
    S.freq = "month";
    found.push("monthly");
  } else if (/just once|one[\s-]*time|onetime|single|one time only/.test(t)) {
    S.freq = "once";
    found.push("one-time");
  }

  S.extras = new Set();
  for (const [id, re] of EXTRA_RULES) {
    if (hasAffirmative(t, re)) {
      S.extras.add(id);
      found.push(id);
    }
  }
  if (wantsPets(t)) {
    S.extras.add("pets");
    if (!found.includes("pets")) found.push("pets");
  }

  if (wantsBasement(t)) {
    S.basement = true;
    found.push("basement");
  } else if (/\bbasement\b/.test(t) && explicitNoBasement(t)) {
    S.basement = false;
  }

  LOCATIONS.forEach((l) => {
    if (new RegExp("\\b" + l.n.toLowerCase() + "\\b").test(t) && (!S.loc || S.loc.n !== l.n)) {
      setLoc(l, false);
      found.push(l.n);
    }
  });

  return found;
}

function explicitNoBasement(t) {
  return /\b(no|without)\s+basement\b/.test(t);
}

export function resetScopeForParse(S, BLANK) {
  const loc = S.loc;
  Object.assign(S, {
    industry: BLANK.industry,
    svc: BLANK.svc,
    freq: BLANK.freq,
    beds: 0,
    baths: 0,
    half: 0,
    sqft: 0,
    basement: false,
    hours: BLANK.hours,
    crew: BLANK.crew,
    loc,
  });
  S.extras = new Set();
}
