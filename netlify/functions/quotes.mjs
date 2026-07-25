import { getSupabase, json, corsHeaders } from "./_shared/supabase.mjs";

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const supabase = getSupabase();

    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("quotes")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      const quotes = (data || []).map(rowToQuote);
      return json({ quotes });
    }

    if (req.method === "POST") {
      const body = await req.json();
      const quotes = Array.isArray(body.quotes) ? body.quotes : [body];
      const rows = quotes.map(quoteToRow);
      const { error } = await supabase.from("quotes").upsert(rows, { onConflict: "id" });
      if (error) throw error;
      return json({ ok: true });
    }

    if (req.method === "PUT") {
      const { quotes } = await req.json();
      if (!Array.isArray(quotes)) return json({ error: "quotes array required" }, 400);
      await supabase.from("quotes").delete().neq("id", 0);
      if (quotes.length) {
        const { error } = await supabase.from("quotes").insert(quotes.map(quoteToRow));
        if (error) throw error;
      }
      return json({ ok: true });
    }

    if (req.method === "DELETE") {
      const url = new URL(req.url);
      const id = url.searchParams.get("id");
      if (id) {
        const { error } = await supabase.from("quotes").delete().eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("quotes").delete().neq("id", 0);
        if (error) throw error;
      }
      return json({ ok: true });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: e.message || "Server error" }, 500);
  }
};

function quoteToRow(q) {
  return {
    id: q.id,
    created_at: q.created_at || new Date().toISOString(),
    name: q.name || "No name",
    total: q.total ?? 0,
    label: q.label || null,
    state: q.state || {},
    cust: q.cust || {},
    msg: q.msg || null,
    variant: q.variant || "a",
  };
}

function rowToQuote(row) {
  const when = row.created_at
    ? new Date(row.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })
    : "";
  return {
    id: row.id,
    when,
    created_at: row.created_at,
    name: row.name,
    total: row.total,
    label: row.label,
    state: row.state,
    cust: row.cust,
    msg: row.msg,
    variant: row.variant,
  };
}
