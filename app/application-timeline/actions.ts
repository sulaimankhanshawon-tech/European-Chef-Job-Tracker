"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const allowed = ["note", "follow_up", "cv_prepared", "cover_letter_prepared"] as const;

export async function addTimelineNote(input: { application_id: string; event_type: string; event_at: string; details: string }) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  if (!input.application_id || !allowed.includes(input.event_type as typeof allowed[number])) return { error: "Choose a valid activity type." };
  const details = input.details.trim();
  if (!details || details.length > 2000) return { error: "Enter details (maximum 2,000 characters)." };
  const { data: application, error: appError } = await supabase.from("applications")
    .select("id").eq("id", input.application_id).eq("user_id", userId).maybeSingle();
  if (appError || !application) return { error: "Application not found in your account." };
  const at = input.event_at ? new Date(input.event_at) : new Date();
  if (Number.isNaN(at.getTime())) return { error: "Enter a valid date and time." };
  const { error } = await supabase.from("application_events").insert({
    user_id: userId, application_id: input.application_id, event_type: input.event_type,
    event_at: at.toISOString(), details,
  });
  if (error) return { error: error.message };
  revalidatePath("/application-timeline");
  return { success: "Activity saved." };
}
