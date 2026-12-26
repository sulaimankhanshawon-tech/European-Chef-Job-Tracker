"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type JobInput = {
  id?: string;
  employer: string;
  job_title: string;
  country: string;
  city: string;
  salary_text: string;
  contract_type: string;
  job_status: string;
  international_candidates_accepted: string;
  sponsorship_status: string;
  sponsorship_evidence: string;
  work_permit_cost_coverage: string;
  evidence_url: string;
  job_url: string;
  application_url: string;
  requirements: string;
  fit_notes: string;
};

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Malta", "Romania", "Hungary", "Germany"];
const jobStatuses = ["Open", "Closed", "Expired", "On hold", "Rejected", "Not suitable"];
const sponsorshipStatuses = ["Verified", "Partial", "Unverified", "Not offered", "Existing permit required"];
const permitCoverage = ["Fully covered", "Partially covered", "Not stated", "Not covered"];

function optionalUrl(value: string, required = false) {
  const input = value.trim();
  if (!input) return required ? null : null;
  try {
    const parsed = new URL(input);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export async function saveJob(input: JobInput) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };

  const employer = input.employer.trim();
  const jobTitle = input.job_title.trim();
  const jobUrl = optionalUrl(input.job_url, true);
  if (!employer || !jobTitle) return { error: "Employer and job title are required." };
  if (!countries.includes(input.country)) return { error: "Choose one of the supported target countries." };
  if (!jobUrl) return { error: "Enter a valid job listing URL starting with https:// or http://." };
  if (!jobStatuses.includes(input.job_status)) return { error: "Choose a valid job status." };
  if (!sponsorshipStatuses.includes(input.sponsorship_status)) return { error: "Choose a valid sponsorship status." };
  if (input.work_permit_cost_coverage && !permitCoverage.includes(input.work_permit_cost_coverage)) {
    return { error: "Choose a valid work-permit cost coverage option." };
  }

  const evidenceUrl = optionalUrl(input.evidence_url);
  const applicationUrl = optionalUrl(input.application_url);
  if (input.evidence_url.trim() && !evidenceUrl) return { error: "The sponsorship evidence link is not a valid URL." };
  if (input.application_url.trim() && !applicationUrl) return { error: "The application link is not a valid URL." };

  const accepted = input.international_candidates_accepted === "yes"
    ? true
    : input.international_candidates_accepted === "no" ? false : null;

  const values = {
    user_id: userId,
    employer,
    job_title: jobTitle,
    country: input.country,
    city: input.city.trim() || null,
    salary_text: input.salary_text.trim() || null,
    contract_type: input.contract_type.trim() || null,
    job_status: input.job_status,
    international_candidates_accepted: accepted,
    sponsorship_status: input.sponsorship_status,
    sponsorship_evidence: input.sponsorship_evidence.trim() || null,
    work_permit_cost_coverage: input.work_permit_cost_coverage || null,
    evidence_url: evidenceUrl,
    job_url: jobUrl,
    application_url: applicationUrl,
    requirements: input.requirements.trim() || null,
    fit_notes: input.fit_notes.trim() || null,
    last_checked: new Date().toISOString().slice(0, 10),
  };

  const result = input.id
    ? await supabase.from("jobs").update(values).eq("id", input.id).eq("user_id", userId).select("id").maybeSingle()
    : await supabase.from("jobs").insert({ ...values, job_key: jobUrl.toLowerCase().replace("https://", "").replace("http://", "").replace("www.", "").slice(0, 500) }).select("id").single();

  if (result.error) return { error: result.error.message };
  if (!result.data) return { error: "This vacancy was not found in your account. Refresh and try again." };
  revalidatePath("/jobs");
  revalidatePath("/");
  return { success: input.id ? "Vacancy updated." : "Vacancy saved to your tracker." };
}

export async function deleteJob(id: string) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  const { count, error: linkedError } = await supabase
    .from("applications").select("id", { count: "exact", head: true }).eq("job_id", id).eq("user_id", userId);
  if (linkedError) return { error: linkedError.message };
  if ((count ?? 0) > 0) return { error: "This vacancy has linked application records. It cannot be deleted until those application records are handled, to protect your application history." };
  const { data: deleted, error } = await supabase
    .from("jobs").delete().eq("id", id).eq("user_id", userId).select("id").maybeSingle();
  if (error) return { error: error.message };
  if (!deleted) return { error: "This vacancy was not found in your account." };
  revalidatePath("/jobs");
  revalidatePath("/");
  return { success: "Vacancy deleted." };
}
