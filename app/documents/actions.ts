"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const types = ["Master CV", "Tailored CV", "Cover Letter", "Certificate", "Reference", "Work Permit", "Passport", "Other"];

export type DocumentInput = {
  title: string;
  document_type: string;
  version_label: string;
  storage_path: string;
  job_id: string;
  application_id: string;
  notes: string;
};

export async function saveDocument(input: DocumentInput) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };

  const title = input.title.trim();
  if (!title || title.length > 160) return { error: "Enter a document title (maximum 160 characters)." };
  if (!types.includes(input.document_type)) return { error: "Choose a valid document type." };
  if (!input.storage_path.startsWith(`${userId}/`) || input.storage_path.includes("..")) {
    return { error: "The uploaded file path is not valid for your account." };
  }

  if (input.job_id) {
    const { data: job, error } = await supabase.from("jobs").select("id").eq("id", input.job_id).eq("user_id", userId).maybeSingle();
    if (error || !job) return { error: "The selected vacancy was not found in your account." };
  }
  if (input.application_id) {
    const { data: app, error } = await supabase.from("applications").select("id,job_id").eq("id", input.application_id).eq("user_id", userId).maybeSingle();
    if (error || !app) return { error: "The selected application was not found in your account." };
    if (input.job_id && app.job_id !== input.job_id) return { error: "The selected application belongs to a different vacancy. Choose the matching vacancy or clear the vacancy link." };
  }

  const { error } = await supabase.from("documents").insert({
    user_id: userId,
    title,
    document_type: input.document_type,
    version_label: input.version_label.trim() || null,
    storage_path: input.storage_path,
    job_id: input.job_id || null,
    application_id: input.application_id || null,
    notes: input.notes.trim() || null,
  });
  if (error) return { error: error.message };
  let timelineWarning: string | null = null;
  if (input.application_id && ["Tailored CV", "Cover Letter"].includes(input.document_type)) {
    const { error: eventError } = await supabase.from("application_events").insert({
      user_id: userId,
      application_id: input.application_id,
      event_type: input.document_type === "Tailored CV" ? "cv_prepared" : "cover_letter_prepared",
      details: `${input.document_type} saved: ${title}${input.version_label.trim() ? " (" + input.version_label.trim() + ")" : ""}.`,
    });
    if (eventError) timelineWarning = " Document saved, but its timeline event could not be recorded: " + eventError.message;
  }
  revalidatePath("/documents");
  revalidatePath("/applications");
  revalidatePath("/application-timeline");
  return { success: "Document uploaded and saved to your private library." + (timelineWarning ?? "") };
}

export async function deleteDocument(id: string) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Your session has expired. Please sign in again." };

  const { data: doc, error: readError } = await supabase.from("documents")
    .select("id,storage_path").eq("id", id).eq("user_id", userId).maybeSingle();
  if (readError || !doc) return { error: readError?.message ?? "Document not found." };

  if (doc.storage_path) {
    const { error: storageError } = await supabase.storage.from("candidate-documents").remove([doc.storage_path]);
    if (storageError) return { error: `Could not delete the private file: ${storageError.message}` };
  }
  const { error } = await supabase.from("documents").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/documents");
  return { success: "Document deleted." };
}
