import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(__dirname, "..", "js", "reef-config.generated.js");
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
const useApi = process.env.REEF_USE_NETLIFY_API !== "false";

const body = `/** Generated at build — do not edit */
export const REEF_CONFIG = {
  supabaseUrl: ${JSON.stringify(url)},
  supabaseAnonKey: ${JSON.stringify(anon)},
  useNetlifyApi: ${useApi ? "true" : "false"},
};
`;

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, body, "utf8");
console.log("Wrote", out, useApi ? "(Netlify API mode)" : "(direct Supabase mode)");
