import { apiBase } from "./config.js";

const QUOTES_KEY = "reef:quotes";
const PRICING_KEY = "reef:pricing";

async function apiFetch(path, opts = {}) {
  const base = apiBase();
  if (!base) throw new Error("API unavailable");
  const res = await fetch(`${base}${path}`, {
    headers: { "Content-Type": "application/json", ...opts.headers },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || res.statusText || "Request failed");
  }
  return res.json();
}

function readLocalQuotes() {
  try {
    const ls = localStorage.getItem(QUOTES_KEY);
    if (ls) return JSON.parse(ls);
  } catch (_) {}
  return [];
}

export const Store = {
  async loadQuotes() {
    const local = readLocalQuotes();
    try {
      const data = await apiFetch("/quotes");
      if (data?.quotes) {
        localStorage.setItem(QUOTES_KEY, JSON.stringify(data.quotes));
        return { quotes: data.quotes, synced: true };
      }
    } catch (e) {
      console.warn("Remote quotes unavailable, using local cache", e);
      return { quotes: local, synced: false, error: e.message };
    }
    return { quotes: local, synced: false };
  },

  async saveQuotes(quotes) {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(quotes));
    await apiFetch("/quotes", {
      method: "PUT",
      body: JSON.stringify({ quotes }),
    });
  },

  async upsertQuote(quote, allQuotes) {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(allQuotes));
    await apiFetch("/quotes", {
      method: "POST",
      body: JSON.stringify({ quotes: [quote] }),
    });
  },

  async deleteQuote(id, allQuotes) {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(allQuotes));
    await apiFetch(`/quotes?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  async clearQuotes() {
    localStorage.removeItem(QUOTES_KEY);
    await apiFetch("/quotes", { method: "DELETE" });
  },

  async loadPricing() {
    try {
      const data = await apiFetch("/pricing");
      if (data?.settings && Object.keys(data.settings).length) {
        localStorage.setItem(PRICING_KEY, JSON.stringify(data.settings));
        return data.settings;
      }
    } catch (e) {
      console.warn("Remote pricing unavailable", e);
    }
    try {
      const ls = localStorage.getItem(PRICING_KEY);
      if (ls) return JSON.parse(ls);
    } catch (_) {}
    return null;
  },

  async savePricing(settings) {
    localStorage.setItem(PRICING_KEY, JSON.stringify(settings));
    try {
      await apiFetch("/pricing", {
        method: "PUT",
        body: JSON.stringify({ settings }),
      });
    } catch (e) {
      console.warn("Could not sync pricing", e);
    }
  },
};
