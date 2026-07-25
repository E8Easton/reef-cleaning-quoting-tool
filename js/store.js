import { apiBase } from "./config.js";

const QUOTES_KEY = "reef:quotes";
const PRICING_KEY = "reef:pricing";

async function apiFetch(path, opts = {}) {
  const base = apiBase();
  if (!base) return null;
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

export const Store = {
  async loadQuotes() {
    try {
      const data = await apiFetch("/quotes");
      if (data?.quotes) {
        localStorage.setItem(QUOTES_KEY, JSON.stringify(data.quotes));
        return data.quotes;
      }
    } catch (e) {
      console.warn("Remote quotes unavailable, using local cache", e);
    }
    try {
      const ls = localStorage.getItem(QUOTES_KEY);
      if (ls) return JSON.parse(ls);
    } catch (_) {}
    return [];
  },

  async saveQuotes(quotes) {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(quotes));
    try {
      await apiFetch("/quotes", {
        method: "PUT",
        body: JSON.stringify({ quotes }),
      });
    } catch (e) {
      console.warn("Could not sync quotes to server", e);
      throw e;
    }
  },

  async upsertQuote(quote, allQuotes) {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(allQuotes));
    try {
      await apiFetch("/quotes", {
        method: "POST",
        body: JSON.stringify({ quotes: [quote] }),
      });
    } catch (e) {
      console.warn("Could not sync quote to server", e);
    }
  },

  async deleteQuote(id, allQuotes) {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(allQuotes));
    try {
      await apiFetch(`/quotes?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch (e) {
      console.warn("Could not delete on server", e);
    }
  },

  async clearQuotes() {
    localStorage.removeItem(QUOTES_KEY);
    try {
      await apiFetch("/quotes", { method: "DELETE" });
    } catch (e) {
      console.warn("Could not clear on server", e);
    }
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
