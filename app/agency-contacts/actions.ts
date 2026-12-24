"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const methods = ["Email","Phone","Website form","LinkedIn","Other"];
const responses = ["No response","Responded","Offer received","Declined","More information requested"];
const candidateStatuses = ["Unverified","Accepted","Not accepted"];
const permitStatuses = ["Unverified","Verified","Not offered"];
const payers = ["Employer","Candidate","Shared","Not stated"];

function clean(value: FormDataEntryValue | null, max = 2000) {
  return String(value ?? "").trim().slice(0, max);
}
function optionalDate(value: string) {
  if (!value) return null;
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) throw new Error("Enter a valid date.");
  return value;
}
function optionalHttps(value: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error();
    return url.toString();
  } catch {
    throw new Error("Evidence must be a public HTTPS URL.");
  }
}

export async function addAgencyVacancyContact(formData: FormData) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const vacancyId = clean(formData.get("agency_vacancy_id"), 80);
  const method = clean(formData.get("contact_method"), 40);
  const response = clean(formData.get("recruiter_response"), 60);
  const international = clean(formData.get("international_candidate_status"), 30);
  const permit = clean(formData.get("employer_work_permit_support"), 30);
  if (!vacancyId) throw new Error("Choose a vacancy.");
  if (!methods.includes(method)) throw new Error("Choose a valid contact method.");
  if (!responses.includes(response)) throw new Error("Choose a valid recruiter response.");
  if (!candidateStatuses.includes(international)) throw new Error("Choose a valid international-candidate status.");
  if (!permitStatuses.includes(permit)) throw new Error("Choose a valid employer permit-support status.");

  const payerFields = ["permit_fee_payer","visa_fee_payer","travel_fee_payer","relocation_fee_payer","medical_fee_payer","recruitment_fee_payer"] as const;
  const payerValues: Record<string,string> = {};
  for (const field of payerFields) {
    const value = clean(formData.get(field), 30);
    if (!payers.includes(value)) throw new Error("Choose a valid cost payer for every cost.");
    payerValues[field] = value;
  }

  const employerConfirmed = formData.get("employer_confirmed") === "on";
  const contactDate = optionalDate(clean(formData.get("contact_date"), 10));
  const nextFollowUp = optionalDate(clean(formData.get("next_follow_up_date"), 10));
  const evidenceUrl = optionalHttps(clean(formData.get("evidence_url"), 2000));
  const evidenceNotes = clean(formData.get("evidence_notes"), 5000);
  if (permit === "Verified" && (!evidenceUrl || !evidenceNotes)) {
    throw new Error("Verified employer permit support requires written evidence and an evidence URL.");
  }
  if (international === "Accepted" && !evidenceUrl) {
    throw new Error("Accepted international-candidate status requires an evidence URL.");
  }

  const payload = {
    user_id: userId,
    agency_vacancy_id: vacancyId,
    contact_date: contactDate || new Date().toISOString().slice(0,10),
    contact_method: method,
    contact_person: clean(formData.get("contact_person"), 160) || null,
    contact_email: clean(formData.get("contact_email"), 254) || null,
    contact_phone: clean(formData.get("contact_phone"), 60) || null,
    recruiter_response: response,
    employer_confirmed: employerConfirmed,
    employer_name: employerConfirmed ? clean(formData.get("employer_name"), 200) || null : null,
    employer_contact: employerConfirmed ? clean(formData.get("employer_contact"), 300) || null : null,
    international_candidate_status: international,
    employer_work_permit_support: permit,
    ...payerValues,
    evidence_notes: evidenceNotes || null,
    evidence_url: evidenceUrl,
    next_follow_up_date: nextFollowUp,
    contact_notes: clean(formData.get("contact_notes"), 5000) || null
  };

  const { error } = await supabase.from("agency_vacancy_contacts").insert(payload);
  if (error) throw new Error(error.message);
  revalidatePath("/agency-contacts");
  revalidatePath("/agencies");
}
