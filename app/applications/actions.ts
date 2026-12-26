"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ApplicationInput = {
  id?: string;
  job_id: string;
  status: string;
  date_prepared: string;
  date_submitted: string;
  cv_version: string;
  cover_letter_path: string;
  confirmation_reference: string;
  next_follow_up: string;
  notes: string;
};

const statuses = ["Saved", "Preparing", "Ready to apply", "Submitted", "Acknowledged", "Interview", "Offer", "Rejected", "Withdrawn", "Blocked"];
const submissionProofStatuses = ["Submitted", "Acknowledged", "Interview", "Offer"];
const statusEvent: Record<string, string | null> = {
  "Submitted": "submitted", "Acknowledged": "confirmation_received", "Interview": "note",
  "Offer": "offer_received", "Rejected": "rejected", "Preparing": "note", "Ready to apply": "note",
};

export async function saveApplication(input: ApplicationInput) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  if (!input.job_id) return { error: "Choose a vacancy first." };
  if (!statuses.includes(input.status)) return { error: "Choose a valid application status." };
  if (submissionProofStatuses.includes(input.status)) {
    if (!input.date_submitted) return { error: "A confirmed submission date is required for this status." };
    if (!input.confirmation_reference.trim()) return { error: "Add the employer or portal confirmation reference before recording this as submitted." };
  }

  const { data: job, error: jobError } = await supabase.from("jobs")
    .select("id,employer,job_title").eq("id", input.job_id).eq("user_id", userId).maybeSingle();
  if (jobError || !job) return { error: "That vacancy could not be found in your account." };

  let previousStatus: string | null = null;
  if (input.id) {
    const { data: previous, error } = await supabase.from("applications").select("status")
      .eq("id", input.id).eq("user_id", userId).maybeSingle();
    if (error || !previous) return { error: "This application record was not found in your account." };
    previousStatus = previous.status;
  }

  const values = {
    user_id: userId, job_id: input.job_id, status: input.status,
    date_prepared: input.date_prepared || null, date_submitted: input.date_submitted || null,
    cv_version: input.cv_version.trim() || null, cover_letter_path: input.cover_letter_path.trim() || null,
    confirmation_reference: input.confirmation_reference.trim() || null,
    next_follow_up: input.next_follow_up || null, notes: input.notes.trim() || null,
  };
  const result = input.id
    ? await supabase.from("applications").update(values).eq("id", input.id).eq("user_id", userId).select("id").maybeSingle()
    : await supabase.from("applications").insert(values).select("id").single();

  if (result.error) {
    if (result.error.code === "23505") return { error: "An application record already exists for this vacancy. Edit the existing record instead." };
    return { error: result.error.message };
  }
  if (!result.data) return { error: "This application record was not found in your account." };

  const applicationId = result.data.id;
  const eventType = input.id ? (previousStatus === input.status ? null : statusEvent[input.status]) : "created";
  let eventWarning: string | null = null;
  if (eventType) {
    const details = input.id
      ? `Status changed from ${previousStatus} to ${input.status} for ${job.job_title} at ${job.employer}.${input.confirmation_reference.trim() ? " Evidence: " + input.confirmation_reference.trim() : ""}`
      : `Application record created for ${job.job_title} at ${job.employer}.`;
    const { error: eventError } = await supabase.from("application_events").insert({
      user_id: userId, application_id: applicationId, event_type: eventType, details,
      ...(input.status === "Submitted" && input.date_submitted ? { event_at: new Date(input.date_submitted + "T12:00:00Z").toISOString() } : {}),
    });
    if (eventError) eventWarning = "Application saved, but its timeline event could not be recorded: " + eventError.message;
  }
  revalidatePath("/applications");
  revalidatePath("/application-timeline");
  revalidatePath("/readiness");
  revalidatePath("/");
  return { success: eventWarning ?? (input.id ? "Application record updated." : "Application record created.") };
}

export async function startApplication(jobId: string) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  if (!jobId || typeof jobId !== "string") return { error: "Choose a valid vacancy." };

  const { data: job, error: jobError } = await supabase.from("jobs")
    .select("id,employer,job_title,job_status").eq("id", jobId).eq("user_id", userId).maybeSingle();
  if (jobError || !job) return { error: "This vacancy could not be found in your account." };
  if (job.job_status !== "Open") return { error: "This vacancy is not marked Open. Recheck the employer listing before preparing an application." };

  const { data: existing, error: existingError } = await supabase.from("applications")
    .select("id,status").eq("job_id", jobId).eq("user_id", userId).maybeSingle();
  if (existingError) return { error: existingError.message };
  if (existing) return { success: "An application record already exists for this vacancy.", applicationId: existing.id, existing: true };

  const { data: created, error } = await supabase.from("applications").insert({
    user_id: userId, job_id: jobId, status: "Preparing",
    date_prepared: new Date().toISOString().slice(0, 10),
    notes: "Preparation started from Job Tracker. Sponsorship and international-candidate eligibility must be verified before submission.",
  }).select("id").single();
  if (error) {
    if (error.code === "23505") {
      const { data: duplicate } = await supabase.from("applications").select("id").eq("job_id", jobId).eq("user_id", userId).maybeSingle();
      if (duplicate) return { success: "An application record already exists for this vacancy.", applicationId: duplicate.id, existing: true };
    }
    return { error: error.message };
  }

  const { error: eventError } = await supabase.from("application_events").insert({
    user_id: userId, application_id: created.id, event_type: "created",
    details: `Application preparation started for ${job.job_title} at ${job.employer}. Submission remains blocked until eligibility, documents and required answers are checked.`,
  });
  revalidatePath("/applications");
  revalidatePath("/readiness");
  revalidatePath("/application-timeline");
  revalidatePath("/jobs");
  return { success: eventError ? "Application created; its timeline event could not be recorded." : "Application preparation started.", applicationId: created.id, existing: false };
}

export async function deleteApplication(id: string) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  const { data: deleted, error } = await supabase.from("applications")
    .delete().eq("id", id).eq("user_id", userId).select("id").maybeSingle();
  if (error) return { error: error.message };
  if (!deleted) return { error: "This application record was not found in your account." };
  revalidatePath("/applications");
  revalidatePath("/application-timeline");
  revalidatePath("/");
  return { success: "Application record deleted." };
}
