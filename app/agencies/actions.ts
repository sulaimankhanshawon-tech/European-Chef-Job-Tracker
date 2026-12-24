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
  const agency_verification_evidence = String(formData.get("agency_verification_evidence") ?? "").trim();
  const hospitality_focus = String(formData.get("hospitality_focus") ?? "").trim().slice(0,500);
  if (agency_name.length < 2 || !countries.includes(country)) throw new Error("Enter an agency name and a target country.");
  let website: URL;
  try { website = new URL(website_url); } catch { throw new Error("Enter a valid official website URL."); }
  if (website.protocol !== "https:" || website.username || website.password) throw new Error("Use a public HTTPS agency website.");
  const validateOptionalHttps = (value: string, label: string) => {
    if (!value) return null;
    try { const u = new URL(value); if (u.protocol !== "https:" || u.username || u.password) throw new Error(); return u.toString(); }
    catch { throw new Error(label + " must be a valid public HTTPS URL."); }
  };
  const careers = validateOptionalHttps(careers_url, "Careers page");
  const verificationEvidence = validateOptionalHttps(agency_verification_evidence, "Agency verification evidence");
  const { error: insertError } = await supabase.from("recruitment_agencies").upsert({
    user_id: userId, agency_name, country, website_url: website.toString(), careers_url: careers,
    agency_verification_evidence: verificationEvidence, hospitality_focus: hospitality_focus || null
  }, { onConflict: "user_id,website_url" });
  if (insertError) throw new Error(insertError.message);
  revalidatePath("/agencies");
  revalidatePath("/application-centre");
  redirect("/agencies?saved=1");
}


export async function verifyAgency(formData: FormData) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");
  const id = String(formData.get("agency_id") ?? "");
  const evidence = String(formData.get("agency_verification_evidence") ?? "").trim();
  if (!id) throw new Error("Agency record is missing.");
  if (formData.get("confirm_review") !== "on") throw new Error("Confirm that you reviewed the agency's identity and recruitment evidence.");
  let evidenceUrl: URL;
  try { evidenceUrl = new URL(evidence); } catch { throw new Error("Add the official verification evidence URL."); }
  if (evidenceUrl.protocol !== "https:" || evidenceUrl.username || evidenceUrl.password) throw new Error("Use a public HTTPS evidence URL.");
  const { error: updateError } = await supabase.from("recruitment_agencies").update({
    agency_verification_status: "Verified",
    agency_verification_evidence: evidenceUrl.toString()
  }).eq("id",id).eq("user_id",userId);
  if (updateError) throw new Error(updateError.message);
  revalidatePath("/agencies");
}

export async function rejectAgency(formData: FormData) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");
  const id = String(formData.get("agency_id") ?? "");
  if (!id) throw new Error("Agency record is missing.");
  const { error: updateError } = await supabase.from("recruitment_agencies").update({
    agency_verification_status: "Rejected"
  }).eq("id",id).eq("user_id",userId);
  if (updateError) throw new Error(updateError.message);
  revalidatePath("/agencies");
}
