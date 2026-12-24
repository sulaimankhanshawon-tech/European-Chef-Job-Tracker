"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function updateFollowUp(input: { application_id: string; next_follow_up: string; completed: boolean }) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };
  if (!input.application_id) return { error: "Choose a valid application." };
  const { data: application, error: appError } = await supabase.from("applications")
    .select("id,job_id,next_follow_up").eq("id", input.application_id).eq("user_id", userId).maybeSingle();
  if (appError || !application) return { error: "Application not found in your account." };

  if (input.completed) {
    if (!application.next_follow_up) return { error: "There is no pending follow-up to complete." };
    const { error: eventError } = await supabase.from("application_events").insert({
      user_id: userId, application_id: application.id, event_type: "follow_up",
      event_at: new Date().toISOString(), details: "Follow-up marked complete by the candidate.",
    });
    if (eventError) return { error: "Could not record the completed follow-up: " + eventError.message };
    const { error } = await supabase.from("applications").update({ next_follow_up: null })
      .eq("id", application.id).eq("user_id", userId);
    if (error) return { error: error.message };
  } else {
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(input.next_follow_up)) return { error: "Choose a valid follow-up date." };
    const parsed = new Date(input.next_follow_up + "T12:00:00Z");
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== input.next_follow_up) return { error: "Choose a valid follow-up date." };
    const { error } = await supabase.from("applications").update({ next_follow_up: input.next_follow_up })
      .eq("id", application.id).eq("user_id", userId);
    if (error) return { error: error.message };
  }

  revalidatePath("/follow-ups");
  revalidatePath("/applications");
  revalidatePath("/application-timeline");
  revalidatePath("/");
  return { success: input.completed ? "Follow-up completed and added to your timeline." : "Follow-up date updated." };
}
