import { getSupabase, json, corsHeaders } from "./_shared/supabase.mjs";

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const supabase = getSupabase();

    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("pricing_settings")
        .select("settings")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      return json({ settings: data?.settings || {} });
    }

    if (req.method === "PUT") {
      const { settings } = await req.json();
      if (!settings || typeof settings !== "object") {
        return json({ error: "settings object required" }, 400);
      }
      const { error } = await supabase
        .from("pricing_settings")
        .upsert({ id: 1, settings, updated_at: new Date().toISOString() });
      if (error) throw error;
      return json({ ok: true });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: e.message || "Server error" }, 500);
  }
};
