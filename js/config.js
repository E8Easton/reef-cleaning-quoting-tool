import { REEF_CONFIG } from "./reef-config.generated.js";

export { REEF_CONFIG };

export function apiBase() {
  return REEF_CONFIG.useNetlifyApi !== false ? "/.netlify/functions" : null;
}
