"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Hungary", "Germany"];

export async function addAgency(formData: FormData) {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (error || !userId) redirect("/login");

  const agency_name = String(formData.get("agency_name") ?? "").trim().slice(0,160);
  const country = String(formData.get("country") ?? "");
  const website_url = String(formData.get("website_url") ?? "").trim();
  const careers_url = String(formData.get("careers_url") ?? "").trim();
  const hospitality_focus = String(formData.get("hospitality_focus") ?? "").trim().slice(0,500);
  if (agency_name.length < 2 || !countries.includes(country)) throw new Error("Enter an agency name and a target country.");
  let website: URL;
  try { website = new URL(website_url); } catch { throw new Error("Enter a valid official website URL."); }
  if (website.protocol !== "https:" || website.username || website.password) throw new Error("Use a public HTTPS agency website.");
  let careers: string | null = null;
  if (careers_url) {
    try { const u = new URL(careers_url); if (u.protocol !== "https:") throw new Error(); careers = u.toString(); }
    catch { throw new Error("Careers page must be a valid HTTPS URL."); }
  }
  const { error: insertError } = await supabase.from("recruitment_agencies").upsert({
    user_id: userId, agency_name, country, website_url: website.toString(), careers_url: careers,
    hospitality_focus: hospitality_focus || null
  }, { onConflict: "user_id,website_url" });
  if (insertError) throw new Error(insertError.message);
  revalidatePath("/agencies");
  revalidatePath("/application-centre");
  redirect("/agencies?saved=1");
}
