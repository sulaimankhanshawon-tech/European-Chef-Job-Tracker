"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Malta", "Romania", "Hungary", "Germany"];
const rolePatterns = [/junior sous chef/i, /chef de partie/i, /appetizer chef/i, /sous chef/i, /entremetier/i, /garde.?manger/i];

type ImportJob = {
  employer: string;
  job_title: string;
  country: string;
  city?: string;
  salary_text?: string;
  contract_type?: string;
  sponsorship_evidence: string;
  evidence_url: string;
  job_url: string;
  application_url?: string;
  requirements?: string;
  fit_notes?: string;
  work_permit_cost_coverage?: string;
  date_found?: string;
  last_checked?: string;
  source_name?: string;
  international_candidates_accepted: boolean;
  sponsorship_status: "Verified";
};

type ImportPayload = {
  searchRun: {
    started_at: string;
    completed_at?: string | null;
    countries_searched: string[];
    jobs_checked: number;
    new_matches: number;
    verified_sponsorship_matches: number;
    report_text?: string;
  };
  jobs: ImportJob[];
};

function validUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function validDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00Z");
  return Number.isNaN(date.getTime()) ? null : value;
}

function text(value: unknown, max = 4000): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function importDailyReport(raw: string) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return { error: "Please sign in again." };
  if (raw.length > 250_000) return { error: "The report is too large. Keep the JSON under 250 KB." };

  let payload: ImportPayload;
  try {
    payload = JSON.parse(raw) as ImportPayload;
  } catch {
    return { error: "This is not valid JSON. Copy only the JSON import block from the daily report." };
  }

  if (!payload || typeof payload !== "object" || !payload.searchRun || !Array.isArray(payload.jobs)) {
    return { error: "The JSON must contain a searchRun object and a jobs array." };
  }
  const run = payload.searchRun;
  const started = new Date(run.started_at);
  const completed = run.completed_at ? new Date(run.completed_at) : null;
  if (!run.started_at || Number.isNaN(started.getTime())) return { error: "The searchRun.started_at value must be a valid ISO date/time." };
  if (run.completed_at && (!completed || Number.isNaN(completed.getTime()) || completed < started)) return { error: "The completion time is invalid or earlier than the start." };

  const counts = [run.jobs_checked, run.new_matches, run.verified_sponsorship_matches];
  if (counts.some((n) => !Number.isInteger(n) || n < 0 || n > 100000)) return { error: "Search counts must be whole numbers from 0 to 100,000." };
  if (run.new_matches > run.jobs_checked || run.verified_sponsorship_matches > run.jobs_checked) return { error: "Search match counts cannot exceed jobs checked." };

  const countriesSearched = [...new Set((run.countries_searched ?? []).filter((c) => countries.includes(c)))];
  if (!countriesSearched.length) return { error: "Select at least one valid target country in countries_searched." };
  if (payload.jobs.length > 100) return { error: "Import up to 100 vacancies at a time." };

  const normalizedJobs: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < payload.jobs.length; i++) {
    const job = payload.jobs[i];
    if (!job || typeof job !== "object") return { error: `Vacancy ${i + 1} is not a valid object.` };
    const employer = text(job.employer, 180);
    const jobTitle = text(job.job_title, 160);
    const country = text(job.country, 40);
    const jobUrl = validUrl(job.job_url);
    const evidenceUrl = validUrl(job.evidence_url);
    const evidence = text(job.sponsorship_evidence, 3000);
    if (!employer || !jobTitle || !countries.includes(country) || !jobUrl) {
      return { error: `Vacancy ${i + 1} needs an employer, target country, job title and valid job_url.` };
    }
    if (!rolePatterns.some((pattern) => pattern.test(jobTitle))) {
      return { error: `“${jobTitle}” is outside your approved chef-role criteria. Remove it or review it manually.` };
    }
    if (job.sponsorship_status !== "Verified" || job.international_candidates_accepted !== true || !evidence || !evidenceUrl) {
      return { error: `“${jobTitle} — ${employer}” is missing explicit international-candidate acceptance or a verifiable sponsorship evidence statement/link. It cannot be imported as a verified match.` };
    }
    const coverage = job.work_permit_cost_coverage ?? "Not stated";
    if (!["Fully covered", "Partially covered", "Not stated", "Not covered"].includes(coverage)) {
      return { error: `Vacancy ${i + 1} has an invalid work-permit cost coverage value.` };
    }
    const dateFound = job.date_found ? validDate(job.date_found) : started.toISOString().slice(0, 10);
    const lastChecked = job.last_checked ? validDate(job.last_checked) : new Date().toISOString().slice(0, 10);
    if (!dateFound || !lastChecked) return { error: `Vacancy ${i + 1} has an invalid date_found or last_checked date.` };
    const url = new URL(jobUrl);
    const jobKey = url.toString().toLowerCase().replace(/\/$/, "").slice(0, 500);
    if (seen.has(jobKey)) continue;
    seen.add(jobKey);
    normalizedJobs.push({
      user_id: userId,
      job_key: jobKey,
      employer,
      job_title: jobTitle,
      country,
      city: text(job.city, 120) || null,
      salary_text: text(job.salary_text, 120) || null,
      contract_type: text(job.contract_type, 120) || null,
      job_status: "Open",
      international_candidates_accepted: true,
      sponsorship_status: "Verified",
      sponsorship_evidence: evidence,
      work_permit_cost_coverage: coverage,
      evidence_url: evidenceUrl,
      job_url: jobUrl,
      application_url: validUrl(job.application_url) ?? null,
      requirements: text(job.requirements, 3000) || null,
      fit_notes: text(job.fit_notes, 2000) || null,
      date_found: dateFound,
      last_checked: lastChecked,
      source_name: text(job.source_name, 120) || null,
    });
  }

  if (normalizedJobs.length > run.verified_sponsorship_matches) {
    return { error: "The jobs array contains more verified vacancies than the verified_sponsorship_matches count. Correct the report counts before importing." };
  }

  const importKey = createHash("sha256").update(JSON.stringify({
    started_at: started.toISOString(),
    countries_searched: countriesSearched,
    jobs_checked: run.jobs_checked,
    new_matches: run.new_matches,
    verified_sponsorship_matches: run.verified_sponsorship_matches,
    jobs: normalizedJobs.map((j) => j.job_key),
  })).digest("hex");

  if (normalizedJobs.length) {
    const { error } = await supabase.from("jobs").upsert(normalizedJobs, { onConflict: "user_id,job_key" });
    if (error) return { error: `Vacancies were not imported: ${error.message}` };
  }

  const { error: runError } = await supabase.from("search_runs").upsert({
    user_id: userId,
    import_key: importKey,
    started_at: started.toISOString(),
    completed_at: completed?.toISOString() ?? null,
    run_type: "scheduled",
    countries_searched: countriesSearched,
    jobs_checked: run.jobs_checked,
    new_matches: run.new_matches,
    verified_sponsorship_matches: run.verified_sponsorship_matches,
    report_text: text(run.report_text, 12000) || null,
  }, { onConflict: "user_id,import_key" });
  if (runError) return { error: `Vacancies were saved, but the search history record failed: ${runError.message}. You can import the same report again safely.` };

  revalidatePath("/import");
  revalidatePath("/jobs");
  revalidatePath("/search-history");
  revalidatePath("/");
  return { success: `Import complete: ${normalizedJobs.length} verified vacancy record(s) saved or updated, and the search run recorded. Re-importing the same report will not create duplicate records.` };
}
