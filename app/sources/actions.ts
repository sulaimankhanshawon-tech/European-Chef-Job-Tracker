"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Hungary", "Germany"];

export async function saveSource(input: { source_name: string; country: string; feed_url: string; source_type: string }) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return { error: "Please sign in again." };

  const source_name = input.source_name.trim().slice(0, 160);
  const country = input.country;
  const feed_url = input.feed_url.trim();
  if (source_name.length < 2) return { error: "Enter a source name." };
  if (!countries.includes(country)) return { error: "Choose one of your target countries." };
  if (!["rss", "atom"].includes(input.source_type)) return { error: "Choose RSS or Atom." };

  let parsed: URL;
  try { parsed = new URL(feed_url); } catch { return { error: "Enter a valid feed URL." }; }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return { error: "Only public HTTPS feed URLs are accepted." };
  if (feed_url.length > 1500) return { error: "The feed URL is too long." };

  const { error } = await supabase.from("job_sources").upsert({
    user_id: userId, source_name, country, feed_url: parsed.toString(), source_type: input.source_type, is_active: true
  }, { onConflict: "user_id,feed_url" });
  if (error) return { error: error.message };
  revalidatePath("/sources");
  revalidatePath("/");
  return { success: "Source saved. Monitoring will begin when the feed-check service is enabled." };
}

export async function setSourceActive(id: string, is_active: boolean) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return { error: "Please sign in again." };
  const { error } = await supabase.from("job_sources").update({ is_active, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/sources");
  return { success: "Source updated." };
}

export async function deleteSource(id: string) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return { error: "Please sign in again." };
  const { error } = await supabase.from("job_sources").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/sources");
  return { success: "Source and its collected findings deleted." };
}
