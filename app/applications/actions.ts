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

export async function saveApplication(input: ApplicationInput) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  if (!input.job_id) return { error: "Choose a vacancy first." };
  if (!statuses.includes(input.status)) return { error: "Choose a valid application status." };

  if (submissionProofStatuses.includes(input.status)) {
    if (!input.date_submitted) {
      return { error: "A confirmed submission date is required for this status." };
    }
    if (!input.confirmation_reference.trim()) {
      return { error: "Add the employer or portal confirmation reference (or a brief description of the confirmation email) before recording this as submitted." };
    }
  }

  const { data: job, error: jobError } = await supabase.from("jobs")
    .select("id").eq("id", input.job_id).eq("user_id", userId).maybeSingle();
  if (jobError || !job) return { error: "That vacancy could not be found in your account." };

  const values = {
    user_id: userId,
    job_id: input.job_id,
    status: input.status,
    date_prepared: input.date_prepared || null,
    date_submitted: input.date_submitted || null,
    cv_version: input.cv_version.trim() || null,
    cover_letter_path: input.cover_letter_path.trim() || null,
    confirmation_reference: input.confirmation_reference.trim() || null,
    next_follow_up: input.next_follow_up || null,
    notes: input.notes.trim() || null,
  };

  const result = input.id
    ? await supabase.from("applications").update(values).eq("id", input.id).eq("user_id", userId).select("id").maybeSingle()
    : await supabase.from("applications").insert(values).select("id").single();

  if (result.error) {
    if (result.error.code === "23505") return { error: "An application record already exists for this vacancy. Edit the existing record instead." };
    return { error: result.error.message };
  }
  if (!result.data) return { error: "This application record was not found in your account." };
  revalidatePath("/applications");
  revalidatePath("/readiness");
  revalidatePath("/");
  return { success: input.id ? "Application record updated." : "Application record created." };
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
  revalidatePath("/");
  return { success: "Application record deleted." };
}
