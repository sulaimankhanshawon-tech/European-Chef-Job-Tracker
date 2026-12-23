"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type InterviewInput = {
  id?: string;
  application_id: string;
  interview_at: string;
  timezone: string;
  interview_type: string;
  interviewer: string;
  meeting_url: string;
  outcome: string;
  preparation_notes: string;
};

const types = ["Phone", "Video", "In person", "Practical test", "Trial shift", "Other"];
const outcomes = ["Scheduled", "Awaiting feedback", "Passed to next stage", "Offer received", "Rejected", "Cancelled", "Rescheduled"];

export async function saveInterview(input: InterviewInput) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  if (!input.application_id) return { error: "Choose the application this interview belongs to." };
  if (input.interview_type && !types.includes(input.interview_type)) return { error: "Choose a valid interview type." };
  if (input.outcome && !outcomes.includes(input.outcome)) return { error: "Choose a valid interview status." };
  if (input.meeting_url.trim()) {
    try {
      const parsed = new URL(input.meeting_url.trim());
      if (!["https:", "http:"].includes(parsed.protocol)) throw new Error("invalid");
    } catch { return { error: "Enter a valid meeting URL." }; }
  }
  const { data: application, error: appError } = await supabase.from("applications")
    .select("id").eq("id", input.application_id).eq("user_id", userId).maybeSingle();
  if (appError || !application) return { error: "The selected application was not found in your account." };

  const values = {
    user_id: userId,
    application_id: input.application_id,
    interview_at: input.interview_at ? new Date(input.interview_at).toISOString() : null,
    timezone: input.timezone.trim() || "Asia/Riyadh",
    interview_type: input.interview_type || null,
    interviewer: input.interviewer.trim() || null,
    meeting_url: input.meeting_url.trim() || null,
    outcome: input.outcome || "Scheduled",
    preparation_notes: input.preparation_notes.trim() || null,
  };
  if (input.interview_at && Number.isNaN(Date.parse(input.interview_at))) return { error: "Enter a valid interview date and time." };

  const result = input.id
    ? await supabase.from("interviews").update(values).eq("id", input.id).eq("user_id", userId).select("id").maybeSingle()
    : await supabase.from("interviews").insert(values).select("id").single();
  if (result.error) return { error: result.error.message };
  if (!result.data) return { error: "Interview record not found. Refresh and try again." };
  revalidatePath("/interviews");
  revalidatePath("/");
  return { success: input.id ? "Interview updated." : "Interview saved." };
}

export async function deleteInterview(id: string) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  const { data: deleted, error } = await supabase.from("interviews").delete()
    .eq("id", id).eq("user_id", userId).select("id").maybeSingle();
  if (error) return { error: error.message };
  if (!deleted) return { error: "Interview record not found." };
  revalidatePath("/interviews");
  revalidatePath("/");
  return { success: "Interview deleted." };
}
