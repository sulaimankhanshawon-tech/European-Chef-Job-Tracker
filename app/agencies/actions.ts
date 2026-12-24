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


export async function reviewAgencyVacancy(formData: FormData) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const id = String(formData.get("vacancy_id") ?? "");
  const international = String(formData.get("international_candidate_status") ?? "Unverified");
  const sponsorship = String(formData.get("sponsorship_status") ?? "Unverified");
  const costCoverage = String(formData.get("work_permit_cost_coverage") ?? "Not stated");
  const status = String(formData.get("vacancy_status") ?? "Needs review");
  const evidence = String(formData.get("sponsorship_evidence") ?? "").trim().slice(0,5000);
  const reviewNotes = String(formData.get("review_notes") ?? "").trim().slice(0,5000);
  const evidenceUrlRaw = String(formData.get("evidence_url") ?? "").trim();

  if (!id) throw new Error("Vacancy record is missing.");
  if (!["Unverified","Accepted","Not accepted"].includes(international)) throw new Error("Invalid international-candidate status.");
  if (!["Unverified","Verified","Not offered"].includes(sponsorship)) throw new Error("Invalid employer permit-support status.");
  if (!["Fully covered","Partially covered","Not stated","Not covered"].includes(costCoverage)) throw new Error("Invalid permit-cost coverage.");
  if (!["Discovered","Needs review","Verified match","Rejected","Closed"].includes(status)) throw new Error("Invalid vacancy decision.");

  let evidenceUrl: string | null = null;
  if (evidenceUrlRaw) {
    try {
      const parsed = new URL(evidenceUrlRaw);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error();
      evidenceUrl = parsed.toString();
    } catch {
      throw new Error("Evidence URL must be a public HTTPS link.");
    }
  }

  if (status === "Verified match" && (international !== "Accepted" || sponsorship !== "Verified" || !evidence || !evidenceUrl)) {
    throw new Error("A verified match requires confirmed international eligibility, verified employer work-permit support, written evidence and an evidence URL.");
  }
  if (status === "Verified match" && (costCoverage === "Not covered")) {
    throw new Error("This tracker excludes vacancies where work-permit costs are explicitly not covered. Keep it under review or reject it.");
  }
  if (international === "Not accepted" || sponsorship === "Not offered") {
    if (status === "Verified match") throw new Error("This vacancy cannot be a verified match with these eligibility results.");
  }

  const { error: updateError } = await supabase.from("agency_vacancies").update({
    international_candidate_status: international,
    sponsorship_status: sponsorship,
    work_permit_cost_coverage: costCoverage,
    vacancy_status: status,
    sponsorship_evidence: evidence || null,
    evidence_url: evidenceUrl,
    review_notes: reviewNotes || null,
    last_checked_at: new Date().toISOString()
  }).eq("id",id).eq("user_id",userId);

  if (updateError) throw new Error(updateError.message);
  revalidatePath("/agencies");
  revalidatePath("/application-centre");
}
