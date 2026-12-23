"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Hungary", "Germany"];

export type SearchRunInput = {
  id?: string;
  started_at: string;
  completed_at: string;
  run_type: string;
  countries_searched: string[];
  jobs_checked: number;
  new_matches: number;
  verified_sponsorship_matches: number;
  report_text: string;
};

export async function saveSearchRun(input: SearchRunInput) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return { error: "Please sign in again." };

  const start = new Date(input.started_at);
  const finish = input.completed_at ? new Date(input.completed_at) : null;
  if (!input.started_at || Number.isNaN(start.getTime())) return { error: "Enter a valid search start date and time." };
  if (input.completed_at && (!finish || Number.isNaN(finish.getTime()) || finish < start)) return { error: "Completion time must be valid and not earlier than the start." };

  const numbers = [input.jobs_checked, input.new_matches, input.verified_sponsorship_matches];
  if (numbers.some((n) => !Number.isInteger(n) || n < 0 || n > 100000)) return { error: "Counts must be whole numbers between 0 and 100,000." };
  if (input.new_matches > input.jobs_checked || input.verified_sponsorship_matches > input.jobs_checked) return { error: "Match counts cannot exceed jobs checked." };

  const countries_searched = [...new Set(input.countries_searched)].filter((c) => countries.includes(c));
  if (!countries_searched.length) return { error: "Select at least one country searched." };
  if (!["scheduled", "manual"].includes(input.run_type)) return { error: "Invalid search type." };

  const record = {
    user_id: userId,
    started_at: start.toISOString(),
    completed_at: finish?.toISOString() ?? null,
    run_type: input.run_type,
    countries_searched,
    jobs_checked: input.jobs_checked,
    new_matches: input.new_matches,
    verified_sponsorship_matches: input.verified_sponsorship_matches,
    report_text: input.report_text.trim() || null,
  };

  const query = input.id
    ? supabase.from("search_runs").update(record).eq("id", input.id).eq("user_id", userId)
    : supabase.from("search_runs").insert(record);
  const { error } = await query;
  if (error) return { error: error.message };
  revalidatePath("/search-history");
  revalidatePath("/");
  return { success: "Search run saved." };
}

export async function deleteSearchRun(id: string) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) return { error: "Please sign in again." };
  const { error } = await supabase.from("search_runs").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/search-history");
  revalidatePath("/");
  return { success: "Search run deleted." };
}
