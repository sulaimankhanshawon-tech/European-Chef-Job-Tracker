"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteApplication, saveApplication, type ApplicationInput } from "./actions";

type Job = { id: string; employer: string; job_title: string; country: string; city: string | null; job_status: string; sponsorship_status: string };
type Application = {
  id: string; job_id: string; status: string; date_prepared: string | null; date_submitted: string | null;
  cv_version: string | null; cover_letter_path: string | null; confirmation_reference: string | null;
  next_follow_up: string | null; notes: string | null; job: Job | null;
};

const statuses = ["Saved", "Preparing", "Ready to apply", "Submitted", "Acknowledged", "Interview", "Offer", "Rejected", "Withdrawn", "Blocked"];
const proofStatuses = ["Submitted", "Acknowledged", "Interview", "Offer"];
const blank: ApplicationInput = {
  job_id: "", status: "Saved", date_prepared: "", date_submitted: "", cv_version: "",
  cover_letter_path: "", confirmation_reference: "", next_follow_up: "", notes: "",
};

export default function ApplicationsTable({ applications, jobs }: { applications: Application[]; jobs: Job[] }) {
  const router = useRouter();
  const [form, setForm] = useState<ApplicationInput>(blank);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const requiresSubmissionProof = proofStatuses.includes(form.status);

  const filtered = useMemo(() => applications.filter((item) => {
    const jobText = item.job ? [item.job.employer, item.job.job_title, item.job.country, item.job.city].filter(Boolean).join(" ").toLowerCase() : "";
    return (filter === "All" || item.status === filter) && (!query || jobText.includes(query.toLowerCase()));
  }), [applications, filter, query]);

  function set<K extends keyof ApplicationInput>(key: K, value: ApplicationInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function add() {
    setForm({ ...blank });
    setEditing(false);
    setMessage("");
    setOpen(true);
  }
  function edit(item: Application) {
    setForm({
      id: item.id, job_id: item.job_id, status: item.status,
      date_prepared: item.date_prepared ?? "", date_submitted: item.date_submitted ?? "",
      cv_version: item.cv_version ?? "", cover_letter_path: item.cover_letter_path ?? "",
      confirmation_reference: item.confirmation_reference ?? "", next_follow_up: item.next_follow_up ?? "",
      notes: item.notes ?? "",
    });
    setEditing(true);
    setMessage("");
    setOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    startTransition(async () => {
      const result = await saveApplication(form);
      if (result.error) { setMessage(result.error); return; }
      setMessage(result.success ?? "Saved.");
      setOpen(false);
      setForm({ ...blank });
      router.refresh();
    });
  }
  function remove(id: string) {
    if (!window.confirm("Delete this application record? This does not delete the vacancy.")) return;
    startTransition(async () => {
      const result = await deleteApplication(id);
      setMessage(result.error ?? result.success ?? "Done.");
      router.refresh();
    });
  }

  const counts = statuses.map((status) => ({ status, count: applications.filter((a) => a.status === status).length })).filter((x) => x.count > 0);

  return (
    <>
      <section className="application-overview">
        <div><strong>{applications.length}</strong><span>Application records</span></div>
        <div><strong>{applications.filter((a) => ["Submitted", "Acknowledged", "Interview", "Offer"].includes(a.status)).length}</strong><span>Submitted or progressed</span></div>
        <div><strong>{applications.filter((a) => a.status === "Interview").length}</strong><span>Interviews</span></div>
        <button className="primary-button" type="button" onClick={add} disabled={jobs.length === 0}>+ Add application</button>
      </section>
      {counts.length > 0 && <div className="application-status-summary">{counts.map((item) => <button type="button" key={item.status} onClick={() => setFilter(item.status)} className={filter === item.status ? "selected" : ""}><strong>{item.count}</strong> {item.status}</button>)}<button type="button" onClick={() => setFilter("All")} className={filter === "All" ? "selected" : ""}>All</button></div>}
      {message && <p className="jobs-feedback" role="status">{message}</p>}

      {open && (
        <form className="job-editor" onSubmit={submit}>
          <div className="editor-heading"><div><p className="eyebrow">APPLICATION DETAILS</p><h2>{editing ? "Edit application" : "Create application record"}</h2></div><button type="button" className="text-button" onClick={() => setOpen(false)}>Close</button></div>
          <div className="editor-grid">
            <label className="wide-field">Linked vacancy *<select required value={form.job_id} onChange={(e) => set("job_id", e.target.value)}><option value="">Choose a saved vacancy</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.job_title} — {job.employer} ({job.country})</option>)}</select></label>
            <label>Application status<select value={form.status} onChange={(e) => set("status", e.target.value)}>{statuses.map((v) => <option key={v}>{v}</option>)}</select></label>
            <label>CV version<input value={form.cv_version} onChange={(e) => set("cv_version", e.target.value)} placeholder="e.g. Chef de Partie CV v2" /></label>
            <label>Date prepared<input type="date" value={form.date_prepared} onChange={(e) => set("date_prepared", e.target.value)} /></label>
            <label>Date submitted{requiresSubmissionProof && " *"}<input type="date" required={requiresSubmissionProof} value={form.date_submitted} onChange={(e) => set("date_submitted", e.target.value)} /></label>
            <label>Cover letter file / link<input value={form.cover_letter_path} onChange={(e) => set("cover_letter_path", e.target.value)} placeholder="File path or document link" /></label>
            <label>Confirmation evidence / reference{requiresSubmissionProof && " *"}<input required={requiresSubmissionProof} value={form.confirmation_reference} onChange={(e) => set("confirmation_reference", e.target.value)} placeholder="Portal reference or confirmation email details" /></label>
            <label>Next follow-up date<input type="date" value={form.next_follow_up} onChange={(e) => set("next_follow_up", e.target.value)} /></label>
            <label className="wide-field">Notes<textarea rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Contact person, response, next step or blocker." /></label>
          </div>
          <div className="editor-footer"><span>{requiresSubmissionProof ? "A submission date and confirmation evidence are required. Use the portal reference or describe the confirmation email; never guess." : "Keep this record in preparation until the employer or portal confirms receipt."}</span><button className="primary-button" type="submit" disabled={pending}>{pending ? "Saving..." : editing ? "Save changes" : "Save application"}</button></div>
        </form>
      )}

      <section className="applications-toolbar">
        <label>Search employer, role or country<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search applications" /></label>
        <label>Filter by status<select value={filter} onChange={(e) => setFilter(e.target.value)}><option>All</option>{statuses.map((v) => <option key={v}>{v}</option>)}</select></label>
        <span>{filtered.length} of {applications.length} records</span>
      </section>

      {filtered.length === 0 ? (
        <section className="empty-state"><div className="empty-icon">✓</div><h2>{applications.length === 0 ? "No application records yet" : "No matching applications"}</h2><p>{jobs.length === 0 ? "Save a vacancy in Job Tracker first, then create its application record here." : "Create an application record for a saved vacancy, or change your filters."}</p>{jobs.length > 0 && applications.length === 0 && <button className="primary-button" type="button" onClick={add}>+ Add your first application</button>}</section>
      ) : (
        <div className="jobs-list">
          {filtered.map((item) => (
            <article className="job-card" key={item.id}>
              <div className="job-card-head"><div><p className="job-location">{item.job?.city ? item.job.city + ", " : ""}{item.job?.country ?? "Vacancy unavailable"}</p><h2>{item.job?.job_title ?? "Deleted vacancy"}</h2><p className="job-employer">{item.job?.employer ?? "Linked vacancy not found"}</p></div><span className={["Submitted", "Acknowledged", "Interview", "Offer"].includes(item.status) ? "tag tag-verified" : "tag"}>{item.status}</span></div>
              <div className="job-meta"><span>CV: {item.cv_version || "Not recorded"}</span><span>Prepared: {item.date_prepared || "—"}</span><span>Submitted: {item.date_submitted || "Not submitted"}</span>{item.next_follow_up && <span>Follow-up: {item.next_follow_up}</span>}</div>
              {item.confirmation_reference && <p className="evidence"><strong>Confirmation evidence:</strong> {item.confirmation_reference}</p>}
              {item.cover_letter_path && <p className="fit-notes"><strong>Cover letter:</strong> {item.cover_letter_path}</p>}
              {item.notes && <p className="fit-notes">{item.notes}</p>}
              <div className="job-management"><button type="button" onClick={() => edit(item)}>Edit</button><button type="button" className="delete-job" onClick={() => remove(item.id)} disabled={pending}>Delete record</button></div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
