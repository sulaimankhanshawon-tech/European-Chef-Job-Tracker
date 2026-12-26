import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

function objectValue(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    try { const parsed = JSON.parse(value); if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>; } catch { /* unstructured result */ }
  }
  return {};
}
function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 50) : [];
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return NextResponse.json({ ok: false, error: "Please sign in again." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const taskId = typeof body?.taskId === "string" ? body.taskId : "";
  if (!taskId) return NextResponse.json({ ok: false, error: "A task ID is required." }, { status: 400 });

  const { data: task, error } = await supabase.from("application_tasks")
    .select("id,status,audit_log,job_id").eq("id", taskId).eq("user_id", userId).maybeSingle();
  if (error || !task) return NextResponse.json({ ok: false, error: "Application task not found." }, { status: 404 });

  const audit = Array.isArray(task.audit_log) ? task.audit_log as Array<Record<string, unknown>> : [];
  const started = [...audit].reverse().find((item) => item.event === "browser_run_started");
  const runId = typeof started?.run_id === "string" ? started.run_id : "";
  if (!runId) return NextResponse.json({ ok: false, error: "This task has no recoverable browser run ID." }, { status: 409 });

  const apiKey = process.env.TINYFISH_API_KEY;
  if (!apiKey) return NextResponse.json({ ok: false, error: "TinyFish server configuration is missing." }, { status: 503 });

  let response: Response;
  try {
    response = await fetch("https://agent.tinyfish.ai/v1/runs/" + encodeURIComponent(runId), {
      headers: { "X-API-Key": apiKey }, cache: "no-store", signal: AbortSignal.timeout(15_000)
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not retrieve the browser run. Retry this same task; do not start a duplicate." }, { status: 502 });
  }
  if (!response.ok) return NextResponse.json({ ok: false, error: "Browser run status is temporarily unavailable. Retry this same task." }, { status: 502 });
  const payload = await response.json().catch(() => null);
  const runStatus = typeof payload?.status === "string" ? payload.status : "UNKNOWN";

  if (["PENDING", "RUNNING", "QUEUED"].includes(runStatus)) {
    return NextResponse.json({ ok: true, taskId, status: runStatus.toLowerCase(), message: "The same browser run is still working. Check again shortly." }, { status: 202 });
  }
  if (runStatus !== "COMPLETED") {
    const reason = typeof payload?.error === "string" ? payload.error.slice(0, 500) : "The browser run did not complete.";
    await supabase.from("application_tasks").update({
      status: "failed", pause_reason: reason, next_action: "Review the browser error before retrying. Do not create a duplicate application."
    }).eq("id", taskId).eq("user_id", userId);
    return NextResponse.json({ ok: false, taskId, status: "failed", error: reason }, { status: 502 });
  }

  const result = objectValue(payload.result ?? payload.output ?? payload);
  const missing = stringArray(result.missing_required_fields);
  const filled = stringArray(result.fields_filled);
  const documents = stringArray(result.documents_requested);
  const login = result.login_required === true;
  const captcha = result.captcha_or_security_checkpoint === true;
  const consent = result.consent_or_attestation_required === true;
  const reachedReview = result.reached_review === true;
  const browserClaimsSubmission = result.submitted === true;
  const confirmationReference = typeof result.confirmation_reference === "string" ? result.confirmation_reference.trim().slice(0, 200) : "";
  const confirmationText = typeof result.confirmation_text === "string" ? result.confirmation_text.trim().slice(0, 1000) : "";
  let confirmationUrl = typeof result.confirmation_url === "string" ? result.confirmation_url.trim().slice(0, 1000) : "";\n  try { if (confirmationUrl && new URL(confirmationUrl).protocol !== "https:") confirmationUrl = ""; } catch { confirmationUrl = ""; }
  const existingApplicationFound = result.existing_application_found === true;
  const confirmedSubmission = browserClaimsSubmission && Boolean(confirmationReference && confirmationText)
    && reachedReview && !missing.length && !documents.length && !login && !captcha && !consent && !existingApplicationFound;

  let status = "awaiting_approval";
  let pauseReason = "The employer form preparation result is awaiting review. No confirmed portal receipt has been observed.";
  let nextAction = "Review any remaining employer requirements and verify the form result.";
  if (login) { status = "awaiting_login"; pauseReason = "The employer portal requires a sign-in that is not verified for this destination."; nextAction = "Connect and verify the correct employer-portal browser profile."; }
  else if (captcha) { status = "awaiting_captcha"; pauseReason = "A CAPTCHA or security checkpoint was encountered."; nextAction = "Complete the checkpoint manually in the browser, then restart only after confirming the form state."; }
  else if (consent) { status = "awaiting_approval"; pauseReason = "The employer requires a consent, privacy acknowledgement or legal attestation."; nextAction = "Read and complete the required declaration yourself."; }
  else if (missing.length || documents.length) { status = "awaiting_personal_info"; pauseReason = [missing.length ? "Missing required fields: " + missing.join("; ") : "", documents.length ? "Documents requested: " + documents.join("; ") : ""].filter(Boolean).join(" | "); nextAction = "Supply the missing information or verified documents; the system will not guess or fabricate them."; }
  else if (!reachedReview) { status = "blocked"; pauseReason = "The browser did not reach a clear application review stage."; nextAction = "Inspect the employer page and determine whether this portal is supported."; }
  if (existingApplicationFound) {
    status = "blocked";
    pauseReason = "The employer portal indicated an existing application for this vacancy. The system did not submit another application.";
    nextAction = "Check the existing application in the employer portal read-only; do not reapply.";
  } else if (browserClaimsSubmission && !confirmedSubmission) {
    status = "blocked";
    pauseReason = "The browser reported a submission but did not provide a complete confirmation reference and confirmation text. Submission status is UNKNOWN.";
    nextAction = "Check the employer application history read-only. Do not submit again unless the portal confirms no application exists.";
  } else if (confirmedSubmission) {
    status = "submitted";
    pauseReason = null;
    nextAction = "Application submission confirmed by the employer portal. Monitor the employer's response.";
  }

  const entry = {
    event: "browser_preparation_completed", at: new Date().toISOString(), run_id: runId,
    run_status: runStatus, page_title: typeof result.page_title === "string" ? result.page_title.slice(0, 180) : null,
    employer: typeof result.employer === "string" ? result.employer.slice(0, 180) : null,
    role: typeof result.role === "string" ? result.role.slice(0, 180) : null,
    fields_found: stringArray(result.fields_found), fields_filled: filled,
    missing_required_fields: missing, documents_requested: documents,
    login_required: login, captcha_or_security_checkpoint: captcha,
    consent_or_attestation_required: consent, reached_review: reachedReview,
    browser_claimed_submission: browserClaimsSubmission, confirmed_submission: confirmedSubmission,
    confirmation_reference: confirmationReference || null, confirmation_text: confirmationText || null,
    confirmation_url: confirmationUrl || null, existing_application_found: existingApplicationFound,
    summary: typeof result.summary === "string" ? result.summary.slice(0, 1200) : "Browser preparation completed."
  };
  const { error: saveError } = await supabase.from("application_tasks").update({
    status, pause_reason: pauseReason, next_action: nextAction,
    document_status: documents.length ? "needs_review" : "ready",
    ...(confirmedSubmission ? {
      submission_confirmed_at: new Date().toISOString(),
      confirmation_reference: confirmationReference,
      external_application_id: confirmationReference,
      result_evidence_url: confirmationUrl || null
    } : {}),
    audit_log: [...audit, entry]
  }).eq("id", taskId).eq("user_id", userId);
  if (saveError) return NextResponse.json({ ok: false, error: "The browser result was received but could not be saved to the application task." }, { status: 500 });
  const applicationId = typeof started?.application_id === "string" ? started.application_id : null;
  if (applicationId && confirmedSubmission) {
    const submittedAt = new Date().toISOString();
    await supabase.from("applications").update({
      status: "Submitted", date_submitted: submittedAt.slice(0, 10),
      confirmation_reference: confirmationReference,
      notes: "Submitted through the authorized application workflow. Portal confirmation: " + confirmationText
    }).eq("id", applicationId).eq("user_id", userId);
    await supabase.from("application_events").insert({
      user_id: userId, application_id: applicationId, event_type: "submitted",
      details: "Employer portal confirmed submission. Reference: " + confirmationReference + ". Confirmation: " + confirmationText,
      event_at: submittedAt
    });
  } else if (applicationId) {
    await supabase.from("application_events").insert({
      user_id: userId, application_id: applicationId, event_type: "note",
      details: `Browser application result: ${status}. Fields filled: ${filled.join(", ") || "none"}. Missing information: ${missing.join(", ") || "none reported"}. ${confirmedSubmission ? "Portal confirmation recorded." : "No confirmed submission recorded."}`
    });
  }

  return NextResponse.json({
    ok: true, taskId, status, pauseReason, nextAction,
    pageTitle: entry.page_title, fieldsFound: entry.fields_found, fieldsFilled: filled,
    missingRequiredFields: missing, documentsRequested: documents,
    loginRequired: login, captchaOrSecurityCheckpoint: captcha,
    consentOrAttestationRequired: consent, reachedReview,
    submitted: confirmedSubmission,
    confirmationReference: confirmedSubmission ? confirmationReference : null,
    confirmationText: confirmedSubmission ? confirmationText : null,
    confirmationUrl: confirmedSubmission ? confirmationUrl : null,
    summary: entry.summary
  });
}
