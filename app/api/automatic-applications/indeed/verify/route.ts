import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const INDEED_URL = "https://ie.indeed.com/myjobs";
const PROVIDER_KEY = "indeed-ireland";

function safeObservation(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch { /* Treat non-JSON agent output as an unverified observation. */ }
  }
  return {};
}

export async function POST() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) {
    return NextResponse.json({ error: "Please sign in to verify the Indeed connection." }, { status: 401 });
  }

  const apiKey = process.env.TINYFISH_API_KEY;
  const profileId = process.env.TINYFISH_INDEED_PROFILE_ID;
  if (!apiKey || !profileId) {
    return NextResponse.json({
      error: "TinyFish is not configured for this website yet. Add TINYFISH_API_KEY and TINYFISH_INDEED_PROFILE_ID to Vercel Environment Variables, then redeploy.",
      code: "TINYFISH_NOT_CONFIGURED",
      required_environment: ["TINYFISH_API_KEY", "TINYFISH_INDEED_PROFILE_ID"],
    }, { status: 503 });
  }

  const goal = [
    "Perform a READ-ONLY connection check on the Indeed candidate account.",
    "Do not click Accept, Agree, Continue, Submit, Apply, Save, or any control that changes account state.",
    "Do not apply to or save any job, send any message, edit profile details, or change settings.",
    "Determine whether the browser is signed in by checking for authenticated candidate navigation, My Jobs tabs, and a Sign out link.",
    "Check whether a Terms of Service or arbitration agreement modal requires the account holder to review and accept it. Do not accept it.",
    "Check for CAPTCHA, identity verification, login, re-authentication, or security checkpoints.",
    "Return a concise JSON result with: page_title, signed_in (boolean), terms_action_required (boolean), captcha_or_security_checkpoint (boolean), login_required (boolean), and safe_summary (string).",
    "Do not return the account email address, phone number, or other personal data."
  ].join(" ");

  let upstream: Response;
  try {
    upstream = await fetch("https://agent.tinyfish.ai/v1/automation/run", {
      method: "POST",
      headers: { "X-API-Key": apiKey, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(55_000),
      body: JSON.stringify({
        url: INDEED_URL,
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
    return NextResponse.json({ error: "The Indeed browser check timed out or could not reach TinyFish. No application was submitted." }, { status: 502 });
  }

  const payload = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    const message = typeof payload?.error?.message === "string" ? payload.error.message : "TinyFish could not verify the Indeed session.";
    return NextResponse.json({ error: message.slice(0, 400), code: "TINYFISH_RUN_FAILED" }, { status: 502 });
  }

  const observation = safeObservation(payload?.result ?? payload?.output ?? payload);
  const signedIn = observation.signed_in === true;
  const termsRequired = observation.terms_action_required === true;
  const checkpoint = observation.captcha_or_security_checkpoint === true;
  const loginRequired = observation.login_required === true;
  const connectionStatus = signedIn && !loginRequired && !checkpoint && !termsRequired ? "connected" : "paused";
  const safeSummary = typeof observation.safe_summary === "string"
    ? observation.safe_summary.slice(0, 500)
    : "Indeed connection check completed; inspect the status before enabling applications.";

  const { error: saveError } = await supabase.from("application_portal_connections").upsert({
    user_id: userId,
    provider_key: PROVIDER_KEY,
    display_name: "Indeed Ireland",
    portal_url: INDEED_URL,
    connection_method: "browser_profile",
    connection_status: connectionStatus,
    external_profile_id: profileId,
    external_profile_label: "Indeed candidate browser session",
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
    return NextResponse.json({ error: "Indeed was checked, but its connection status could not be saved to your tracker." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    connection_status: connectionStatus,
    signed_in: signedIn,
    terms_action_required: termsRequired,
    captcha_or_security_checkpoint: checkpoint,
    login_required: loginRequired,
    page_title: typeof observation.page_title === "string" ? observation.page_title : "Indeed My Jobs",
    summary: safeSummary,
    application_submission_enabled: false,
    note: "This endpoint verifies the session only. It never fills or submits a job application."
  });
}
