"use client";

import { useMemo, useState, useTransition, type FormEvent, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { deleteDocument, saveDocument, type DocumentInput } from "./actions";

type Job = { id: string; employer: string; job_title: string; country: string };
type Application = { id: string; job_id: string; status: string };
type Document = {
  id: string; title: string; document_type: string; version_label: string | null; storage_path: string | null;
  job_id: string | null; application_id: string | null; notes: string | null; created_at: string;
  job: Job | null; application: Application | null;
};

const types = ["Master CV", "Tailored CV", "Cover Letter", "Certificate", "Reference", "Work Permit", "Passport", "Other"];
const blank: DocumentInput = { title: "", document_type: "Master CV", version_label: "", storage_path: "", job_id: "", application_id: "", notes: "" };
const maxBytes = 15 * 1024 * 1024;
const allowed = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"];

export default function DocumentsLibrary({ documents, jobs, applications }: { documents: Document[]; jobs: Job[]; applications: Application[] }) {
  const router = useRouter();
  const [form, setForm] = useState<DocumentInput>({ ...blank });
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const supabase = useMemo(() => createClient(), []);

  function set<K extends keyof DocumentInput>(key: K, value: DocumentInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setMessage("");
    if (!selected) { setFile(null); return; }
    if (!allowed.includes(selected.type)) {
      setMessage("Use a PDF, DOC, DOCX or TXT file.");
      event.target.value = "";
      setFile(null);
      return;
    }
    if (selected.size > maxBytes) {
      setMessage("The file is larger than the 15 MB limit.");
      event.target.value = "";
      setFile(null);
      return;
    }
    setFile(selected);
    if (!form.title) set("title", selected.name.replace(/\.[^.]+$/, ""));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) { setMessage("Choose a document file first."); return; }
    setUploading(true);
    setMessage("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) { setMessage("Your session has expired. Please sign in again."); return; }
      const safeName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-100);
      const path = `${auth.user.id}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("candidate-documents").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) { setMessage(uploadError.message); return; }
      const result = await saveDocument({ ...form, storage_path: path });
      if (result.error) {
        await supabase.storage.from("candidate-documents").remove([path]);
        setMessage(result.error);
        return;
      }
      setMessage(result.success ?? "Saved.");
      setForm({ ...blank });
      setFile(null);
      const input = document.getElementById("document-file") as HTMLInputElement | null;
      if (input) input.value = "";
      router.refresh();
    } finally {
      setUploading(false);
    }
  }

  function remove(id: string) {
    if (!window.confirm("Delete this document and its private stored file?")) return;
    startTransition(async () => {
      const result = await deleteDocument(id);
      setMessage(result.error ?? result.success ?? "Done.");
      router.refresh();
    });
  }

  async function download(item: Document) {
    if (!item.storage_path) return;
    setOpening(item.id);
    setMessage("");
    try {
      const { data, error } = await supabase.storage.from("candidate-documents").createSignedUrl(item.storage_path, 60);
      if (error || !data?.signedUrl) { setMessage(error?.message ?? "Could not create a secure download link."); return; }
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } finally {
      setOpening(null);
    }
  }

  const filtered = documents.filter((item) => {
    const matchesType = filter === "All" || item.document_type === filter;
    const matchesText = [item.title, item.document_type, item.version_label ?? "", item.job?.employer ?? "", item.job?.job_title ?? ""].join(" ").toLowerCase().includes(query.toLowerCase());
    return matchesType && matchesText;
  });

  return (
    <>
      <section className="application-overview document-overview">
        <div><strong>{documents.length}</strong><span>Saved documents</span></div>
        <div><strong>{documents.filter((d) => d.document_type === "Tailored CV").length}</strong><span>Tailored CV versions</span></div>
        <div><strong>{documents.filter((d) => d.document_type === "Cover Letter").length}</strong><span>Cover letters</span></div>
      </section>

      <form className="job-editor" onSubmit={submit}>
        <div className="editor-heading"><div><p className="eyebrow">ADD TO YOUR PRIVATE LIBRARY</p><h2>Upload a CV or document</h2></div></div>
        <div className="editor-grid">
          <label>Document title *<input required maxLength={160} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Master CV — December 2026" /></label>
          <label>Document type *<select value={form.document_type} onChange={(e) => set("document_type", e.target.value)}>{types.map((v) => <option key={v}>{v}</option>)}</select></label>
          <label>Version label<input value={form.version_label} onChange={(e) => set("version_label", e.target.value)} placeholder="e.g. v1 / Chef de Partie — Croatia" /></label>
          <label>File *<input id="document-file" type="file" accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" required onChange={chooseFile} /></label>
          <label>Link to vacancy<select value={form.job_id} onChange={(e) => { set("job_id", e.target.value); set("application_id", ""); }}><option value="">Not linked</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.job_title} — {job.employer} ({job.country})</option>)}</select></label>
          <label>Link to application<select value={form.application_id} onChange={(e) => { set("application_id", e.target.value); const app = applications.find((a) => a.id === e.target.value); if (app) set("job_id", app.job_id); }}><option value="">Not linked</option>{applications.map((app) => { const job = jobs.find((j) => j.id === app.job_id); return <option key={app.id} value={app.id}>{job ? job.job_title + " — " + job.employer : "Application"} ({app.status})</option>; })}</select></label>
          <label className="wide-field">Notes<textarea rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="What changed in this version or which vacancy it targets." /></label>
        </div>
        <div className="editor-footer"><span>Private PDF, DOC, DOCX or TXT · Maximum 15 MB per file. Passport and permit files remain private to your account.</span><button className="primary-button" type="submit" disabled={uploading || !file}>{uploading ? "Uploading..." : "Upload document"}</button></div>
      </form>

      {message && <p className="jobs-feedback" role="status">{message}</p>}
      <section className="applications-toolbar document-toolbar">
        <label>Search documents<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title, version or employer" /></label>
        <label>Filter by type<select value={filter} onChange={(e) => setFilter(e.target.value)}><option>All</option>{types.map((v) => <option key={v}>{v}</option>)}</select></label>
        <span>{filtered.length} of {documents.length} files</span>
      </section>

      {filtered.length === 0 ? <section className="empty-state"><div className="empty-icon">▤</div><h2>{documents.length ? "No matching documents" : "Your document library is empty"}</h2><p>Upload your original CV first, then keep each tailored CV and cover letter version here.</p></section> :
        <div className="jobs-list">{filtered.map((item) => (
          <article className="job-card" key={item.id}>
            <div className="job-card-head"><div><p className="job-location">{item.document_type}</p><h2>{item.title}</h2><p className="job-employer">{item.version_label || "No version label"}</p></div><span className="tag">{new Date(item.created_at).toLocaleDateString()}</span></div>
            <div className="job-meta"><span>{item.job ? `Vacancy: ${item.job.job_title} — ${item.job.employer} (${item.job.country})` : "Not linked to a vacancy"}</span><span>{item.application ? `Application: ${item.application.status}` : "No application linked"}</span></div>
            {item.notes && <p className="fit-notes">{item.notes}</p>}
            <div className="job-management"><button type="button" onClick={() => download(item)} disabled={opening === item.id}>{opening === item.id ? "Preparing link..." : "Secure download"}</button><button type="button" className="delete-job" onClick={() => remove(item.id)} disabled={pending}>Delete file</button></div>
          </article>
        ))}</div>}
    </>
  );
}
