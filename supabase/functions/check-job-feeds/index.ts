import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { XMLParser } from "npm:fast-xml-parser@4.5.3";

const cors = {
  "Access-Control-Allow-Origin": "https://european-chef-job-tracker-nine.vercel.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const rolePattern = /\b(junior\s+sous\s+chef|chef\s+de\s+partie|appetizer\s+chef|sous\s+chef|entremetier|garde\s+manger)\b/i;
const blockedHost = (host: string) => {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  return h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(":") ||
    !h.includes(".") || h === "metadata.google.internal";
};
const str = (v: unknown): string => typeof v === "string" ? v : v && typeof v === "object" && "#text" in v ? String((v as Record<string, unknown>)["#text"] ?? "") : "";
const list = (v: unknown): any[] => v == null ? [] : Array.isArray(v) ? v : [v];
async function readLimited(response: Response, max = 1_000_000) {
  if (!response.body) return "";
  const reader = response.body.getReader(); const chunks: Uint8Array[] = []; let total = 0;
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    total += value.length; if (total > max) { await reader.cancel(); throw new Error("Feed exceeds 1 MB limit."); }
    chunks.push(value);
  }
  const all = new Uint8Array(total); let offset = 0;
  for (const c of chunks) { all.set(c, offset); offset += c.length; }
  return new TextDecoder().decode(all);
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required." }, 405);
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Sign-in required." }, 401);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false }
  });
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return json({ error: "Sign-in required." }, 401);
  // Pass the caller JWT explicitly; stateless Edge Functions have no persisted Auth session.
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const userId = userData?.user?.id;
  if (userError || !userId) {
    console.error("check-job-feeds auth validation failed:", userError?.message ?? "missing user");
    return json({ error: "Your session is invalid. Please sign in again." }, 401);
  }
  const { data: sources, error } = await supabase.from("job_sources").select("id,source_name,country,feed_url,source_type").eq("user_id", userId).eq("is_active", true).limit(25);
  if (error) return json({ error: error.message }, 400);
  if (!sources?.length) return json({ checked: 0, collected: 0, message: "No active feeds to check." });
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text", processEntities: false, htmlEntities: false });
  let checked = 0, collected = 0;
  const outcomes: Array<{ source: string; status: string; found: number; message?: string }> = [];
  for (const source of sources) {
    try {
      const feedUrl = new URL(source.feed_url);
      if (feedUrl.protocol !== "https:" || blockedHost(feedUrl.hostname) || feedUrl.username || feedUrl.password || feedUrl.port) throw new Error("Feed host or URL is not allowed.");
      const response = await fetch(feedUrl.toString(), { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "EuropeanChefJobTracker/1.0 (+feed reader)", "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml" } });
      if (response.status >= 300 && response.status < 400) throw new Error("Feed redirects are not followed; save the final HTTPS feed URL.");
      if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}.`);
      const parsed = parser.parse(await readLimited(response));
      const entries = [...list(parsed?.rss?.channel?.item), ...list(parsed?.feed?.entry)].slice(0, 100);
      const rows = [];
      for (const entry of entries) {
        const title = str(entry.title).trim();
        const atomLink = list(entry.link).find((v: any) => !v?.["@_rel"] || v["@_rel"] === "alternate");
        const rawLink = str(entry.link) || str(atomLink?.["@_href"]) || str(entry.guid) || str(entry.id);
        let vacancyUrl = "";
        try { const u = new URL(rawLink, feedUrl.toString()); if (u.protocol === "https:") vacancyUrl = u.toString(); } catch { /* skip invalid links */ }
        const guid = str(entry.guid) || str(entry.id) || vacancyUrl;
        if (!title || !vacancyUrl || !guid) continue;
        const summary = str(entry.description) || str(entry.summary) || str(entry.content);
        const dateText = str(entry.pubDate) || str(entry.published) || str(entry.updated);
        const date = dateText ? new Date(dateText) : null;
        rows.push({
          user_id: userId, source_id: source.id, external_id: guid.slice(0, 1000),
          title: title.slice(0, 500), vacancy_url: vacancyUrl, summary: summary.slice(0, 5000) || null,
          published_at: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
          last_seen_at: new Date().toISOString(), role_match: rolePattern.test(title + " " + summary),
          sponsorship_status: "Unverified",
          review_notes: "Collected from feed only. Employer sponsorship and non-EU eligibility have not been verified."
        });
      }
      if (rows.length) {
        const { data: existing } = await supabase.from("source_findings").select("external_id").eq("user_id", userId).eq("source_id", source.id);
        const old = new Set((existing ?? []).map((r: { external_id: string }) => r.external_id));
        const { error: saveError } = await supabase.from("source_findings").upsert(rows, { onConflict: "user_id,source_id,external_id" });
        if (saveError) throw new Error(saveError.message);
        collected += rows.filter(r => !old.has(r.external_id)).length;
      }
      checked++;
      await supabase.from("job_sources").update({ last_checked_at: new Date().toISOString(), last_check_status: "success", last_check_message: `${entries.length} feed entries read; ${rows.length} valid vacancies parsed.`, updated_at: new Date().toISOString() }).eq("id", source.id).eq("user_id", userId);
      outcomes.push({ source: source.source_name, status: "success", found: rows.length });
    } catch (e) {
      await supabase.from("job_sources").update({ last_checked_at: new Date().toISOString(), last_check_status: "error", last_check_message: String(e).slice(0, 500), updated_at: new Date().toISOString() }).eq("id", source.id).eq("user_id", userId);
      outcomes.push({ source: source.source_name, status: "error", found: 0, message: String(e).slice(0, 300) });
    }
  }
  return json({ checked, collected, outcomes, message: "Feed entries are discovery candidates only. Sponsorship remains unverified until checked against the employer." });
});