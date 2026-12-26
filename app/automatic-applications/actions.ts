"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function addPortalConnection(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const displayName = String(formData.get("display_name") || "").trim();
  const providerKey = String(formData.get("provider_key") || "").trim().toLowerCase();
  const portalUrl = String(formData.get("portal_url") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  if (!displayName || !/^[a-z0-9][a-z0-9_-]{1,60}$/.test(providerKey)) {
    redirect("/automatic-applications?error=Enter%20a%20portal%20name%20and%20valid%20provider%20key");
  }
  let parsed: URL;
  try { parsed = new URL(portalUrl); } catch {
    redirect("/automatic-applications?error=Enter%20a%20valid%20portal%20URL");
  }
  if (parsed.protocol !== "https:") redirect("/automatic-applications?error=Only%20HTTPS%20portal%20URLs%20are%20accepted");

  const { error } = await supabase.from("application_portal_connections").upsert({
    user_id: userId,
    provider_key: providerKey,
    display_name: displayName,
    portal_url: parsed.toString(),
    connection_method: "browser_profile",
    connection_status: "not_connected",
    notes: notes || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,provider_key" });
  if (error) redirect("/automatic-applications?error=Portal%20could%20not%20be%20saved");
  revalidatePath("/automatic-applications");
  redirect("/automatic-applications?saved=1");
}

export async function enableStandingAuthorization(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) redirect("/login");

  if (formData.get("standing_authorization") !== "yes") {
    redirect("/automatic-applications?error=Confirm%20the%20standing%20authorization%20checkbox");
  }

  const now = new Date().toISOString();
  const { error } = await supabase.from("application_submission_policies").upsert({
    user_id: userId,
    enabled: true,
    authorization_version: "2026-12-26-v2",
    scope: { countries: ["Ireland","Croatia","Poland","Slovenia","Austria","Switzerland","Liechtenstein","Malta","Romania","Hungary","Germany"], roles: ["Junior Sous Chef", "Chef de Partie", "Appetizer Chef", "Sous Chef (small restaurants)", "Entremetier/Garde Manger when duties match"], routine_per_job_approval: false, tailor_cv_and_cover_letter: true, channel_b_requires_verified_legitimate_agency: true, channel_a_requires_verified_employer_sponsorship: true, channel_a_eligibility_rule: "Verified employer sponsorship OR explicit verified international-candidate acceptance", channel_b_assesses_employer_sponsorship_separately: true },
    authorized_at: now,
    revoked_at: null,
    updated_at: now,
  }, { onConflict: "user_id" });
  if (error) redirect("/automatic-applications?error=Standing%20authorization%20could%20not%20be%20saved");
  revalidatePath("/automatic-applications");
  redirect("/automatic-applications?authorization=enabled");
}

export async function revokeStandingAuthorization(): Promise<void> {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const now = new Date().toISOString();
  const { error } = await supabase.from("application_submission_policies")
    .update({ enabled: false, revoked_at: now, updated_at: now })
    .eq("user_id", userId);
  if (error) redirect("/automatic-applications?error=Authorization%20could%20not%20be%20revoked");
  revalidatePath("/automatic-applications");
  redirect("/automatic-applications?authorization=revoked");
}


export async function saveCandidateApplicationProfile(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const fullName = String(formData.get("full_name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const nationality = String(formData.get("nationality") || "").trim();
  const currentCountry = String(formData.get("current_country") || "").trim();
  const whatsapp = String(formData.get("whatsapp_number") || "").trim();
  const salary = String(formData.get("salary_expectation") || "").trim();
  const availability = String(formData.get("availability") || "").trim();

  if (!fullName || fullName.length > 160) redirect("/automatic-applications?profile_error=Enter%20your%20full%20name");
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) redirect("/automatic-applications?profile_error=Enter%20a%20valid%20email");
  if (!currentCountry || currentCountry.length > 100) redirect("/automatic-applications?profile_error=Enter%20your%20current%20country");
  if (phone.length > 40 || whatsapp.length > 40 || nationality.length > 100 || salary.length > 100 || availability.length > 100) {
    redirect("/automatic-applications?profile_error=Please%20check%20the%20length%20of%20your%20details");
  }

  const { error } = await supabase.from("candidate_application_profiles").upsert({
    user_id: userId, full_name: fullName, email, phone: phone || null,
    nationality: nationality || null, current_country: currentCountry,
    whatsapp_number: whatsapp || null,
    work_authorization_status: "Requires employer work-permit sponsorship",
    salary_expectation: salary || null, availability: availability || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) redirect("/automatic-applications?profile_error=Could%20not%20save%20your%20candidate%20profile");
  revalidatePath("/automatic-applications");
  revalidatePath("/application-centre");
  redirect("/automatic-applications?profile_saved=1");
}
