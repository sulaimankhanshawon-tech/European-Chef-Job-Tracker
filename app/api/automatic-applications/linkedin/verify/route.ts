import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const LINKEDIN_URL = "https://www.linkedin.com/feed/";
const PROVIDER_KEY = "linkedin";

function safeObservation(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch { /* Keep unstructured output unverified. */ }
  }
  return {};
}

export async function POST() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) {
    return NextResponse.json({ error: "Please sign in to verify the LinkedIn connection." }, { status: 401 });
  }

  const apiKey = process.env.TINYFISH_API_KEY;
  const profileId = process.env.TINYFISH_LINKEDIN_PROFILE_ID || process.env.TINYFISH_INDEED_PROFILE_ID;
  if (!apiKey || !profileId) {
    return NextResponse.json({
      error: "LinkedIn verification is not configured for this website yet. Add TINYFISH_LINKEDIN_PROFILE_ID in Vercel, or reuse the existing TINYFISH_INDEED_PROFILE_ID if it points to the same TinyFish browser profile. TINYFISH_API_KEY must also be configured.",
      code: "TINYFISH_NOT_CONFIGURED",
      required_environment: ["TINYFISH_API_KEY", "TINYFISH_LINKEDIN_PROFILE_ID (or TINYFISH_INDEED_PROFILE_ID)"],
    }, { status: 503 });
  }

  const goal = [
    "Perform a READ-ONLY connection check on the LinkedIn account.",
    "Do not like, comment, share, follow, connect, message, save, apply, edit profile details, or change settings.",
    "Determine whether the browser is signed in by checking for the authenticated LinkedIn feed/navigation and a profile/account menu.",
    "Check for login, re-authentication, CAPTCHA, identity verification, security checkpoints, or a terms/consent prompt. Do not accept terms or consent.",
    "Return JSON with page_title, signed_in (boolean), terms_action_required (boolean), captcha_or_security_checkpoint (boolean), login_required (boolean), and safe_summary (string).",
    "Do not return the account email, phone number, messages, connection list, or other personal data."
  ].join(" ");

  let upstream: Response;
  try {
    upstream = await fetch("https://agent.tinyfish.ai/v1/automation/run-async", {
      method: "POST",
      headers: { "X-API-Key": apiKey, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        url: LINKEDIN_URL,
        goal,
        use_profile: true,
        profile_id: profileId,
        browser_profile: "lite",
        output_schema: {
          type: "object",
          properties: {
            page_title: { type: "string" },
            signed_in: { type: "boolean" },
            terms_action_required: { type: "boolean" },
            captcha_or_security_checkpoint: { type: "boolean" },
            login_required: { type: "boolean" },
            safe_summary: { type: "string" }
          },
          required: ["page_title", "signed_in", "terms_action_required", "captcha_or_security_checkpoint", "login_required", "safe_summary"]
        }
      })
    });
  } catch {
    return NextResponse.json({ error: "The LinkedIn browser check timed out or could not reach TinyFish. No LinkedIn actions were taken." }, { status: 502 });
  }

  const queued = await upstream.json().catch(() => null);
  if (!upstream.ok || typeof queued?.run_id !== "string") {
    const message = typeof queued?.error?.message === "string" ? queued.error.message : "TinyFish could not start the LinkedIn verification.";
    return NextResponse.json({ error: message.slice(0, 400), code: "TINYFISH_RUN_FAILED" }, { status: 502 });
  }

  // TinyFish browser runs can take longer than a synchronous Vercel request.
  // Queue asynchronously, then poll within this route's execution window.
  let completed: Record<string, unknown> | null = null;
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const statusResponse = await fetch(`https://agent.tinyfish.ai/v1/runs/${encodeURIComponent(queued.run_id)}`, {
      headers: { "X-API-Key": apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!statusResponse.ok) {
      return NextResponse.json({ error: "TinyFish started the LinkedIn check but the result could not be retrieved. Please try again shortly.", code: "TINYFISH_RESULT_UNAVAILABLE" }, { status: 502 });
    }
    const statusPayload = await statusResponse.json().catch(() => null);
    if (statusPayload?.status === "COMPLETED") {
      completed = statusPayload as Record<string, unknown>;
      break;
    }
    if (["FAILED", "CANCELLED"].includes(statusPayload?.status)) {
      const message = typeof statusPayload?.error === "string" ? statusPayload.error : "TinyFish could not complete the LinkedIn browser check.";
      return NextResponse.json({ error: message.slice(0, 400), code: "TINYFISH_RUN_FAILED" }, { status: 502 });
    }
  }
  if (!completed) {
    return NextResponse.json({ error: "LinkedIn verification is still running in TinyFish. Please wait a moment and check again; no LinkedIn actions were taken.", code: "TINYFISH_RUN_PENDING" }, { status: 202 });
  }

  const observation = safeObservation(completed.result ?? completed.output ?? completed);
  const signedIn = observation.signed_in === true;
  const termsRequired = observation.terms_action_required === true;
  const checkpoint = observation.captcha_or_security_checkpoint === true;
  const loginRequired = observation.login_required === true;
  const connectionStatus = signedIn && !loginRequired && !checkpoint && !termsRequired ? "connected" : "paused";
  const safeSummary = typeof observation.safe_summary === "string"
    ? observation.safe_summary.slice(0, 500)
    : "LinkedIn connection check completed; inspect the status before continuing.";

  const { error: saveError } = await supabase.from("application_portal_connections").upsert({
    user_id: userId,
    provider_key: PROVIDER_KEY,
    display_name: "LinkedIn",
    portal_url: LINKEDIN_URL,
    connection_method: "browser_profile",
    connection_status: connectionStatus,
    external_profile_id: profileId,
    external_profile_label: "LinkedIn TinyFish browser session",
    connection_checked_at: new Date().toISOString(),
    last_verified_at: signedIn ? new Date().toISOString() : null,
    connection_details: {
      signed_in: signedIn,
      terms_action_required: termsRequired,
      captcha_or_security_checkpoint: checkpoint,
      login_required: loginRequired,
      page_title: typeof observation.page_title === "string" ? observation.page_title.slice(0, 160) : null
    },
    notes: safeSummary,
    updated_at: new Date().toISOString()
  }, { onConflict: "user_id,provider_key" });

  if (saveError) {
    return NextResponse.json({ error: "LinkedIn was checked, but its connection status could not be saved to your tracker." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    connection_status: connectionStatus,
    signed_in: signedIn,
    terms_action_required: termsRequired,
    captcha_or_security_checkpoint: checkpoint,
    login_required: loginRequired,
    page_title: typeof observation.page_title === "string" ? observation.page_title : "LinkedIn Feed",
    summary: safeSummary,
    application_submission_enabled: false,
    note: "This endpoint verifies the LinkedIn session only. It does not browse job listings, message people, or submit applications."
  });
}
