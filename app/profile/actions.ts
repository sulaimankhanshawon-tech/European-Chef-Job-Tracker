"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type CandidateProfileInput = {
  full_name: string;
  current_location: string;
  target_countries: string[];
  target_roles: string[];
  international_candidate: boolean;
  requires_work_permit_sponsorship: boolean;
};

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Malta", "Romania", "Hungary", "Germany"];
const roles = ["Junior Sous Chef", "Chef de Partie", "Appetizer Chef", "Sous Chef (small restaurant)"];

export async function saveCandidateProfile(input: CandidateProfileInput) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  if (authError || !data?.claims?.sub) return { error: "Please sign in again." };

  const full_name = input.full_name.trim();
  const current_location = input.current_location.trim();
  const target_countries = [...new Set(input.target_countries)].filter((v) => countries.includes(v));
  const target_roles = [...new Set(input.target_roles)].filter((v) => roles.includes(v));

  if (!current_location) return { error: "Enter your current location." };
  if (target_countries.length === 0) return { error: "Choose at least one target country." };
  if (target_roles.length === 0) return { error: "Choose at least one target role." };

  const { error } = await supabase.from("profiles").upsert({
    user_id: data.claims.sub,
    full_name: full_name || null,
    current_location,
    target_countries,
    target_roles,
    international_candidate: input.international_candidate,
    requires_work_permit_sponsorship: input.requires_work_permit_sponsorship,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  if (error) return { error: error.message };
  revalidatePath("/");
  revalidatePath("/profile");
  return { success: "Candidate profile saved." };
}
