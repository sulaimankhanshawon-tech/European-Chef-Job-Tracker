import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const TINYFISH_RUN_URL = "https://agent.tinyfish.ai/v1/automation/run-async";
const TARGET_COUNTRIES = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Malta", "Romania", "Hungary", "Germany"];

function jsonError(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return jsonError("Please sign in again.", 401);

  const body = await request.json().catch(() => null);
  const jobId = typeof body?.jobId === "string" ? body.jobId : "";

  if (!jobId) return jsonError("Select a saved vacancy first.");

  const [{ data: policy, error: policyError }, { data: job, error: jobError }, { data: candidateProfile }, { data: masterCv }] = await Promise.all([
    supabase.from("application_submission_policies").select("enabled,scope,revoked_at").eq("user_id", userId).maybeSingle(),
    supabase.from("jobs").select("id,employer,job_title,country,city,job_status,international_candidates_accepted,sponsorship_status,sponsorship_evidence,evidence_url,job_url,application_url,requirements,fit_notes,source_name").eq("id", jobId).eq("user_id", userId).maybeSingle(),
    supabase.from("candidate_application_profiles").select("full_name,email,phone,nationality,current_country,whatsapp_number,salary_expectation,availability").eq("user_id", userId).maybeSingle(),
    supabase.from("documents").select("id,title,storage_path").eq("user_id", userId).eq("document_type", "Master CV").not("storage_path", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle()
  ]);
  if (policyError || !policy?.enabled || policy.revoked_at) return jsonError("Standing application authorization is not enabled. Open Automatic Application Engine and review the authorization setting.", 403);
  if (jobError || !job) return jsonError("The selected vacancy is not in your account.", 404);
  if (!TARGET_COUNTRIES.includes(job.country)) return jsonError("This vacancy is outside your approved 11-country search scope.");
  if (job.job_status !== "Open") return jsonError("This vacancy is not marked Open. Recheck the employer listing before preparing it.");
  if (!candidateProfile?.full_name || !candidateProfile.email || !candidateProfile.current_country) {
    return jsonError("Complete your candidate application profile first. Full name, email and current country are needed before the form can be filled.", 409);
  }
  if (!masterCv?.storage_path) {
    return jsonError("Upload your original Master CV in the private Documents Library before starting an application. No CV file is currently available to attach.", 409);
  }

  const scope = policy.scope && typeof policy.scope === "object" ? policy.scope as Record<string, unknown> : {};
  const isAgencySource = typeof job.source_name === "string" && job.source_name.startsWith("Verified agency:");
  const channel: "A" | "B" = isAgencySource ? "B" : "A";
  if (channel === "B") {
    const { data: agencyVacancy, error: agencyVacancyError } = await supabase.from("agency_vacancies")
      .select("id,agency_id,international_candidate_status,sponsorship_status,sponsorship_evidence,evidence_url,vacancy_status,agency:recruitment_agencies!agency_vacancies_agency_id_user_id_fkey(agency_verification_status)")
      .eq("user_id", userId).eq("job_url", job.job_url).maybeSingle();
    const agency = Array.isArray(agencyVacancy?.agency) ? agencyVacancy?.agency[0] : agencyVacancy?.agency;
    if (agencyVacancyError || !agencyVacancy || agency?.agency_verification_status !== "Verified") {
      return jsonError("Channel B requires a currently verified recruitment agency. This vacancy cannot proceed until agency verification is confirmed.");
    }
    if (agencyVacancy.vacancy_status !== "Verified match" || agencyVacancy.international_candidate_status !== "Accepted" || agencyVacancy.sponsorship_status !== "Verified" || !agencyVacancy.sponsorship_evidence || !agencyVacancy.evidence_url) {
      return jsonError("Channel B requires separately verified international-candidate acceptance and employer work-permit support with evidence for this vacancy.");
    }
  }
  if (channel === "A") {
    const hasEvidence = Boolean(job.sponsorship_evidence || job.evidence_url);
    const hasSponsorship = hasEvidence && (job.sponsorship_status === "Verified" || job.sponsorship_status === "Partial");
    const acceptsInternational = job.international_candidates_accepted === true && hasEvidence;
    if (!hasSponsorship && !acceptsInternational) {
      return jsonError("Channel A eligibility is not verified: the employer must show verified work-permit support or explicitly accept international candidates. This vacancy stays out of automatic preparation.");
    }
    if (scope.channel_a_requires_verified_employer_sponsorship === true && !hasSponsorship && !acceptsInternational) {
      return jsonError("The vacancy does not meet the approved Channel A eligibility rule.");
    }
  }

  const roleText = [job.job_title, job.requirements, job.fit_notes].filter(Boolean).join(" ").toLowerCase();
  const directRoleMatch = /junior\s+sous\s+chef|chef\s+de\s+partie|appetizer\s+chef/.test(roleText);
  const sousChefMatch = /sous\s+chef/.test(roleText) && /small restaurant|small kitchen|independent restaurant|boutique restaurant/.test(roleText);
  const gardeMangerMatch = /entremetier|garde\s+manger/.test(roleText) && /appetizer|salad|cold kitchen|cold section|starter/.test(roleText);
  const relatedCookMatch = /chef|cook|kitchen/.test(roleText) && /grill|lebanese|mediterranean|arabic|international cuisine|kitchen leadership/.test(roleText);
  if (!directRoleMatch && !sousChefMatch && !gardeMangerMatch && !relatedCookMatch) {
    return jsonError("This vacancy does not yet have enough recorded role/duty evidence to confirm it matches your approved chef-role criteria. Review the vacancy and update its fit notes first.");
  }

  const destination = job.application_url || job.job_url;
  if (!destination) return jsonError("This vacancy has no valid application destination.");
  let destinationUrl: URL;
  try {
    destinationUrl = new URL(destination);
    const host = destinationUrl.hostname.toLowerCase();
    const privateHost = host === "localhost" || host.endsWith(".local") || host === "127.0.0.1" || host === "169.254.169.254" || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (destinationUrl.protocol !== "https:" || privateHost || destinationUrl.username || destinationUrl.password) return jsonError("The application destination must be a public HTTPS website.");
  } catch {
    return jsonError("This vacancy has no valid HTTPS application destination.");
  }
  const apiKey = process.env.TINYFISH_API_KEY;
  if (!apiKey) return jsonError("The application browser engine is not configured. Add TINYFISH_API_KEY as a server-only Vercel environment variable.", 503);

  const { data: existingApplication, error: applicationLookupError } = await supabase.from("applications")
    .select("id,status").eq("user_id", userId).eq("job_id", jobId).maybeSingle();
  if (applicationLookupError) return jsonError("Could not check the application history: " + applicationLookupError.message, 500);
  if (existingApplication && ["Submitted", "Acknowledged", "Interview", "Offer"].includes(existingApplication.status)) {
    return jsonError("This vacancy already has a recorded submission or later outcome. Duplicate application execution is blocked.", 409);
  }

  const { data: existingTask, error: taskLookupError } = await supabase.from("application_tasks")
    .select("id,status,audit_log").eq("user_id", userId).eq("job_id", jobId).maybeSingle();
  if (taskLookupError) return jsonError("Could not check the application queue: " + taskLookupError.message, 500);
  if (existingTask?.status === "submitted") {
    return jsonError("This vacancy already has a confirmed application task. Duplicate submission is blocked.", 409);
  }
  if (existingTask && ["queued", "in_progress"].includes(existingTask.status)) {
    return NextResponse.json({ ok: true, existing: true, taskId: existingTask.id, status: existingTask.status, message: "An application task is already running. Check its status instead of starting a duplicate." });
  }

  let applicationId = existingApplication?.id;
  if (!applicationId) {
    const { data: created, error } = await supabase.from("applications").insert({
      user_id: userId, job_id: jobId, status: "Preparing",
      date_prepared: new Date().toISOString().slice(0, 10),
      notes: "Application packet opened by the AI Application Centre. It will use verified profile data and stop for unsupported document uploads or legal checkpoints."
    }).select("id").single();
    if (error) return jsonError("Could not create the application record: " + error.message, 500);
    applicationId = created.id;
    await supabase.from("application_events").insert({
      user_id: userId, application_id: applicationId, event_type: "created",
      details: "Application preparation started under the active standing authorization policy."
    });
  }

  const { data: portalConnections } = await supabase.from("application_portal_connections")
    .select("id,portal_url,external_profile_id,connection_status").eq("user_id", userId).eq("connection_status", "connected");
  let destinationProfileId: string | null = null;
  let portalConnectionId: string | null = null;
  try {
    const targetHost = new URL(destination).hostname.toLowerCase();
    const matching = (portalConnections ?? []).find((portal) => {
      if (!portal.external_profile_id || !portal.portal_url) return false;
      try { const savedHost = new URL(portal.portal_url).hostname.toLowerCase(); return targetHost === savedHost || targetHost.endsWith("." + savedHost); } catch { return false; }
    });
    destinationProfileId = matching?.external_profile_id ?? null;
    portalConnectionId = matching?.id ?? null;
  } catch { /* destination was validated above */ }

  let taskId: string;
  if (existingTask) {
    const previousAudit = Array.isArray(existingTask.audit_log) ? existingTask.audit_log : [];
    const { error: resetError } = await supabase.from("application_tasks").update({
      channel, status: "in_progress", eligibility_status: "eligible",
      document_status: "needs_review", pause_reason: null,
      next_action: "Inspect the employer form, fill verified answers, and submit only if the saved authorization and every portal/document/legal gate is satisfied.",
      portal_connection_id: portalConnectionId,
      audit_log: [...previousAudit, { event: "queued", at: new Date().toISOString(), application_id: applicationId, destination, retry_of: existingTask.id }]
    }).eq("id", existingTask.id).eq("user_id", userId);
    if (resetError) return jsonError("Could not reopen the existing application task: " + resetError.message, 500);
    taskId = existingTask.id;
  } else {
    const { data: task, error: taskError } = await supabase.from("application_tasks").insert({
      user_id: userId, job_id: jobId, channel, portal_connection_id: portalConnectionId,
      status: "in_progress", eligibility_status: "eligible", document_status: "needs_review",
      next_action: "Inspect the employer form, fill verified answers, and submit only if the saved authorization and every portal/document/legal gate is satisfied.",
      audit_log: [{ event: "queued", at: new Date().toISOString(), application_id: applicationId, destination }]
    }).select("id").single();
    if (taskError) return jsonError("Could not create an execution task: " + taskError.message, 500);
    taskId = task.id;
  }

  const goal = [
    "You are preparing a job application for the candidate using only facts explicitly supplied in this task.",
    "Open this exact employer application page and inspect the vacancy and application form.",
    "Fill only fields whose answers are explicitly supported by the candidate facts below. Do not guess or invent missing personal data.",
    "Candidate's saved application details (use exact values): Full name: " + candidateProfile.full_name + ". Email: " + candidateProfile.email + ". Phone: " + (candidateProfile.phone || "not supplied") + ". Nationality: " + (candidateProfile.nationality || "not supplied") + ". Current country: " + candidateProfile.current_country + ". WhatsApp: " + (candidateProfile.whatsapp_number || "not supplied") + ". Salary expectation: " + (candidateProfile.salary_expectation || "not supplied") + ". Availability: " + (candidateProfile.availability || "not supplied") + ". Work authorization: requires employer work-permit sponsorship.",
    "Confirmed CV facts: 10+ years culinary experience. Current Sous Chef at Grill Solution Restaurant (Tawoo), Jeddah, Mar 2022-present; Junior Sous Chef at Gazal Express, Jeddah, Feb 2021-Mar 2022; Junior Sous Chef at Zaghloul Restaurant, Beirut, Dec 2014-Jul 2020. Led 9 kitchen staff; reduced food costs 12%; served 400+ guests daily; customer satisfaction 4.7/5. Cuisine: Lebanese, Mediterranean, grill, Arabic and international. Languages: Bengali native, Arabic expert, Hindi expert, Urdu expert, English intermediate. Education: high school diploma in Food & Consumer Studies.",
    "A Master CV is saved privately in the candidate library as " + masterCv.title + ". The file itself is not attached to this remote browser session. If the employer form has a CV upload field, stop and return documents_requested=[\"Master CV upload\"]; never claim it was uploaded. Do not write a cover letter or add a cover-letter message; the candidate asked to defer cover letters.",
    "Do not invent email, phone, address, date of birth, nationality, passport details, work authorization, visa status, salary expectations, availability, references, certifications or legal declarations.",
    "If a required field needs missing personal information, leave it blank and report it as a blocker.",
    "Do not accept terms, consent, declarations, privacy notices or attestations on the candidate's behalf.",
    "Do not bypass CAPTCHA, anti-bot checks, login/security checks or access controls. If encountered, stop and report the checkpoint.",
    "Never claim the saved Master CV has been uploaded; the remote browser has no documented file-transfer channel. If a CV upload control is required, stop and report it as a blocker.",
    "Standing authorization is active for routine qualifying applications. If the form is public/supported, every required field is filled with the exact supplied facts, no CV upload is required, no missing personal answer remains, and no new legal consent, attestation, CAPTCHA, login checkpoint, payment or security control is present, you may submit this exact vacancy once. Do not submit if any prerequisite is unclear.",
    "If the form requests a CV file, stop before submission and report the upload field. Do not attempt to upload a file from a URL or invent an attachment.",
    "Do not write or attach a cover letter; leave optional message/cover-letter fields blank.",
    "Before any submission, check the portal page for an existing application for this exact vacancy. If already submitted, do not submit again.",
    "If all gates pass and the portal accepts the application, submit once and return the visible confirmation text, reference ID, confirmation URL and date. A click alone is not proof.",
    "Return a structured result describing page title, employer, role, form fields found, fields filled, missing required fields, documents requested, login/captcha/security/consent blockers, whether the form reached review, whether the portal confirmed submission, confirmation text/reference/URL and any existing application found.",
    "Vacancy: " + job.job_title + " at " + job.employer + ", " + job.city + ", " + job.country + ". Requirements: " + (job.requirements || "Not recorded") + ". Fit notes: " + (job.fit_notes || "Not recorded") + ". Sponsorship evidence: " + (job.sponsorship_evidence || "Not recorded") + ". Evidence URL: " + (job.evidence_url || "Not recorded") + "."
  ].join("\n");

  let upstream: Response;
  try {
    upstream = await fetch(TINYFISH_RUN_URL, {
      method: "POST",
      headers: { "X-API-Key": apiKey, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        url: destination,
        goal,
        browser_profile: "lite",
        ...(destinationProfileId ? { use_profile: true, profile_id: destinationProfileId } : {}),
        output_schema: {
          type: "object",
          properties: {
            page_title: { type: "string" },
            employer: { type: "string" },
            role: { type: "string" },
            fields_found: { type: "array", items: { type: "string" } },
            fields_filled: { type: "array", items: { type: "string" } },
            missing_required_fields: { type: "array", items: { type: "string" } },
            documents_requested: { type: "array", items: { type: "string" } },
            login_required: { type: "boolean" },
            captcha_or_security_checkpoint: { type: "boolean" },
            consent_or_attestation_required: { type: "boolean" },
            reached_review: { type: "boolean" },
            submitted: { type: "boolean" },
            confirmation_reference: { type: "string" },
            confirmation_text: { type: "string" },
            confirmation_url: { type: "string" },
            existing_application_found: { type: "boolean" },
            summary: { type: "string" }
          },
          required: ["fields_found", "fields_filled", "missing_required_fields", "documents_requested", "login_required", "captcha_or_security_checkpoint", "consent_or_attestation_required", "reached_review", "submitted", "confirmation_reference", "confirmation_text", "confirmation_url", "existing_application_found", "summary"]
        }
      })
    });
  } catch {
    await supabase.from("application_tasks").update({ status: "failed", pause_reason: "Could not reach the browser automation service.", next_action: "Retry after checking TinyFish service and server configuration." }).eq("id", taskId).eq("user_id", userId);
    return jsonError("The browser engine could not be reached. No application was submitted.", 502);
  }

  const queued = await upstream.json().catch(() => null);
  if (!upstream.ok || typeof queued?.run_id !== "string") {
    const message = typeof queued?.error?.message === "string" ? queued.error.message : "The browser engine could not start the application preparation run.";
    await supabase.from("application_tasks").update({ status: "failed", pause_reason: message.slice(0, 500) }).eq("id", task.id).eq("user_id", userId);
    return jsonError(message.slice(0, 400), 502);
  }

  await supabase.from("application_tasks").update({
    audit_log: [{ event: "browser_run_started", at: new Date().toISOString(), run_id: queued.run_id, application_id: applicationId, destination }]
  }).eq("id", task.id).eq("user_id", userId);

  return NextResponse.json({
    ok: true, taskId, applicationId, runId: queued.run_id,
    status: "in_progress",
    message: "Application form inspection and safe field preparation started. The browser is instructed to stop before any submission."
  }, { status: 202 });
}
